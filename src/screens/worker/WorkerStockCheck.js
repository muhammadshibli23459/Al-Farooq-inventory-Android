import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { searchInventory } from '../../api/client';
import { localSearchInventory } from '../../db/localDb';
import { useAuth } from '../../store/AuthContext';

export default function WorkerStockCheck() {
  const { isOnline } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);

  const search = useCallback(async (q) => {
    setQuery(q);
    if (!q.trim()) { setResults(null); return; }
    try {
      const r = isOnline ? await searchInventory(q.trim()) : localSearchInventory(q.trim());
      setResults(r);
    } catch {
      const r = localSearchInventory(q.trim());
      setResults(r);
    }
  }, [isOnline]);

  const allResults = results ? [
    ...results.frames.map(i => ({ ...i, _type: 'frame', _title: `${i.brand} ${i.model_number}`, _sub: `${i.color || ''} ${i.size || ''}` })),
    ...(results.lenses || []).map(i => ({ ...i, _type: 'lens', _title: `${i.lens_type} · ${i.material}`, _sub: `SPH ${i.sph || '—'} / CYL ${i.cyl || '—'}` })),
    ...(results.contactLenses || []).map(i => ({ ...i, _type: 'contact_lens', _title: `${i.brand} · ${i.type}`, _sub: `Power ${i.power || '—'}` })),
  ] : [];

  return (
    <View style={styles.container}>
      <View style={styles.searchBox}>
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={search}
          placeholder="Search by barcode, brand, model, or power..."
          placeholderTextColor="#6E7682"
          autoCorrect={false}
          autoFocus
        />
        {!isOnline && <Text style={styles.offlineTag}>OFFLINE</Text>}
      </View>

      <ScrollView style={styles.results} keyboardShouldPersistTaps="handled">
        {!results && (
          <Text style={styles.hint}>Start typing to search across frames, lenses, and contact lenses.</Text>
        )}

        {results && allResults.length === 0 && (
          <Text style={styles.hint}>No items matched "{query}".</Text>
        )}

        {allResults.map((item, i) => {
          const oos = item.stock_status === 'Out of Stock' || (!item.is_custom && item.stock_quantity === 0);
          const custom = item.is_custom;
          return (
            <View key={i} style={styles.resultCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{item._title}</Text>
                <Text style={styles.sub}>{item._sub?.trim()}</Text>
                {item.barcode ? <Text style={styles.barcode}>#{item.barcode}</Text> : null}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.price}>Rs. {item.selling_price?.toLocaleString()}</Text>
                <View style={{
                  backgroundColor: custom ? '#332918' : oos ? '#3A1F1B' : '#16302C',
                  borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3, marginTop: 6
                }}>
                  <Text style={{
                    color: custom ? '#E0B463' : oos ? '#E0786A' : '#4FB3A3',
                    fontSize: 12, fontWeight: '600'
                  }}>
                    {custom ? 'Made to Order' : oos ? 'Out of Stock' : 'In Stock'}
                  </Text>
                </View>
              </View>
            </View>
          );
        })}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#11151A' },
  searchBox: { flexDirection: 'row', alignItems: 'center', padding: 12 },
  input: { flex: 1, backgroundColor: '#181D24', borderRadius: 10, borderWidth: 0.5, borderColor: '#343C46', color: '#ECEAE4', padding: 12, fontSize: 14 },
  offlineTag: { marginLeft: 8, color: '#E0B463', fontSize: 10, fontWeight: '700', backgroundColor: '#332918', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4 },
  results: { flex: 1, paddingHorizontal: 12 },
  hint: { color: '#6E7682', fontSize: 13.5, textAlign: 'center', marginTop: 40, lineHeight: 22 },
  resultCard: { flexDirection: 'row', backgroundColor: '#181D24', borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 0.5, borderColor: '#262C34', alignItems: 'center' },
  title: { color: '#ECEAE4', fontWeight: '600', fontSize: 14 },
  sub: { color: '#A8AFB9', fontSize: 12.5, marginTop: 2 },
  barcode: { color: '#6E7682', fontSize: 11.5, marginTop: 3 },
  price: { color: '#D9A35F', fontWeight: '700', fontSize: 15 },
});
