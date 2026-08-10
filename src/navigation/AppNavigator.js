import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, Text, ActivityIndicator } from 'react-native';
import { useAuth } from '../store/AuthContext';

import LoginScreen from '../screens/LoginScreen';

// Owner screens
import OwnerDashboard from '../screens/owner/OwnerDashboard';
import OwnerInventory from '../screens/owner/OwnerInventory';
import OwnerReports from '../screens/owner/OwnerReports';
import OwnerUsers from '../screens/owner/OwnerUsers';

// Worker screens
import WorkerPOS from '../screens/worker/WorkerPOS';
import WorkerStockCheck from '../screens/worker/WorkerStockCheck';
import WorkerSaleHistory from '../screens/worker/WorkerSaleHistory';
import SyncScreen from '../screens/worker/SyncScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const BRASS = '#B8854A';
const BG = '#11151A';
const CARD = '#181D24';
const BORDER = '#262C34';

function TabIcon({ label, active }) {
  const icons = {
    'Dashboard': '◧', 'Inventory': '◎', 'Reports': '▦', 'Staff': '◫',
    'New Sale': '◧', 'Stock': '◎', 'History': '▤', 'Sync': '⟳'
  };
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ fontSize: 18, color: active ? BRASS : '#6E7682' }}>{icons[label] || '•'}</Text>
    </View>
  );
}

function OwnerTabs() {
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      tabBarStyle: { backgroundColor: CARD, borderTopColor: BORDER, borderTopWidth: 0.5 },
      tabBarActiveTintColor: BRASS,
      tabBarInactiveTintColor: '#6E7682',
      tabBarIcon: ({ focused }) => <TabIcon label={route.name} active={focused} />,
      headerStyle: { backgroundColor: CARD },
      headerTitleStyle: { color: '#ECEAE4' },
      headerShadowVisible: false,
    })}>
      <Tab.Screen name="Dashboard" component={OwnerDashboard} options={{ title: 'Dashboard' }} />
      <Tab.Screen name="Inventory" component={OwnerInventory} options={{ title: 'Inventory' }} />
      <Tab.Screen name="Reports" component={OwnerReports} options={{ title: 'Reports' }} />
      <Tab.Screen name="Staff" component={OwnerUsers} options={{ title: 'Staff' }} />
    </Tab.Navigator>
  );
}

function WorkerTabs() {
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      tabBarStyle: { backgroundColor: CARD, borderTopColor: BORDER, borderTopWidth: 0.5 },
      tabBarActiveTintColor: BRASS,
      tabBarInactiveTintColor: '#6E7682',
      tabBarIcon: ({ focused }) => <TabIcon label={route.name} active={focused} />,
      headerStyle: { backgroundColor: CARD },
      headerTitleStyle: { color: '#ECEAE4' },
      headerShadowVisible: false,
    })}>
      <Tab.Screen name="New Sale" component={WorkerPOS} options={{ title: 'New Sale' }} />
      <Tab.Screen name="Stock" component={WorkerStockCheck} options={{ title: 'Stock Check' }} />
      <Tab.Screen name="History" component={WorkerSaleHistory} options={{ title: 'Sale History' }} />
      <Tab.Screen name="Sync" component={SyncScreen} options={{ title: 'Sync' }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: BG }}>
        <ActivityIndicator color={BRASS} size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : user.role === 'owner' ? (
          <Stack.Screen name="OwnerApp" component={OwnerTabs} />
        ) : (
          <Stack.Screen name="WorkerApp" component={WorkerTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
