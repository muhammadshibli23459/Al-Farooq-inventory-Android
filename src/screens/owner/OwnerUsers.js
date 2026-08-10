import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert, Modal, TextInput, ActivityIndicator } from 'react-native';
import { fetchUsers, createUser, toggleUser } from '../../api/client';
import { useAuth } from '../../store/AuthContext';

export default function OwnerUsers() {
  const { checkOnlineStatus } = useAuth();
  const [users, setUsers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ full_name: '', username: '', password: '', role: 'worker' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const online = await checkOnlineStatus();
    if (!online) return;
    try { setUsers(await fetchUsers()); }
    catch (e) { Alert.alert('Error', 'Could not load staff accounts.'); }
  };

  useEffect(() => { load(); }, []);

  const handleToggle = (u) => {
    Alert.alert(
      u.is_active ? 'Deactivate Account' : 'Reactivate Account',
      `${u.is_active ? 'Deactivate' : 'Reactivate'} ${u.full_name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm', onPress: async () => {
          try { await toggleUser(u.id); load(); }
          catch (e) { Alert.alert('Error', 'Could not update account.'); }
        }}
      ]
    );
  };

  const handleCreate = async () => {
    if (!form.full_name || !form.username || !form.password) {
      Alert.alert('Required', 'All fields are required.'); return;
    }
    setSaving(true);
    try {
      await createUser(form);
      setShowModal(false);
      setForm({ full_name: '', username: '', password: '', role: 'worker' });
      load();
    } catch (e) { Alert.alert('Error', e.response?.data?.error || 'Could not create account.'); }
    setSaving(false);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Staff Accounts</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowModal(true)}>
          <Text style={styles.addBtnText}>+ Add Staff</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.list}>
        {users.map((u, i) => (
          <View key={i} style={styles.userCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{u.full_name.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.userName}>{u.full_name}</Text>
              <Text style={styles.userHandle}>@{u.username}</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                <View style={{ backgroundColor: u.role === 'owner' ? '#332918' : '#16302C', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text style={{ color: u.role === 'owner' ? '#E0B463' : '#4FB3A3', fontSize: 11, fontWeight: '600' }}>
                    {u.role === 'owner' ? 'Owner' : 'Worker'}
                  </Text>
                </View>
                <View style={{ backgroundColor: u.is_active ? '#16302C' : '#3A1F1B', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text style={{ color: u.is_active ? '#4FB3A3' : '#E0786A', fontSize: 11, fontWeight: '600' }}>
                    {u.is_active ? 'Active' : 'Deactivated'}
                  </Text>
                </View>
              </View>
            </View>
            {u.role !== 'owner' && (
              <TouchableOpacity style={[styles.toggleBtn, { borderColor: u.is_active ? '#3A1F1B' : '#16302C' }]} onPress={() => handleToggle(u)}>
                <Text style={{ color: u.is_active ? '#E0786A' : '#4FB3A3', fontSize: 12 }}>
                  {u.is_active ? 'Deactivate' : 'Reactivate'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
        {users.length === 0 && <Text style={styles.emptyText}>No staff accounts found.</Text>}
        <View style={{ height: 40 }} />
      </ScrollView>

      <Modal visible={showModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowModal(false)}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
            <Text style={styles.modalTitle}>Add Staff Account</Text>
            <TouchableOpacity onPress={handleCreate} disabled={saving}>
              {saving ? <ActivityIndicator color="#D9A35F" /> : <Text style={styles.saveText}>Create</Text>}
            </TouchableOpacity>
          </View>

          {[['Full Name', 'full_name', false], ['Username', 'username', false], ['Password', 'password', true]].map(([label, key, secure]) => (
            <View key={key} style={styles.field}>
              <Text style={styles.label}>{label}</Text>
              <TextInput
                style={styles.input}
                value={form[key]}
                onChangeText={v => setForm({ ...form, [key]: v })}
                secureTextEntry={secure}
                autoCapitalize="none"
                placeholderTextColor="#6E7682"
              />
            </View>
          ))}

          <View style={styles.field}>
            <Text style={styles.label}>Role</Text>
            <View style={styles.roleRow}>
              {['worker', 'owner'].map(r => (
                <TouchableOpacity key={r} style={[styles.roleBtn, form.role === r && styles.roleBtnActive]} onPress={() => setForm({ ...form, role: r })}>
                  <Text style={[styles.roleText, form.role === r && styles.roleTextActive]}>{r}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#11151A' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  headerTitle: { color: '#ECEAE4', fontSize: 16, fontWeight: '600' },
  addBtn: { backgroundColor: '#D9A35F', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  addBtnText: { color: '#11151A', fontWeight: '700', fontSize: 13 },
  list: { flex: 1, paddingHorizontal: 16 },
  userCard: { flexDirection: 'row', backgroundColor: '#181D24', borderRadius: 12, padding: 14, marginBottom: 10, alignItems: 'center', borderWidth: 0.5, borderColor: '#262C34' },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#D9A35F', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: '#11151A', fontWeight: '700', fontSize: 16 },
  userName: { color: '#ECEAE4', fontWeight: '600', fontSize: 14 },
  userHandle: { color: '#6E7682', fontSize: 12.5, marginTop: 2 },
  toggleBtn: { borderWidth: 0.5, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  emptyText: { color: '#6E7682', textAlign: 'center', marginTop: 40 },
  modal: { flex: 1, backgroundColor: '#11151A', padding: 20, paddingTop: 16 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  modalTitle: { color: '#ECEAE4', fontSize: 16, fontWeight: '600' },
  cancelText: { color: '#A8AFB9', fontSize: 14 },
  saveText: { color: '#D9A35F', fontSize: 14, fontWeight: '700' },
  field: { marginBottom: 18 },
  label: { color: '#A8AFB9', fontSize: 12, fontWeight: '500', marginBottom: 6 },
  input: { backgroundColor: '#181D24', borderRadius: 8, borderWidth: 0.5, borderColor: '#343C46', color: '#ECEAE4', padding: 12, fontSize: 13.5 },
  roleRow: { flexDirection: 'row', gap: 10 },
  roleBtn: { flex: 1, padding: 12, borderRadius: 8, borderWidth: 0.5, borderColor: '#343C46', alignItems: 'center' },
  roleBtnActive: { backgroundColor: '#D9A35F', borderColor: '#D9A35F' },
  roleText: { color: '#A8AFB9', fontWeight: '500', textTransform: 'capitalize' },
  roleTextActive: { color: '#11151A', fontWeight: '700' },
});
