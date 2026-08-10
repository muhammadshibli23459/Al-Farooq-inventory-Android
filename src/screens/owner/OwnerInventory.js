import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, Modal, ActivityIndicator, RefreshControl
} from 'react-native';
import { fetchFrames, fetchLenses, fetchContactLenses, createFrame, updateFrame, deleteFrame } from '../../api/client';
import { useAuth } from '../../store/AuthContext';

const TABS = ['Frames', 'Lenses', 'Contact Lenses'];

export default function OwnerInventory() {
  const { isOnline, checkOnlineStatus } = useAuth();
  const [tab, setTab] = useState('Frames');
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editItem, setEditItem] = useState(null);

  const load = useCallback(async () => {
    const online = await checkOnlineStatus();
    if (!online) { Alert.alert('Offline', 'Inventory management requires server connection.'); return; }
    setLoading(true);
    try {
      let data = [];
      if (tab === 'Frames') data = await fetchFrames(search);
      else if (tab === 'Lenses') data = await fetchLenses(search);
      else data = await fetchContactLenses(search);
      setItems(data);
    } catch (e) { Alert.alert('Error', 'Could not load inventory.'); }
    setLoading(false);
  }, [tab, search]);

  useEffect(() => { load(); }, [tab, search]);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handleDelete = (item) => {
    Alert.alert('Delete Item', `Remove "${item.brand || item.lens_type}" from inventory?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try { await deleteFrame(item.id); load(); }
        catch (e) { Alert.alert('Error', 'Could not delete item.'); }
      }}
    ]);
  };

  const stockBadge = (item) => {
    if (item.is_custom) return { label: 'Made to Order', bg: '#332918', fg: '#E0B463' };
    if (item.stock_quantity === 0) return { label: 'Out of Stock', bg: '#3A1F1B', fg: '#E0786A' };
    if (item.stock_quantity <= item.low_stock_threshold) return { label: 'Low Stock', bg: '#332918', fg: '#E0B463' };
    return { label: 'In Stock', bg: '#16302C', fg: '#4FB3A3' };
  };

  return (
    <View style={styles.container}>
      {/* Tab bar */}
      <View style={styles.tabBar}>
        {TABS.map(t => (
          <TouchableOpacity key={t} style={[styles.tabBtn, tab === t && styles.tabBtnActive]} onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search..."
          placeholderTextColor="#6E7682"
          autoCorrect={false}
        />
        <TouchableOpacity style={styles.addBtn} onPress={() => setEditItem({})}>
          <Text style={styles.addBtnText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      {loading
        ? <ActivityIndicator color="#D9A35F" style={{ marginTop: 40 }} />
        : <ScrollView
            style={styles.list}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#D9A35F" />}
          >
            {items.map((item, i) => {
              const badge = stockBadge(item);
              const title = tab === 'Frames' ? `${item.brand} ${item.model_number}` : tab === 'Lenses' ? `${item.lens_type} · ${item.material}` : `${item.brand} · ${item.type}`;
              const sub = tab === 'Frames' ? `${item.color || ''} ${item.size || ''}` : tab === 'Lenses' ? `SPH ${item.sph || '—'} / CYL ${item.cyl || '—'}` : `Power ${item.power || '—'}`;
              return (
                <View key={i} style={styles.itemCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{title}</Text>
                    <Text style={styles.itemSub}>{sub}</Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, alignItems: 'center' }}>
                      <View style={{ backgroundColor: badge.bg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 }}>
                        <Text style={{ color: badge.fg, fontSize: 11, fontWeight: '600' }}>{badge.label}</Text>
                      </View>
                      <Text style={styles.itemPrice}>Rs. {item.selling_price?.toLocaleString()}</Text>
                      {!item.is_custom && <Text style={styles.itemStock}>Qty: {item.stock_quantity}</Text>}
                    </View>
                  </View>
                  <View style={styles.itemActions}>
                    <TouchableOpacity onPress={() => setEditItem(item)} style={styles.editBtn}>
                      <Text style={styles.editBtnText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(item)} style={styles.deleteBtn}>
                      <Text style={styles.deleteBtnText}>Del</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
            {items.length === 0 && !loading && (
              <Text style={styles.emptyText}>No items found. {!isOnline ? 'Check server connection.' : ''}</Text>
            )}
            <View style={{ height: 40 }} />
          </ScrollView>
      }

      {editItem !== null && (
        <FrameEditModal
          item={editItem}
          onClose={() => setEditItem(null)}
          onSaved={() => { setEditItem(null); load(); }}
        />
      )}
    </View>
  );
}

function FrameEditModal({ item, onClose, onSaved }) {
  const isNew = !item.id;
  const [form, setForm] = useState({
    brand: item.brand || '',
    model_number: item.model_number || '',
    color: item.color || '',
    size: item.size || '',
    cost_price: String(item.cost_price || ''),
    selling_price: String(item.selling_price || ''),
    stock_quantity: String(item.stock_quantity || '0'),
    low_stock_threshold: String(item.low_stock_threshold || '3'),
    barcode: item.barcode || '',
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!form.brand || !form.model_number) { Alert.alert('Required', 'Brand and model number are required.'); return; }
    setSaving(true);
    try {
      const payload = {
        ...form,
        cost_price: parseFloat(form.cost_price) || 0,
        selling_price: parseFloat(form.selling_price) || 0,
        stock_quantity: parseInt(form.stock_quantity) || 0,
        low_stock_threshold: parseInt(form.low_stock_threshold) || 3,
      };
      if (isNew) await createFrame(payload);
      else await updateFrame(item.id, payload);
      onSaved();
    } catch (e) { Alert.alert('Error', e.message || 'Could not save.'); }
    setSaving(false);
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet">
      <ScrollView style={styles.modal} keyboardShouldPersistTaps="handled">
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
          <Text style={styles.modalTitle}>{isNew ? 'Add Frame' : 'Edit Frame'}</Text>
          <TouchableOpacity onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator color="#D9A35F" /> : <Text style={styles.saveText}>Save</Text>}
          </TouchableOpacity>
        </View>

        {[
          ['Brand *', 'brand'], ['Model Number *', 'model_number'],
          ['Color', 'color'], ['Size', 'size'], ['Barcode', 'barcode'],
        ].map(([label, key]) => (
          <View key={key} style={styles.formField}>
            <Text style={styles.formLabel}>{label}</Text>
            <TextInput style={styles.formInput} value={form[key]} onChangeText={v => setForm({ ...form, [key]: v })} placeholderTextColor="#6E7682" />
          </View>
        ))}

        {[
          ['Cost Price', 'cost_price'], ['Selling Price', 'selling_price'],
          ['Stock Quantity', 'stock_quantity'], ['Low Stock Threshold', 'low_stock_threshold'],
        ].map(([label, key]) => (
          <View key={key} style={styles.formField}>
            <Text style={styles.formLabel}>{label}</Text>
            <TextInput style={styles.formInput} value={form[key]} onChangeText={v => setForm({ ...form, [key]: v })} keyboardType="numeric" placeholderTextColor="#6E7682" />
          </View>
        ))}

        <View style={{ height: 60 }} />
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#11151A' },
  tabBar: { flexDirection: 'row', backgroundColor: '#181D24', borderBottomWidth: 0.5, borderBottomColor: '#262C34' },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabBtnActive: { borderBottomWidth: 2, borderBottomColor: '#D9A35F' },
  tabText: { color: '#6E7682', fontSize: 12.5, fontWeight: '500' },
  tabTextActive: { color: '#D9A35F', fontWeight: '700' },
  searchRow: { flexDirection: 'row', padding: 12, gap: 10, alignItems: 'center' },
  searchInput: { flex: 1, backgroundColor: '#181D24', borderRadius: 10, borderWidth: 0.5, borderColor: '#343C46', color: '#ECEAE4', padding: 10, fontSize: 13.5 },
  addBtn: { backgroundColor: '#D9A35F', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10 },
  addBtnText: { color: '#11151A', fontWeight: '700', fontSize: 13 },
  list: { flex: 1, paddingHorizontal: 12 },
  itemCard: { flexDirection: 'row', backgroundColor: '#181D24', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 0.5, borderColor: '#262C34' },
  itemTitle: { color: '#ECEAE4', fontWeight: '600', fontSize: 14 },
  itemSub: { color: '#A8AFB9', fontSize: 12.5, marginTop: 2 },
  itemPrice: { color: '#D9A35F', fontSize: 12.5, fontWeight: '600' },
  itemStock: { color: '#6E7682', fontSize: 12 },
  itemActions: { justifyContent: 'center', gap: 8 },
  editBtn: { backgroundColor: 'transparent', borderWidth: 0.5, borderColor: '#343C46', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 },
  editBtnText: { color: '#A8AFB9', fontSize: 12 },
  deleteBtn: { backgroundColor: 'transparent', borderWidth: 0.5, borderColor: '#3A1F1B', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 },
  deleteBtnText: { color: '#E0786A', fontSize: 12 },
  emptyText: { color: '#6E7682', textAlign: 'center', marginTop: 40 },
  modal: { flex: 1, backgroundColor: '#11151A', padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, paddingTop: 8 },
  modalTitle: { color: '#ECEAE4', fontSize: 16, fontWeight: '600' },
  cancelText: { color: '#A8AFB9', fontSize: 14 },
  saveText: { color: '#D9A35F', fontSize: 14, fontWeight: '700' },
  formField: { marginBottom: 16 },
  formLabel: { color: '#A8AFB9', fontSize: 12, fontWeight: '500', marginBottom: 6 },
  formInput: { backgroundColor: '#181D24', borderRadius: 8, borderWidth: 0.5, borderColor: '#343C46', color: '#ECEAE4', padding: 12, fontSize: 13.5 },
});
