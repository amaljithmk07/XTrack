import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddTransactionModal } from './src/components/AddTransactionModal';
import { VaultLockScreen } from './src/components/VaultLockScreen';
import { ExpenseProvider, useExpenses } from './src/context/ExpenseContext';
import { AnalyticsScreen } from './src/screens/AnalyticsScreen';
import { EmiScreen } from './src/screens/EmiScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TransactionsScreen } from './src/screens/TransactionsScreen';
import { Transaction } from './src/types/expense';

type TabKey = 'home' | 'transactions' | 'emis' | 'analytics' | 'settings';

const TAB_ITEMS: {
  key: TabKey;
  label: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  activeIcon: keyof typeof MaterialCommunityIcons.glyphMap;
}[] = [
  { key: 'home', label: 'Home', icon: 'view-dashboard-outline', activeIcon: 'view-dashboard' },
  { key: 'transactions', label: 'Activity', icon: 'swap-horizontal', activeIcon: 'swap-horizontal' },
  { key: 'emis', label: 'EMIs', icon: 'calendar-clock-outline', activeIcon: 'calendar-clock' },
  { key: 'analytics', label: 'Insights', icon: 'chart-arc', activeIcon: 'chart-arc' },
  { key: 'settings', label: 'Settings', icon: 'cog-outline', activeIcon: 'cog' },
];

const AppShell: React.FC = () => {
  const {
    data,
    theme,
    isLoading,
    isLocked,
    isAppBackgrounded,
    lockVaultNow,
  } = useExpenses();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  if (!isLoading && isLocked) {
    return (
      <View style={[styles.root, { backgroundColor: theme.background }]}>
        <StatusBar style={theme.isDark ? 'light' : 'dark'} />
        <View style={styles.phoneFrame}>
          <VaultLockScreen />
        </View>
      </View>
    );
  }

  if (!isLoading && isAppBackgrounded && data.settings.lockEnabled) {
    return (
      <View
        style={[
          styles.root,
          {
            backgroundColor: theme.background,
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}
      >
        <StatusBar style={theme.isDark ? 'light' : 'dark'} />
        <MaterialCommunityIcons name="shield-lock" size={48} color={theme.primary} />
      </View>
    );
  }

  const openNewModal = () => {
    setEditingTx(null);
    setModalVisible(true);
  };

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setModalVisible(true);
  };

  const currentTabMeta = TAB_ITEMS.find((t) => t.key === activeTab)!;

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />

      <View
        style={[
          styles.phoneFrame,
          {
            backgroundColor: theme.background,
            paddingTop: Math.max(insets.top, Platform.OS === 'web' ? 12 : 8),
          },
        ]}
      >
        {/* Top App Bar */}
        <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
          <View style={styles.brandRow}>
            <View
              style={[
                styles.logoBadge,
                { backgroundColor: theme.heroBg, borderColor: theme.borderGold },
              ]}
            >
              <Image
                source={require('./assets/logo-mark.png')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
            <View>
              <Text style={[styles.appName, { color: theme.textPrimary }]}>XTrack</Text>
              <Text style={[styles.tabSubtitle, { color: theme.primary }]}>
                {currentTabMeta.label}
              </Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            {data.settings.lockEnabled && (
              <Pressable
                accessibilityLabel="Lock vault"
                onPress={lockVaultNow}
                style={[
                  styles.lockBtn,
                  { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
                ]}
              >
                <MaterialCommunityIcons
                  name="lock-outline"
                  size={16}
                  color={theme.primaryBright}
                />
              </Pressable>
            )}
            <View
              style={[
                styles.vaultBadge,
                { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
              ]}
            >
              <MaterialCommunityIcons name="diamond-stone" size={13} color={theme.primaryBright} />
              <Text style={[styles.vaultText, { color: theme.primaryBright }]}>
                {data.settings.currency}
              </Text>
            </View>
          </View>
        </View>

        {/* Body */}
        {isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={[styles.loadingText, { color: theme.textMuted }]}>
              Preparing your vault...
            </Text>
          </View>
        ) : (
          <View style={styles.body}>
            {activeTab === 'home' && (
              <HomeScreen
                onOpenAdd={openNewModal}
                onEditTransaction={openEditModal}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}
            {activeTab === 'transactions' && (
              <TransactionsScreen onEditTransaction={openEditModal} />
            )}
            {activeTab === 'emis' && <EmiScreen />}
            {activeTab === 'analytics' && <AnalyticsScreen />}
            {activeTab === 'settings' && <SettingsScreen />}
          </View>
        )}

        {/* Floating Quick-Add Button */}
        <Pressable
          accessibilityLabel="Add transaction"
          onPress={openNewModal}
          style={({ pressed }) => [
            styles.fab,
            {
              backgroundColor: theme.primary,
              borderColor: theme.primaryBright,
              bottom: 70 + Math.max(insets.bottom, 8),
              transform: [{ scale: pressed ? 0.94 : 1 }],
            },
          ]}
        >
          <MaterialCommunityIcons
            name="plus"
            size={28}
            color={theme.primaryTextOnGold}
          />
        </Pressable>

        {/* Bottom Tab Bar */}
        <View
          style={[
            styles.tabBar,
            {
              backgroundColor: theme.tabBar,
              borderTopColor: theme.border,
              paddingBottom: Math.max(insets.bottom, 10),
            },
          ]}
        >
          {TAB_ITEMS.map((item) => {
            const active = activeTab === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setActiveTab(item.key)}
                style={styles.tabItem}
              >
                <View
                  style={[
                    styles.tabIconWrap,
                    active && { backgroundColor: theme.primarySoft },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={active ? item.activeIcon : item.icon}
                    size={21}
                    color={active ? theme.primaryBright : theme.textMuted}
                  />
                </View>
                <Text
                  style={[
                    styles.tabLabel,
                    { color: active ? theme.primaryBright : theme.textMuted },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <AddTransactionModal
        visible={modalVisible}
        editingTransaction={editingTx}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <ExpenseProvider>
        <AppShell />
      </ExpenseProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  phoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    padding: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  appName: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  tabSubtitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  vaultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lockBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaultText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  body: {
    flex: 1,
  },
  fab: {
    position: 'absolute',
    right: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#D4AF37',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabIconWrap: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
});
