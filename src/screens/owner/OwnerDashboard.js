import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { fetchDashboard, fetchSettings } from '../../api/client';
import { useAuth } from '../../store/AuthContext';

export default function OwnerDashboard({ navigation }) {
  const { user, isOnline, checkOnlineStatus } = useAuth();
  const [stats, setStats] = useState(null);
  const [currency, setCurrency] = useState('Rs.');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const online = await checkOnlineStatus();
    if (!online) { Alert.alert('Offline', 'Dashboard requires server connection.'); return; }
    try {
      const [dash, settings] = await Promise.all([fetchDashboard(), fetchSettings()]);
      setStats(dash);
      setCurrency(settings.currency_symbol || 'Rs.');
    } catch (e) {
      Alert.alert('Error', 'Could not load dashboard.');
    }
  }, []);

  useEffect(() => { load(); }, []);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  if (!stats) return (
    <View style={styles.center}>
      <Text style={styles.loadingText}>{isOnline ? 'Loading dashboard…' : 'No server connection. Connect to WiFi and pull to refresh.'}</Text>
    </View>
  );

  const lowStockTotal = stats.lowStock.frames.length + stats.lowStock.lenses.length + stats.lowStock.contactLenses.length;

  return (
    <ScrollView style={styles.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#D9A35F" />}>
      <Text style={styles.welcome}>Good day, {user?.full_name} 👋</Text>

      {/* Stat cards */}
      <View style={styles.grid}>
        <StatCard label="Today's Revenue" value={`${currency} ${stats.todayRevenue.toLocaleString()}`} sub={`${stats.todayCount} sales`} color="#D9A35F" />
        <StatCard label="Month Revenue" value={`${currency} ${stats.monthRevenue.toLocaleString()}`} sub={`${stats.monthCount} sales`} color="#4FB3A3" />
        <StatCard label="Month Profit" value={`${currency} ${stats.monthProfit.toLocaleString()}`} sub="Price minus cost" color="#4FB3A3" />
        <StatCard label="Low Stock" value={String(lowStockTotal)} sub="Items at threshold" color={lowStockTotal > 0 ? '#E0786A' : '#4FB3A3'} />
      </View>

      {/* Low stock */}
      {lowStockTotal > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Low Stock Alerts</Text>
          {[...stats.lowStock.frames, ...stats.lowStock.lenses, ...stats.lowStock.contactLenses].map((item, i) => (
            <View key={i} style={styles.alertRow}>
              <Text style={styles.alertLabel} numberOfLines={1}>
                {item.brand || item.lens_type || ''} {item.model_number || item.material || item.type || ''}
              </Text>
              <View style={[styles.badge, { backgroundColor: item.stock_quantity === 0 ? '#3A1F1B' : '#332918' }]}>
                <Text style={{ color: item.stock_quantity === 0 ? '#E0786A' : '#E0B463', fontSize: 12, fontWeight: '600' }}>
                  {item.stock_quantity} left
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Top sellers */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Top Selling Frames</Text>
        {stats.topFrames.length === 0
          ? <Text style={styles.emptyText}>No sales yet.</Text>
          : stats.topFrames.map((f, i) => (
            <View key={i} style={styles.topRow}>
              <Text style={styles.topLabel} numberOfLines={1}>{f.item_label}</Text>
              <Text style={styles.topQty}>{f.total_sold} sold</Text>
            </View>
          ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Top Selling Lenses</Text>
        {stats.topLenses.length === 0
          ? <Text style={styles.emptyText}>No sales yet.</Text>
          : stats.topLenses.map((l, i) => (
            <View key={i} style={styles.topRow}>
              <Text style={styles.topLabel} numberOfLines={1}>{l.item_label}</Text>
              <Text style={styles.topQty}>{l.total_sold} sold</Text>
            </View>
          ))}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function StatCard({ label, value, sub, color }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statSub}>{sub}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#11151A', padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#11151A' },
  loadingText: { color: '#A8AFB9', textAlign: 'center', lineHeight: 22 },
  welcome: { color: '#ECEAE4', fontSize: 18, fontWeight: '600', marginBottom: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  statCard: { width: '47%', backgroundColor: '#181D24', borderRadius: 12, padding: 14, borderWidth: 0.5, borderColor: '#262C34' },
  statLabel: { color: '#A8AFB9', fontSize: 11.5, marginBottom: 6 },
  statValue: { fontSize: 20, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  statSub: { color: '#6E7682', fontSize: 11, marginTop: 4 },
  section: { backgroundColor: '#181D24', borderRadius: 12, padding: 16, marginBottom: 14, borderWidth: 0.5, borderColor: '#262C34' },
  sectionTitle: { color: '#ECEAE4', fontWeight: '600', fontSize: 14, marginBottom: 12 },
  alertRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: '#262C34' },
  alertLabel: { color: '#ECEAE4', fontSize: 13, flex: 1, marginRight: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 0.5, borderBottomColor: '#262C34' },
  topLabel: { color: '#ECEAE4', fontSize: 13, flex: 1 },
  topQty: { color: '#D9A35F', fontWeight: '700', fontSize: 13 },
  emptyText: { color: '#6E7682', fontSize: 13 }
});
