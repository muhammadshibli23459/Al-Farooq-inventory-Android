import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const DEFAULT_PORT = 3001;

// Get the saved server IP (Owner PC's local IP address)
export async function getApiBase() {
  const ip = await AsyncStorage.getItem('server_ip');
  return `http://${ip || '192.168.1.100'}:${DEFAULT_PORT}/api`;
}

export async function getToken() {
  return await AsyncStorage.getItem('auth_token');
}

async function getHeaders() {
  const token = await getToken();
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

// ── AUTH ──────────────────────────────────────────────────────────
export async function apiLogin(username, password) {
  const base = await getApiBase();
  const res = await axios.post(`${base}/auth/login`, { username, password });
  return res.data;
}

export async function checkServerHealth() {
  try {
    const base = await getApiBase();
    const res = await axios.get(`${base}/health`, { timeout: 3000 });
    return res.data;
  } catch {
    return null;
  }
}

// ── DASHBOARD ─────────────────────────────────────────────────────
export async function fetchDashboard() {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.get(`${base}/dashboard`, { headers });
  return res.data;
}

// ── REPORTS ───────────────────────────────────────────────────────
export async function fetchReports(range = 'daily') {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.get(`${base}/reports?range=${range}`, { headers });
  return res.data;
}

// ── INVENTORY ─────────────────────────────────────────────────────
export async function fetchFrames(search = '') {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.get(`${base}/frames${search ? `?search=${search}` : ''}`, { headers });
  return res.data;
}

export async function fetchLenses(search = '') {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.get(`${base}/lenses${search ? `?search=${search}` : ''}`, { headers });
  return res.data;
}

export async function fetchContactLenses(search = '') {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.get(`${base}/contact-lenses${search ? `?search=${search}` : ''}`, { headers });
  return res.data;
}

export async function createFrame(frame) {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.post(`${base}/frames`, frame, { headers });
  return res.data;
}

export async function updateFrame(id, frame) {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.put(`${base}/frames/${id}`, frame, { headers });
  return res.data;
}

export async function deleteFrame(id) {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.delete(`${base}/frames/${id}`, { headers });
  return res.data;
}

// ── SEARCH ────────────────────────────────────────────────────────
export async function searchInventory(query) {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.get(`${base}/search?q=${encodeURIComponent(query)}`, { headers });
  return res.data;
}

// ── SALES ─────────────────────────────────────────────────────────
export async function createSale(saleData) {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.post(`${base}/sales`, saleData, { headers });
  return res.data;
}

export async function fetchSales(filters = {}) {
  const base = await getApiBase();
  const headers = await getHeaders();
  const params = new URLSearchParams(filters).toString();
  const res = await axios.get(`${base}/sales${params ? `?${params}` : ''}`, { headers });
  return res.data;
}

export async function fetchSale(id) {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.get(`${base}/sales/${id}`, { headers });
  return res.data;
}

// ── SETTINGS ──────────────────────────────────────────────────────
export async function fetchSettings() {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.get(`${base}/settings`, { headers });
  return res.data;
}

// ── USERS ─────────────────────────────────────────────────────────
export async function fetchUsers() {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.get(`${base}/users`, { headers });
  return res.data;
}

export async function createUser(userData) {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.post(`${base}/users`, userData, { headers });
  return res.data;
}

export async function toggleUser(id) {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.put(`${base}/users/${id}/toggle`, {}, { headers });
  return res.data;
}

// ── SYNC ──────────────────────────────────────────────────────────
export async function syncWithServer(deviceId, deviceName, offlineSales) {
  const base = await getApiBase();
  const headers = await getHeaders();
  const res = await axios.post(`${base}/sync`, {
    device_id: deviceId,
    device_name: deviceName,
    sales: offlineSales
  }, { headers, timeout: 15000 });
  return res.data;
}
