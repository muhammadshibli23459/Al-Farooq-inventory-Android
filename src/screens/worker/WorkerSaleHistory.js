import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert, RefreshControl, Platform } from 'react-native';
import { fetchSales } from '../../api/client';
import { getOfflineSales } from '../../db/localDb';
import { useAuth } from '../../store/AuthContext';

export default function WorkerSaleHistory() {
  const { isOnline, checkOnlineStatus } = useAuth();
  const [sales, setSales] = useState([]);
  const [source, setSource] = useState('auto');
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const online = await checkOnlineStatus();
    if (online && source !== 'local') {
      try {
        const s = await fetchSales({ limit: 50 });
        setSales(s);
        return;
      } catch {}
    }
    // Fallback to local
    const s = getOfflineSales();
    setSales(s);
  };

  useEffect(() => { load(); }, [source]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <View style={styles.container}>
      <View style={styles.sourceRow}>
        {['auto', 'local'].map(s => (
          <TouchableOpacity key={s} style={[styles.sourceBtn, source === s && styles.sourceBtnActive]} onPress={() => setSource(s)}>
            <Text style={[styles.sourceText, source === s && styles.sourceTextActive]}>
              {s === 'auto' ? '☁ Server' : '📱 This Device'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        style={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#D9A35F" />}
      >
        {sales.map((s, i) => (
          <View key={i} style={styles.saleCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.orderNo}>{s.order_number}</Text>
              <Text style={styles.date}>{new Date(s.created_at).toLocaleString()}</Text>
              {s.customer_name ? <Text style={styles.customer}>{s.customer_name}</Text> : null}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.amount}>Rs. {s.total_amount?.toLocaleString()}</Text>
              <View style={{
                backgroundColor: s.status === 'Completed' ? '#16302C' : s.status === 'Custom Order to Lab' ? '#332918' : '#3A1F1B',
                borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, marginTop: 6
              }}>
                <Text style={{
                  color: s.status === 'Completed' ? '#4FB3A3' : s.status === 'Custom Order to Lab' ? '#E0B463' : '#E0786A',
                  fontSize: 10, fontWeight: '600'
                }}>{s.status || 'Completed'}</Text>
              </View>
              {s.synced === 0 && (
                <Text style={styles.pendingSync}>⏳ Pending sync</Text>
              )}
            </View>
          </View>
        ))}
        {sales.length === 0 && (
          <Text style={styles.emptyText}>
            {isOnline ? 'No sales found.' : 'No offline sales on this device.'}
          </Text>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#11151A' },
  sourceRow: { flexDirection: 'row', padding: 12, gap: 10 },
  sourceBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, borderWidth: 0.5, borderColor: '#343C46', alignItems: 'center' },
  sourceBtnActive: { backgroundColor: '#D9A35F', borderColor: '#D9A35F' },
  sourceText: { color: '#A8AFB9', fontSize: 13, fontWeight: '500' },
  sourceTextActive: { color: '#11151A', fontWeight: '700' },
  list: { flex: 1, paddingHorizontal: 12 },
  saleCard: { flexDirection: 'row', backgroundColor: '#181D24', borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 0.5, borderColor: '#262C34' },
  orderNo: { color: '#D9A35F', fontSize: 14, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontWeight: '700' },
  date: { color: '#6E7682', fontSize: 11.5, marginTop: 3 },
  customer: { color: '#A8AFB9', fontSize: 12.5, marginTop: 2 },
  amount: { color: '#ECEAE4', fontSize: 14, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontWeight: '600' },
  pendingSync: { color: '#E0B463', fontSize: 10.5, marginTop: 4 },
  emptyText: { color: '#6E7682', textAlign: 'center', marginTop: 40 },
});
