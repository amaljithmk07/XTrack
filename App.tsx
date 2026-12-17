import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurTargetView, BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import React, { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddTransactionModal } from './src/components/AddTransactionModal';
import { AiCoachModal } from './src/components/AiCoachModal';
import { AppFlowModal } from './src/components/AppFlowModal';
import { GlassTabItem, LiquidGlassTabBar } from './src/components/LiquidGlassTabBar';
import { UpdateBanner } from './src/components/UpdateBanner';
import { VaultLockScreen } from './src/components/VaultLockScreen';
import { ExpenseProvider, useExpenses } from './src/context/ExpenseContext';
import { AnalyticsScreen } from './src/screens/AnalyticsScreen';
import { EmiScreen } from './src/screens/EmiScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TransactionsScreen } from './src/screens/TransactionsScreen';
import { Transaction, TransactionType } from './src/types/expense';
import { checkForAppUpdate, ReleaseManifest } from './src/utils/updateChecker';

type TabKey = 'home' | 'transactions' | 'emis' | 'analytics' | 'settings';

const TAB_ITEMS: (GlassTabItem<TabKey> & { subtitle: string })[] = [
  {
    key: 'home',
    label: 'Home',
    subtitle: 'Balance & Salary Coach',
    icon: 'view-dashboard-outline',
    activeIcon: 'view-dashboard',
  },
  {
    key: 'transactions',
    label: 'Activity',
    subtitle: 'Search & Filter Ledger',
    icon: 'swap-horizontal',
    activeIcon: 'swap-horizontal',
  },
  {
    key: 'emis',
    label: 'EMIs',
    subtitle: 'Loans & Interest Tracker',
    icon: 'calendar-clock-outline',
    activeIcon: 'calendar-clock',
  },
  {
    key: 'analytics',
    label: 'Insights',
    subtitle: '50/30/20 & Category Limits',
    icon: 'chart-arc',
    activeIcon: 'chart-arc',
  },
  {
    key: 'settings',
    label: 'Settings',
    subtitle: 'Privacy, Currency & Backup',
    icon: 'cog-outline',
    activeIcon: 'cog',
  },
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
  const blurTargetRef = useRef<ComponentRef<typeof View> | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [presetType, setPresetType] = useState<TransactionType>('expense');
  const [presetCategoryId, setPresetCategoryId] = useState<string | undefined>(undefined);
  const [flowGuideVisible, setFlowGuideVisible] = useState(false);
  const [aiModalVisible, setAiModalVisible] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<ReleaseManifest | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const lastUpdateCheckRef = useRef<number>(0);

  useEffect(() => {
    if (isLoading || isLocked) return;

    const runSilentCheck = () => {
      const now = Date.now();
      if (now - lastUpdateCheckRef.current < 10 * 60 * 1000) return;
      lastUpdateCheckRef.current = now;
      void checkForAppUpdate().then((res) => {
        if (res.hasUpdate && res.latest) {
          setAvailableUpdate(res.latest);
        }
      });
    };

    runSilentCheck();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') runSilentCheck();
    });
    return () => sub.remove();
  }, [isLoading, isLocked]);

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

  const openNewModal = (type: TransactionType = 'expense', categoryId?: string) => {
    setEditingTx(null);
    setPresetType(type);
    setPresetCategoryId(categoryId);
    setModalVisible(true);
  };

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setModalVisible(true);
  };

  const currentTabMeta = TAB_ITEMS.find((t) => t.key === activeTab)!;
  const topInset = Math.max(insets.top, Platform.OS === 'web' ? 10 : 8);
  const headerHeight = topInset + 56;

  const webGlassHeader =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        } as Record<string, string>)
      : undefined;

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor:
            Platform.OS === 'web'
              ? theme.isDark
                ? '#020203'
                : '#EAE6DC'
              : theme.background,
        },
      ]}
    >
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />

      <View
        style={[
          styles.phoneFrame,
          { backgroundColor: theme.background },
          Platform.OS === 'web' && {
            borderLeftWidth: 0.75,
            borderRightWidth: 0.75,
            borderColor: theme.border,
          },
        ]}
      >
        {/* Main scrollable viewport wrapped in BlurTargetView so Android blurs cleanly behind floating glass */}
        <BlurTargetView ref={blurTargetRef} style={styles.blurTarget}>
          {/* Subtle ambient gold glow at the top of the vault */}
          <View
            pointerEvents="none"
            style={[
              styles.ambientGlow,
              { backgroundColor: theme.isDark ? 'rgba(212, 175, 55, 0.06)' : 'rgba(212, 175, 55, 0.09)' },
            ]}
          />

          <View style={[styles.body, { paddingTop: headerHeight }]}>
            {availableUpdate && dismissedVersion !== availableUpdate.version && (
              <UpdateBanner
                release={availableUpdate}
                onDismiss={() => setDismissedVersion(availableUpdate.version)}
              />
            )}
            {isLoading ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator size="large" color={theme.primary} />
                <Text style={[styles.loadingText, { color: theme.textMuted }]}>
                  Preparing your vault...
                </Text>
              </View>
            ) : (
              <>
                {activeTab === 'home' && (
                  <HomeScreen
                    onOpenAdd={() => openNewModal('expense')}
                    onOpenAddSalary={() => openNewModal('income', 'inc-salary')}
                    onOpenGuide={() => setFlowGuideVisible(true)}
                    onOpenAi={() => {
                      setAiInitialPrompt(null);
                      setAiModalVisible(true);
                    }}
                    onEditTransaction={openEditModal}
                    onNavigateTab={(tab) => setActiveTab(tab)}
                  />
                )}
                {activeTab === 'transactions' && (
                  <TransactionsScreen
                    onOpenAdd={() => openNewModal('expense')}
                    onEditTransaction={openEditModal}
                  />
                )}
                {activeTab === 'emis' && (
                  <EmiScreen
                    onAskAi={(prompt) => {
                      setAiInitialPrompt(prompt ?? null);
                      setAiModalVisible(true);
                    }}
                  />
                )}
                {activeTab === 'analytics' && (
                  <AnalyticsScreen
                    onOpenAddSalary={() => openNewModal('income', 'inc-salary')}
                    onOpenAddExpense={() => openNewModal('expense')}
                  />
                )}
                {activeTab === 'settings' && <SettingsScreen />}
              </>
            )}
          </View>
        </BlurTargetView>

        {/* Translucent iOS Liquid Glass Header Bar */}
        <View
          style={[
            styles.topBar,
            {
              paddingTop: topInset,
              borderBottomColor: theme.glassBorder,
              backgroundColor: theme.glassHeaderBg,
            },
            webGlassHeader,
          ]}
        >
          {Platform.OS !== 'web' && (
            <BlurView
              intensity={60}
              tint={theme.isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
              blurMethod="dimezisBlurViewSdk31Plus"
              blurTarget={blurTargetRef}
              style={StyleSheet.absoluteFill}
            />
          )}

          <View style={styles.topBarContent}>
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
              <View style={styles.brandTextWrap}>
                <Text numberOfLines={1} style={[styles.appName, { color: theme.textPrimary }]}>
                  XTrack
                </Text>
                <Text numberOfLines={1} style={[styles.tabSubtitle, { color: theme.textMuted }]}>
                  {currentTabMeta.subtitle}
                </Text>
              </View>
            </View>

            <View style={styles.headerRight}>
              <Pressable
                accessibilityLabel="Open XTrack AI Coach"
                onPress={() => {
                  setAiInitialPrompt(null);
                  setAiModalVisible(true);
                }}
                style={[
                  styles.aiHeaderBtn,
                  { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
                ]}
              >
                <MaterialCommunityIcons
                  name="robot-happy-outline"
                  size={15}
                  color={theme.primaryBright}
                />
                <Text style={[styles.aiHeaderText, { color: theme.primaryBright }]}>AI</Text>
              </Pressable>
              <Pressable
                accessibilityLabel="How XTrack works"
                onPress={() => setFlowGuideVisible(true)}
                style={[
                  styles.glassIconBtn,
                  {
                    backgroundColor: theme.isDark
                      ? 'rgba(255, 255, 255, 0.06)'
                      : 'rgba(0, 0, 0, 0.04)',
                    borderColor: theme.border,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="help-circle-outline"
                  size={17}
                  color={theme.textSecondary}
                />
              </Pressable>
              {data.settings.lockEnabled && (
                <Pressable
                  accessibilityLabel="Lock vault"
                  onPress={lockVaultNow}
                  style={[
                    styles.glassIconBtn,
                    {
                      backgroundColor: theme.isDark
                        ? 'rgba(255, 255, 255, 0.06)'
                        : 'rgba(0, 0, 0, 0.04)',
                      borderColor: theme.border,
                    },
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
                <Text style={[styles.vaultText, { color: theme.primaryBright }]}>
                  {data.settings.currency}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Floating iOS Liquid Glass Navigation Pill + Quick-Add Orb */}
        <LiquidGlassTabBar
          items={TAB_ITEMS}
          activeKey={activeTab}
          bottomInset={insets.bottom}
          blurTargetRef={blurTargetRef}
          onSelect={(key) => setActiveTab(key)}
          onPressAdd={() => openNewModal('expense')}
        />
      </View>

      <AddTransactionModal
        visible={modalVisible}
        editingTransaction={editingTx}
        initialType={presetType}
        initialCategoryId={presetCategoryId}
        onClose={() => setModalVisible(false)}
      />

      <AppFlowModal
        visible={flowGuideVisible}
        onClose={() => setFlowGuideVisible(false)}
        onQuickAddSalary={() => openNewModal('income', 'inc-salary')}
        onQuickAddExpense={() => openNewModal('expense')}
        onNavigateTab={(tab) => setActiveTab(tab)}
      />

      <AiCoachModal
        visible={aiModalVisible}
        initialPrompt={aiInitialPrompt}
        onClose={() => {
          setAiModalVisible(false);
          setAiInitialPrompt(null);
        }}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onQuickAddSalary={() => openNewModal('income', 'inc-salary')}
        onQuickAddExpense={() => openNewModal('expense')}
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
    maxWidth: 460,
    alignSelf: 'center',
    overflow: 'hidden',
  },
  blurTarget: {
    flex: 1,
  },
  ambientGlow: {
    position: 'absolute',
    top: -90,
    left: -40,
    right: -40,
    height: 240,
    borderRadius: 160,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderBottomWidth: 0.75,
    overflow: 'hidden',
    zIndex: 25,
  },
  topBarContent: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    gap: 8,
  },
  brandRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 4,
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
    letterSpacing: -0.2,
  },
  tabSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  vaultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  glassIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiHeaderBtn: {
    height: 32,
    paddingHorizontal: 9,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  aiHeaderText: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  vaultText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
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
});
