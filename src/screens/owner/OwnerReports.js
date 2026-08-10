import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert, RefreshControl, Platform } from 'react-native';
import { fetchReports, fetchSales } from '../../api/client';
import { useAuth } from '../../store/AuthContext';

export default function OwnerReports() {
  const { checkOnlineStatus } = useAuth();
  const [range, setRange] = useState('daily');
  const [rows, setRows] = useState([]);
  const [sales, setSales] = useState([]);
  const [currency, setCurrency] = useState('Rs.');
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const online = await checkOnlineStatus();
    if (!online) { Alert.alert('Offline', 'Reports require server connection.'); return; }
    try {
      const [r, s] = await Promise.all([fetchReports(range), fetchSales({ limit: 20 })]);
      setRows(r);
      setSales(s);
    } catch (e) { Alert.alert('Error', 'Could not load reports.'); }
  };

  useEffect(() => { load(); }, [range]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const totalRevenue = rows.reduce((a, r) => a + r.revenue, 0);
  const totalProfit = rows.reduce((a, r) => a + r.profit, 0);
  const totalOrders = rows.reduce((a, r) => a + r.orders, 0);

  return (
    <ScrollView style={styles.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#D9A35F" />}>

      {/* Range selector */}
      <View style={styles.rangeRow}>
        {['daily', 'weekly', 'monthly'].map(r => (
          <TouchableOpacity key={r} style={[styles.rangeBtn, range === r && styles.rangeBtnActive]} onPress={() => setRange(r)}>
            <Text style={[styles.rangeText, range === r && styles.rangeTextActive]}>{r}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Summary */}
      <View style={styles.summaryRow}>
        <SummaryCard label="Revenue" value={`${currency} ${totalRevenue.toLocaleString()}`} color="#D9A35F" />
        <SummaryCard label="Profit" value={`${currency} ${totalProfit.toLocaleString()}`} color="#4FB3A3" />
        <SummaryCard label="Orders" value={String(totalOrders)} color="#ECEAE4" />
      </View>

      {/* Period table */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>By Period</Text>
        {rows.length === 0
          ? <Text style={styles.emptyText}>No data yet.</Text>
          : rows.slice(0, 15).map((r, i) => (
            <View key={i} style={styles.periodRow}>
              <Text style={styles.period}>{r.period}</Text>
              <Text style={styles.periodOrders}>{r.orders} orders</Text>
              <Text style={styles.periodRevenue}>{currency} {r.revenue.toLocaleString()}</Text>
            </View>
          ))}
      </View>

      {/* Recent sales */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent Sales</Text>
        {sales.map((s, i) => (
          <View key={i} style={styles.saleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.orderNo}>{s.order_number}</Text>
              <Text style={styles.saleDate}>{new Date(s.created_at).toLocaleString()}</Text>
              <Text style={styles.cashier}>{s.cashier_name}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.saleAmt}>{currency} {s.total_amount?.toLocaleString()}</Text>
              <View style={{ backgroundColor: s.status === 'Completed' ? '#16302C' : '#332918', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 }}>
                <Text style={{ color: s.status === 'Completed' ? '#4FB3A3' : '#E0B463', fontSize: 10, fontWeight: '600' }}>{s.status}</Text>
              </View>
            </View>
          </View>
        ))}
        {sales.length === 0 && <Text style={styles.emptyText}>No sales yet.</Text>}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function SummaryCard({ label, value, color }) {
  return (
    <View style={styles.summaryCard}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, { color }]}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({});
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#11151A', padding: 16 },
  rangeRow: { flexDirection: 'row', backgroundColor: '#181D24', borderRadius: 10, padding: 4, marginBottom: 16 },
  rangeBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 7 },
  rangeBtnActive: { backgroundColor: '#D9A35F' },
  rangeText: { color: '#A8AFB9', fontSize: 12.5, fontWeight: '500', textTransform: 'capitalize' },
  rangeTextActive: { color: '#11151A', fontWeight: '700' },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  summaryCard: { flex: 1, backgroundColor: '#181D24', borderRadius: 12, padding: 12, borderWidth: 0.5, borderColor: '#262C34' },
  summaryLabel: { color: '#6E7682', fontSize: 11, marginBottom: 4 },
  summaryValue: { fontSize: 15, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  section: { backgroundColor: '#181D24', borderRadius: 12, padding: 14, marginBottom: 14, borderWidth: 0.5, borderColor: '#262C34' },
  sectionTitle: { color: '#ECEAE4', fontWeight: '600', fontSize: 14, marginBottom: 12 },
  periodRow: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: '#262C34', alignItems: 'center' },
  period: { color: '#ECEAE4', fontSize: 13, flex: 1, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  periodOrders: { color: '#6E7682', fontSize: 12, marginRight: 12 },
  periodRevenue: { color: '#D9A35F', fontSize: 13, fontWeight: '600' },
  saleRow: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: '#262C34' },
  orderNo: { color: '#D9A35F', fontSize: 13, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontWeight: '600' },
  saleDate: { color: '#6E7682', fontSize: 11.5, marginTop: 2 },
  cashier: { color: '#A8AFB9', fontSize: 12, marginTop: 2 },
  saleAmt: { color: '#ECEAE4', fontSize: 13, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  emptyText: { color: '#6E7682', fontSize: 13 },
});
