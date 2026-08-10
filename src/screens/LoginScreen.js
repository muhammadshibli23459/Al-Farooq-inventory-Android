import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert
} from 'react-native';
import { useAuth } from '../store/AuthContext';

export default function LoginScreen() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [serverIp, setServerIp] = useState('192.168.1.');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!username || !password) {
      Alert.alert('Required', 'Please enter username and password.');
      return;
    }
    setLoading(true);
    const result = await login(username.trim(), password, serverIp.trim());
    setLoading(false);
    if (!result.success) {
      Alert.alert('Login Failed', result.message);
    } else if (result.offline) {
      Alert.alert('Offline Mode', 'Connected using cached credentials. Sales will sync when server is available.');
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

        {/* Logo */}
        <View style={styles.logoBlock}>
          <View style={styles.logoCircles}>
            <View style={styles.circle} />
            <View style={[styles.circle, { marginLeft: -14 }]} />
          </View>
          <Text style={styles.eyebrow}>OPTICAL SHOP · POS</Text>
          <Text style={styles.shopName}>Al Farooq Optics</Text>
        </View>

        {/* Server IP */}
        <View style={styles.card}>
          <Text style={styles.label}>Owner PC IP Address</Text>
          <TextInput
            style={styles.input}
            value={serverIp}
            onChangeText={setServerIp}
            placeholder="e.g. 192.168.1.100"
            placeholderTextColor="#6E7682"
            keyboardType="numeric"
            autoCapitalize="none"
          />
          <Text style={styles.hint}>Ask the owner for the PC's local IP address. Only needed on first login.</Text>
        </View>

        {/* Credentials */}
        <View style={styles.card}>
          <Text style={styles.label}>Username</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            placeholder="Enter your username"
            placeholderTextColor="#6E7682"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={[styles.label, { marginTop: 14 }]}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Enter your password"
            placeholderTextColor="#6E7682"
            secureTextEntry
          />
        </View>

        <TouchableOpacity style={styles.btn} onPress={handleLogin} disabled={loading}>
          {loading
            ? <ActivityIndicator color="#11151A" />
            : <Text style={styles.btnText}>Sign In</Text>
          }
        </TouchableOpacity>

        <Text style={styles.offlineNote}>
          Works offline too — sales are saved locally and sync when the server is back online.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#11151A' },
  scroll: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  logoBlock: { alignItems: 'center', marginBottom: 32 },
  logoCircles: { flexDirection: 'row', marginBottom: 12 },
  circle: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: '#D9A35F' },
  eyebrow: { fontSize: 10, color: '#D9A35F', letterSpacing: 2, fontWeight: '600', marginBottom: 4 },
  shopName: { fontSize: 26, color: '#ECEAE4', fontWeight: '600' },
  card: { backgroundColor: '#181D24', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 0.5, borderColor: '#262C34' },
  label: { fontSize: 12, color: '#A8AFB9', fontWeight: '500', marginBottom: 6 },
  input: { backgroundColor: '#11151A', borderRadius: 8, borderWidth: 1, borderColor: '#343C46', color: '#ECEAE4', padding: 12, fontSize: 14 },
  hint: { fontSize: 11, color: '#6E7682', marginTop: 6, lineHeight: 16 },
  btn: { backgroundColor: '#D9A35F', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 4 },
  btnText: { color: '#11151A', fontWeight: '700', fontSize: 15 },
  offlineNote: { textAlign: 'center', color: '#6E7682', fontSize: 11.5, marginTop: 20, lineHeight: 18 }
});
