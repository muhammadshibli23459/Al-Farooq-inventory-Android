import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Alert, ActivityIndicator, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { syncWithServer, checkServerHealth } from '../../api/client';
import { getUnsyncedSales, markSalesSynced, syncInventoryToLocal, getOfflineSales } from '../../db/localDb';
import { useAuth } from '../../store/AuthContext';

export default function SyncScreen() {
  const { user, isOnline, checkOnlineStatus } = useAuth();
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const [unsyncedCount, setUnsyncedCount] = useState(0);
  const [offlineSales, setOfflineSales] = useState([]);
  const [serverStatus, setServerStatus] = useState(null);

  useEffect(() => {
    loadStatus();
  }, []);

  const loadStatus = async () => {
    const saved = await AsyncStorage.getItem('last_sync');
    if (saved) setLastSync(new Date(saved).toLocaleString());
    const unsynced = getUnsyncedSales();
    setUnsyncedCount(unsynced.length);
    const sales = getOfflineSales();
    setOfflineSales(sales);
    const health = await checkOnlineStatus();
    setServerStatus(health);
  };

  const handleSync = async () => {
    const online = await checkOnlineStatus();
    if (!online) {
      Alert.alert('No Connection', 'Cannot reach the server. Make sure you\'re on the same WiFi as the Owner PC.');
      return;
    }

    setSyncing(true);
    try {
      const deviceId = await AsyncStorage.getItem('device_id') || `mobile_${Date.now()}`;
      await AsyncStorage.setItem('device_id', deviceId);

      const unsyncedSales = getUnsyncedSales();
      const result = await syncWithServer(deviceId, `${user.full_name}'s Device`, unsyncedSales);

      if (result.success) {
        // Mark synced sales
        if (unsyncedSales.length > 0) {
          markSalesSynced(unsyncedSales.map(s => s.id));
        }

        // Update local inventory with server's latest
        if (result.inventory) {
          syncInventoryToLocal(result.inventory);
        }

        const now = new Date().toISOString();
        await AsyncStorage.setItem('last_sync', now);
        setLastSync(new Date(now).toLocaleString());
        await loadStatus();

        Alert.alert(
          'Sync Complete ✓',
          `Pushed ${result.pushed} sale(s) to server.\nInventory updated from server.${result.errors.length > 0 ? `\n${result.errors.length} item(s) had errors.` : ''}`
        );
      }
    } catch (e) {
      Alert.alert('Sync Failed', e.message || 'Could not sync. Try again.');
    }
    setSyncing(false);
  };

  return (
    <ScrollView style={styles.container}>
      {/* Server status */}
      <View style={styles.statusCard}>
        <View style={styles.statusRow}>
          <View style={[styles.dot, { backgroundColor: serverStatus ? '#4FB3A3' : '#E0786A' }]} />
          <Text style={styles.statusText}>
            {serverStatus ? `Server connected — ${serverStatus.shop}` : 'Server not reachable'}
          </Text>
        </View>
        {lastSync && <Text style={styles.lastSync}>Last sync: {lastSync}</Text>}
      </View>

      {/* Unsynced count */}
      <View style={[styles.card, unsyncedCount > 0 && styles.cardWarn]}>
        <Text style={styles.cardTitle}>Pending Sync</Text>
        <Text style={[styles.bigNumber, { color: unsyncedCount > 0 ? '#E0B463' : '#4FB3A3' }]}>
          {unsyncedCount}
        </Text>
        <Text style={styles.cardSub}>
          {unsyncedCount === 0 ? 'All sales are synced with the server.' : `sale(s) saved offline and waiting to sync.`}
        </Text>
      </View>

      {/* Sync button */}
      <TouchableOpacity
        style={[styles.syncBtn, (!serverStatus || syncing) && styles.syncBtnDisabled]}
        onPress={handleSync}
        disabled={!serverStatus || syncing}
      >
        {syncing
          ? <ActivityIndicator color="#11151A" />
          : <Text style={styles.syncBtnText}>🔄 Sync Now</Text>
        }
      </TouchableOpacity>

      <Text style={styles.syncNote}>
        Sync pushes your offline sales to the Owner PC and pulls the latest inventory to your device. Do this whenever you're on the shop WiFi.
      </Text>

      {/* Recent offline sales */}
      {offlineSales.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Sales on This Device</Text>
          {offlineSales.slice(0, 20).map((s, i) => (
            <View key={i} style={styles.saleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.saleOrder}>{s.order_number}</Text>
                <Text style={styles.saleDate}>{new Date(s.created_at).toLocaleString()}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.saleAmount}>Rs. {s.total_amount?.toLocaleString()}</Text>
                <View style={[styles.syncedBadge, { backgroundColor: s.synced ? '#16302C' : '#332918' }]}>
                  <Text style={{ color: s.synced ? '#4FB3A3' : '#E0B463', fontSize: 10, fontWeight: '600' }}>
                    {s.synced ? 'Synced' : 'Pending'}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#11151A', padding: 16 },
  statusCard: { backgroundColor: '#181D24', borderRadius: 12, padding: 14, marginBottom: 14, borderWidth: 0.5, borderColor: '#262C34' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  statusText: { color: '#ECEAE4', fontSize: 13.5 },
  lastSync: { color: '#6E7682', fontSize: 12, marginTop: 6 },
  card: { backgroundColor: '#181D24', borderRadius: 12, padding: 16, marginBottom: 14, borderWidth: 0.5, borderColor: '#262C34', alignItems: 'center' },
  cardWarn: { borderColor: '#E0B463' },
  cardTitle: { color: '#A8AFB9', fontSize: 12, marginBottom: 8 },
  bigNumber: { fontSize: 48, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  cardSub: { color: '#6E7682', fontSize: 13, textAlign: 'center', marginTop: 4 },
  syncBtn: { backgroundColor: '#D9A35F', borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 12 },
  syncBtnDisabled: { opacity: 0.4 },
  syncBtnText: { color: '#11151A', fontWeight: '700', fontSize: 16 },
  syncNote: { color: '#6E7682', fontSize: 12, lineHeight: 18, textAlign: 'center', marginBottom: 20 },
  section: { backgroundColor: '#181D24', borderRadius: 12, padding: 14, borderWidth: 0.5, borderColor: '#262C34' },
  sectionTitle: { color: '#ECEAE4', fontWeight: '600', fontSize: 14, marginBottom: 12 },
  saleRow: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: '#262C34' },
  saleOrder: { color: '#D9A35F', fontSize: 13, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontWeight: '600' },
  saleDate: { color: '#6E7682', fontSize: 11.5, marginTop: 2 },
  saleAmount: { color: '#ECEAE4', fontSize: 13, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  syncedBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, marginTop: 4 }
});
