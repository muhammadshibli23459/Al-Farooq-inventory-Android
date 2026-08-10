import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, Modal, Platform
} from 'react-native';
import { useAuth } from '../../store/AuthContext';
import { searchInventory } from '../../api/client';
import { localSearchInventory, saveOfflineSale } from '../../db/localDb';

const emptyRx = { re_sph: '', re_cyl: '', re_axis: '', re_add: '', le_sph: '', le_cyl: '', le_axis: '', le_add: '', pd: '', doctor_name: '' };

export default function WorkerPOS() {
  const { user, isOnline } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [cart, setCart] = useState([]);
  const [showRx, setShowRx] = useState(false);
  const [prescription, setPrescription] = useState(emptyRx);
  const [customer, setCustomer] = useState({ name: '', phone: '' });
  const [discount, setDiscount] = useState('0');
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [doneSale, setDoneSale] = useState(null);
  const [busy, setBusy] = useState(false);

  const runSearch = useCallback(async (q) => {
    setQuery(q);
    if (!q.trim()) { setResults(null); return; }
    try {
      if (isOnline) {
        const r = await searchInventory(q.trim());
        setResults(r);
      } else {
        const r = localSearchInventory(q.trim());
        setResults(r);
      }
    } catch {
      const r = localSearchInventory(q.trim());
      setResults(r);
    }
  }, [isOnline]);

  const addToCart = (item, itemType) => {
    const oos = item.stock_status === 'Out of Stock' || item.stock_quantity === 0;
    if (oos && !item.is_custom) {
      Alert.alert(
        'Out of Stock',
        `"${itemLabel(item, itemType)}" is out of stock.\n\nAdd as Custom Order to Lab instead?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Add as Custom Order', onPress: () => pushToCart(item, itemType, true) }
        ]
      );
      return;
    }
    pushToCart(item, itemType, item.is_custom);
  };

  const pushToCart = (item, itemType, isCustom) => {
    setCart(prev => [...prev, {
      item_id: item.id, item_type: itemType,
      label: itemLabel(item, itemType),
      quantity: 1, unit_price: item.selling_price,
      is_custom_order: !!isCustom,
      stock_quantity: item.stock_quantity
    }]);
  };

  const removeFromCart = (idx) => setCart(prev => prev.filter((_, i) => i !== idx));

  const subtotal = cart.reduce((a, i) => a + i.unit_price * i.quantity, 0);
  const disc = parseFloat(discount) || 0;
  const total = Math.max(0, subtotal - disc);
  const paid = amountPaid === '' ? total : parseFloat(amountPaid) || 0;
  const change = paid - total;

  const completeSale = async () => {
    if (cart.length === 0) { Alert.alert('Empty Cart', 'Add at least one item.'); return; }
    setBusy(true);

    const salePayload = {
      cashier_id: user.id,
      cashier_name: user.full_name,
      discount: disc,
      amount_paid: paid,
      payment_method: paymentMethod,
      customer,
      prescription
    };

    let result;
    if (isOnline) {
      try {
        const { createSale } = await import('../../api/client');
        result = await createSale({
          ...salePayload,
          items: cart.map(c => ({ item_type: c.item_type, item_id: c.item_id, quantity: c.quantity, unit_price: c.unit_price, is_custom_order: c.is_custom_order }))
        });
      } catch (e) {
        // Fallback to offline
        result = saveOfflineSale(salePayload, cart, prescription);
        result.offline = true;
      }
    } else {
      result = saveOfflineSale(salePayload, cart, prescription);
      result.offline = true;
    }

    setBusy(false);
    if (!result.success) {
      if (result.outOfStock) Alert.alert('Out of Stock', 'One or more items are no longer available.');
      else Alert.alert('Error', result.message || 'Could not complete sale.');
      return;
    }
    setDoneSale({ ...result });
  };

  const startNew = () => {
    setCart([]); setPrescription(emptyRx); setCustomer({ name: '', phone: '' });
    setDiscount('0'); setAmountPaid(''); setDoneSale(null);
    setQuery(''); setResults(null); setShowRx(false);
  };

  if (doneSale) {
    return (
      <View style={styles.doneContainer}>
        <Text style={styles.doneIcon}>✓</Text>
        <Text style={styles.doneTitle}>Sale Complete</Text>
        <Text style={styles.doneOrder}>{doneSale.orderNumber}</Text>
        {doneSale.offline && <Text style={styles.offlineBadge}>Saved offline — will sync when server is available</Text>}
        <View style={styles.doneSummary}>
          <Row label="Total" value={`Rs. ${doneSale.total?.toLocaleString()}`} bold />
          <Row label="Paid" value={`Rs. ${paid.toLocaleString()}`} />
          {change >= 0 && <Row label="Change" value={`Rs. ${change.toLocaleString()}`} />}
        </View>
        <TouchableOpacity style={styles.newBtn} onPress={startNew}>
          <Text style={styles.newBtnText}>+ New Sale</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Search */}
      <View style={styles.searchBox}>
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={runSearch}
          placeholder="Search item by name, barcode, or power..."
          placeholderTextColor="#6E7682"
          autoCorrect={false}
        />
        {!isOnline && <Text style={styles.offlineTag}>OFFLINE</Text>}
      </View>

      <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Search results */}
        {results && (
          <View style={styles.resultsBlock}>
            {[...results.frames.map(i => ({ ...i, _type: 'frame' })),
              ...results.lenses.map(i => ({ ...i, _type: 'lens' })),
              ...results.contactLenses.map(i => ({ ...i, _type: 'contact_lens' }))
            ].map((item, i) => (
              <View key={i} style={styles.resultCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.resultTitle}>{itemLabel(item, item._type)}</Text>
                  <Text style={styles.resultSub}>{itemSub(item, item._type)}</Text>
                  <StockBadge status={item.stock_status || (item.stock_quantity > 0 ? 'In Stock' : 'Out of Stock')} />
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.resultPrice}>Rs. {item.selling_price?.toLocaleString()}</Text>
                  <TouchableOpacity style={styles.addBtn} onPress={() => addToCart(item, item._type)}>
                    <Text style={styles.addBtnText}>+ Add</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
            {results.frames.length + results.lenses.length + results.contactLenses.length === 0 && (
              <Text style={styles.emptyText}>No items matched "{query}"</Text>
            )}
          </View>
        )}

        {/* Cart */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Cart ({cart.length})</Text>
          {cart.length === 0
            ? <Text style={styles.emptyText}>No items added yet.</Text>
            : cart.map((c, i) => (
              <View key={i} style={styles.cartRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cartLabel} numberOfLines={2}>{c.label}</Text>
                  {c.is_custom_order && <Text style={styles.customTag}>Custom Order to Lab</Text>}
                </View>
                <Text style={styles.cartPrice}>Rs. {(c.unit_price * c.quantity).toLocaleString()}</Text>
                <TouchableOpacity onPress={() => removeFromCart(i)} style={styles.removeBtn}>
                  <Text style={{ color: '#E0786A', fontSize: 16 }}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
        </View>

        {/* Prescription toggle */}
        <TouchableOpacity style={styles.rxToggle} onPress={() => setShowRx(!showRx)}>
          <Text style={styles.rxToggleText}>{showRx ? '▾' : '▸'} Prescription (optional)</Text>
        </TouchableOpacity>

        {showRx && (
          <View style={styles.card}>
            <RxTable value={prescription} onChange={setPrescription} />
          </View>
        )}

        {/* Customer */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Customer & Payment</Text>
          <TextInput style={styles.input} value={customer.name} onChangeText={v => setCustomer({ ...customer, name: v })} placeholder="Customer name (optional)" placeholderTextColor="#6E7682" />
          <TextInput style={[styles.input, { marginTop: 8 }]} value={customer.phone} onChangeText={v => setCustomer({ ...customer, phone: v })} placeholder="Phone (optional)" placeholderTextColor="#6E7682" keyboardType="phone-pad" />

          <Row label="Subtotal" value={`Rs. ${subtotal.toLocaleString()}`} style={{ marginTop: 14 }} />
          <View style={styles.discRow}>
            <Text style={styles.rowLabel}>Discount</Text>
            <TextInput style={styles.inlineInput} value={discount} onChangeText={setDiscount} keyboardType="numeric" />
          </View>
          <Row label="Total" value={`Rs. ${total.toLocaleString()}`} bold />
          <View style={styles.discRow}>
            <Text style={styles.rowLabel}>Amount Paid</Text>
            <TextInput style={styles.inlineInput} value={amountPaid} onChangeText={setAmountPaid} placeholder={total.toString()} placeholderTextColor="#6E7682" keyboardType="numeric" />
          </View>
          {change > 0 && <Row label="Change" value={`Rs. ${change.toLocaleString()}`} color="#4FB3A3" />}

          {/* Payment method */}
          <View style={styles.pmRow}>
            {['Cash', 'Card', 'Bank Transfer'].map(pm => (
              <TouchableOpacity key={pm} style={[styles.pmBtn, paymentMethod === pm && styles.pmBtnActive]} onPress={() => setPaymentMethod(pm)}>
                <Text style={[styles.pmText, paymentMethod === pm && { color: '#11151A' }]}>{pm}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity style={[styles.completeBtn, busy && { opacity: 0.5 }]} onPress={completeSale} disabled={busy}>
          <Text style={styles.completeBtnText}>{busy ? 'Processing…' : `Complete Sale — Rs. ${total.toLocaleString()}`}</Text>
        </TouchableOpacity>
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

function itemLabel(item, type) {
  if (type === 'frame') return `${item.brand} ${item.model_number || ''}`;
  if (type === 'lens') return `${item.lens_type} · ${item.material}`;
  if (type === 'contact_lens') return `${item.brand} ${item.type}`;
  return 'Item';
}
function itemSub(item, type) {
  if (type === 'frame') return `${item.color || ''} ${item.size || ''}`.trim();
  if (type === 'lens') return `SPH ${item.sph || '—'} / CYL ${item.cyl || '—'}`;
  if (type === 'contact_lens') return `Power ${item.power || '—'} · BC ${item.bc || '—'}`;
  return '';
}

function StockBadge({ status }) {
  const good = status === 'In Stock';
  const custom = status === 'Made to Order';
  return (
    <View style={{ backgroundColor: good ? '#16302C' : custom ? '#332918' : '#3A1F1B', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start', marginTop: 4 }}>
      <Text style={{ color: good ? '#4FB3A3' : custom ? '#E0B463' : '#E0786A', fontSize: 11, fontWeight: '600' }}>{status}</Text>
    </View>
  );
}

function Row({ label, value, bold, color, style }) {
  return (
    <View style={[{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }, style]}>
      <Text style={{ color: '#A8AFB9', fontSize: 13 }}>{label}</Text>
      <Text style={{ color: color || '#ECEAE4', fontSize: 13, fontWeight: bold ? '700' : '400', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' }}>{value}</Text>
    </View>
  );
}

function RxTable({ value, onChange }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  const cellStyle = { flex: 1, backgroundColor: '#11151A', borderRadius: 6, borderWidth: 1, borderColor: '#343C46', color: '#ECEAE4', padding: 6, fontSize: 12, margin: 2, textAlign: 'center' };
  return (
    <View>
      <View style={{ flexDirection: 'row', marginBottom: 4 }}>
        <Text style={{ width: 36, color: '#6E7682', fontSize: 11 }} />
        {['SPH', 'CYL', 'Axis', 'ADD'].map(h => <Text key={h} style={{ flex: 1, color: '#6E7682', fontSize: 11, textAlign: 'center' }}>{h}</Text>)}
      </View>
      {[['RE', 're'], ['LE', 'le']].map(([label, prefix]) => (
        <View key={prefix} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
          <Text style={{ width: 36, color: '#ECEAE4', fontSize: 12, fontWeight: '600' }}>{label}</Text>
          {['sph', 'cyl', 'axis', 'add'].map(f => (
            <TextInput key={f} style={cellStyle} value={value[`${prefix}_${f}`]} onChangeText={v => set(`${prefix}_${f}`, v)} placeholder="—" placeholderTextColor="#6E7682" />
          ))}
        </View>
      ))}
      <TextInput style={{ ...cellStyle, textAlign: 'left', marginTop: 4 }} value={value.pd} onChangeText={v => set('pd', v)} placeholder="PD (pupillary distance)" placeholderTextColor="#6E7682" />
      <TextInput style={{ ...cellStyle, textAlign: 'left', marginTop: 6 }} value={value.doctor_name} onChangeText={v => set('doctor_name', v)} placeholder="Doctor name" placeholderTextColor="#6E7682" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#11151A' },
  searchBox: { flexDirection: 'row', alignItems: 'center', padding: 12, paddingBottom: 0 },
  searchInput: { flex: 1, backgroundColor: '#181D24', borderRadius: 10, borderWidth: 0.5, borderColor: '#343C46', color: '#ECEAE4', padding: 12, fontSize: 14 },
  offlineTag: { marginLeft: 8, color: '#E0B463', fontSize: 10, fontWeight: '700', backgroundColor: '#332918', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4 },
  scroll: { flex: 1, padding: 12 },
  resultsBlock: { marginBottom: 12 },
  resultCard: { flexDirection: 'row', backgroundColor: '#181D24', borderRadius: 10, padding: 12, marginBottom: 8, borderWidth: 0.5, borderColor: '#262C34' },
  resultTitle: { color: '#ECEAE4', fontWeight: '600', fontSize: 13.5 },
  resultSub: { color: '#A8AFB9', fontSize: 12, marginTop: 2 },
  resultPrice: { color: '#D9A35F', fontWeight: '700', fontSize: 14, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', marginBottom: 6 },
  addBtn: { backgroundColor: 'transparent', borderWidth: 0.5, borderColor: '#D9A35F', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 },
  addBtnText: { color: '#D9A35F', fontSize: 12.5, fontWeight: '600' },
  card: { backgroundColor: '#181D24', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 0.5, borderColor: '#262C34' },
  cardTitle: { color: '#ECEAE4', fontWeight: '600', fontSize: 14, marginBottom: 10 },
  cartRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: '#262C34' },
  cartLabel: { color: '#ECEAE4', fontSize: 13, flex: 1 },
  customTag: { color: '#E0B463', fontSize: 11, marginTop: 2 },
  cartPrice: { color: '#ECEAE4', fontSize: 13, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', marginRight: 8 },
  removeBtn: { padding: 4 },
  rxToggle: { paddingVertical: 10, paddingHorizontal: 4, marginBottom: 4 },
  rxToggleText: { color: '#D9A35F', fontWeight: '600', fontSize: 13.5 },
  input: { backgroundColor: '#11151A', borderRadius: 8, borderWidth: 1, borderColor: '#343C46', color: '#ECEAE4', padding: 10, fontSize: 13.5 },
  rowLabel: { color: '#A8AFB9', fontSize: 13 },
  discRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  inlineInput: { backgroundColor: '#11151A', borderWidth: 1, borderColor: '#343C46', borderRadius: 6, color: '#ECEAE4', padding: 6, fontSize: 13, width: 90, textAlign: 'right' },
  pmRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  pmBtn: { flex: 1, padding: 8, borderRadius: 8, borderWidth: 0.5, borderColor: '#343C46', alignItems: 'center' },
  pmBtnActive: { backgroundColor: '#D9A35F', borderColor: '#D9A35F' },
  pmText: { color: '#A8AFB9', fontSize: 12.5, fontWeight: '500' },
  completeBtn: { backgroundColor: '#D9A35F', borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 12 },
  completeBtnText: { color: '#11151A', fontWeight: '700', fontSize: 15 },
  emptyText: { color: '#6E7682', fontSize: 13 },
  doneContainer: { flex: 1, backgroundColor: '#11151A', justifyContent: 'center', alignItems: 'center', padding: 24 },
  doneIcon: { fontSize: 56, marginBottom: 12 },
  doneTitle: { color: '#ECEAE4', fontSize: 22, fontWeight: '700', marginBottom: 6 },
  doneOrder: { color: '#D9A35F', fontSize: 16, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', marginBottom: 16 },
  offlineBadge: { color: '#E0B463', fontSize: 12, backgroundColor: '#332918', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, marginBottom: 16, textAlign: 'center' },
  doneSummary: { width: '100%', backgroundColor: '#181D24', borderRadius: 12, padding: 16, marginBottom: 24 },
  newBtn: { backgroundColor: '#D9A35F', borderRadius: 12, paddingHorizontal: 32, paddingVertical: 14 },
  newBtnText: { color: '#11151A', fontWeight: '700', fontSize: 15 }
});
