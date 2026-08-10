import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiLogin, checkServerHealth } from '../api/client';
import { initMobileDb } from '../db/localDb';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [serverIp, setServerIp] = useState('');
  const [isOnline, setIsOnline] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    initMobileDb();
    loadSavedSession();
  }, []);

  const loadSavedSession = async () => {
    try {
      const savedUser = await AsyncStorage.getItem('current_user');
      const savedIp = await AsyncStorage.getItem('server_ip');
      if (savedUser) setUser(JSON.parse(savedUser));
      if (savedIp) setServerIp(savedIp);
      if (savedIp) {
        const health = await checkServerHealth();
        setIsOnline(!!health);
      }
    } catch (e) {}
    setLoading(false);
  };

  const login = async (username, password, ip) => {
    try {
      // Save IP for API calls
      if (ip) {
        await AsyncStorage.setItem('server_ip', ip);
        setServerIp(ip);
      }

      // Try online login first
      const result = await apiLogin(username, password);
      if (result.token) {
        await AsyncStorage.setItem('auth_token', result.token);
        await AsyncStorage.setItem('current_user', JSON.stringify(result.user));
        setUser(result.user);
        setIsOnline(true);
        return { success: true, user: result.user };
      }
    } catch (err) {
      // Offline fallback - check locally stored credentials
      const savedUser = await AsyncStorage.getItem('current_user');
      const savedToken = await AsyncStorage.getItem('auth_token');
      if (savedUser && savedToken) {
        const u = JSON.parse(savedUser);
        if (u.username === username) {
          setUser(u);
          setIsOnline(false);
          return { success: true, user: u, offline: true };
        }
      }
      return { success: false, message: 'Could not connect to server and no cached session found.' };
    }
    return { success: false, message: 'Login failed.' };
  };

  const logout = async () => {
    await AsyncStorage.multiRemove(['current_user', 'auth_token']);
    setUser(null);
  };

  const checkOnlineStatus = async () => {
    const health = await checkServerHealth();
    setIsOnline(!!health);
    return !!health;
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, isOnline, serverIp, setServerIp, checkOnlineStatus }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
