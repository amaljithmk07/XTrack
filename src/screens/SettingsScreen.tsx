import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FadeSlideView } from '../components/Motion';
import { PasscodeSetupModal } from '../components/PasscodeSetupModal';
import {
  CURRENCIES,
  CUSTOM_CATEGORY_COLORS,
  CUSTOM_CATEGORY_ICONS,
} from '../constants/categories';
import {
  ANDROID_APK_SIZE,
  ANDROID_APK_URL,
  ANDROID_APK_VERSION,
  APP_VERSION,
} from '../constants/links';
import { useExpenses } from '../context/ExpenseContext';
import { CurrencyCode, ThemeMode, TransactionType } from '../types/expense';
import { confirmAction, notifyMessage } from '../utils/dialogs';
import { exportTransactionsCsvFile } from '../utils/exportCsv';
import { getBiometricCapability } from '../utils/security';
import { checkForAppUpdate, ReleaseManifest } from '../utils/updateChecker';

interface SwitchPillProps {
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

const SwitchPill: React.FC<SwitchPillProps> = ({ checked, disabled, onToggle }) => {
  const { theme } = useExpenses();
  const slideAnim = useRef(new Animated.Value(checked ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: checked ? 1 : 0,
      friction: 7,
      tension: 120,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [checked, slideAnim]);

  const translateX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 20],
  });

  return (
    <Pressable
      disabled={disabled}
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked, disabled }}
      style={[
        styles.switchTrack,
        {
          backgroundColor: checked ? theme.primary : theme.surfaceElevated,
          borderColor: checked ? theme.primary : theme.border,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.switchThumb,
          {
            backgroundColor: checked ? '#FFFFFF' : theme.textMuted,
            transform: [{ translateX }],
          },
        ]}
      />
    </Pressable>
  );
};

export const SettingsScreen: React.FC = () => {
  const {
    data,
    theme,
    updateSettings,
    addCustomCategory,
    deleteCustomCategory,
    disableVaultLock,
    lockVaultNow,
    importCsvData,
    clearAllData,
  } = useExpenses();

  const primaryTone = theme.isDark ? theme.primaryBright : theme.primary;

  const [overallBudgetText, setOverallBudgetText] = useState(
    data.settings.overallMonthlyBudget > 0
      ? String(data.settings.overallMonthlyBudget)
      : ''
  );

  useEffect(() => {
    setOverallBudgetText(
      data.settings.overallMonthlyBudget > 0
        ? String(data.settings.overallMonthlyBudget)
        : ''
    );
  }, [data.settings.overallMonthlyBudget]);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<TransactionType>('expense');
  const [catIcon, setCatIcon] = useState(CUSTOM_CATEGORY_ICONS[0]);
  const [catColor, setCatColor] = useState(CUSTOM_CATEGORY_COLORS[0]);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [csvInput, setCsvInput] = useState('');

  const [passcodeModalOpen, setPasscodeModalOpen] = useState(false);
  const [disableModalOpen, setDisableModalOpen] = useState(false);
  const [disablePasscodeInput, setDisablePasscodeInput] = useState('');
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioLabel, setBioLabel] = useState('Fingerprint');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatusText, setUpdateStatusText] = useState(`v${APP_VERSION} · Up to date`);
  const [pendingRelease, setPendingRelease] = useState<ReleaseManifest | null>(null);

  const handleCheckUpdate = async () => {
    if (pendingRelease) {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.location.reload();
      } else {
        void Linking.openURL(pendingRelease.apkUrl);
      }
      return;
    }

    setCheckingUpdate(true);
    setUpdateStatusText('Checking for updates...');
    const res = await checkForAppUpdate();
    setCheckingUpdate(false);

    if (res.hasUpdate && res.latest) {
      setPendingRelease(res.latest);
      setUpdateStatusText(
        `v${res.latest.version} ready · Tap to ${Platform.OS === 'web' ? 'refresh' : 'download'}`
      );
    } else if (res.latest) {
      setUpdateStatusText(`v${APP_VERSION} · Up to date`);
    } else {
      setUpdateStatusText(`v${APP_VERSION} · Offline`);
    }
  };

  useEffect(() => {
    getBiometricCapability().then((cap) => {
      setBioAvailable(cap.available);
      setBioLabel(cap.label);
    });
  }, []);

  const handleDisableLock = async () => {
    const ok = await disableVaultLock(disablePasscodeInput);
    if (!ok) {
      notifyMessage('Incorrect Passcode', 'Enter your current PIN or password to disable Vault Lock.');
      return;
    }
    setDisablePasscodeInput('');
    setDisableModalOpen(false);
    notifyMessage('Vault Lock Off', 'App lock has been disabled.');
  };

  const handleSaveOverallBudget = () => {
    const val = Number.parseFloat(overallBudgetText.replace(/[^0-9.]/g, ''));
    const nextVal = Number.isFinite(val) && val > 0 ? Math.round(val * 100) / 100 : 0;
    updateSettings({ overallMonthlyBudget: nextVal });
    notifyMessage(
      'Budget Updated',
      nextVal > 0
        ? `Monthly budget cap set to ${CURRENCIES[data.settings.currency].symbol}${nextVal}.`
        : 'Monthly budget cap cleared.'
    );
  };

  const handleImportCsv = () => {
    const count = importCsvData(csvInput);
    if (count === 0) {
      notifyMessage(
        'Import Failed',
        'No valid rows found. Expected header: Date,Type,Category,Title,Amount,...'
      );
      return;
    }
    setCsvInput('');
    setImportModalOpen(false);
    notifyMessage('Import Complete', `Imported ${count} transaction(s).`);
  };

  const handleCreateCategory = () => {
    if (!catName.trim()) {
      notifyMessage('Missing Name', 'Please enter a category name.');
      return;
    }
    addCustomCategory(catName, catIcon, catColor, catType);
    setCatName('');
    setCatModalOpen(false);
  };

  const customCategories = data.categories.filter((c) => c.isCustom);

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Page Heading */}
      <View>
        <Text style={[styles.pageTitle, { color: theme.textPrimary }]}>
          Settings & vault
        </Text>
        <Text style={[styles.pageSub, { color: theme.textSecondary }]}>
          Privacy, currency, categories, and local backup
        </Text>
      </View>

      {/* PREFERENCES */}
      <FadeSlideView delay={30} style={styles.groupWrap}>
        <Text style={[styles.groupLabel, { color: theme.textSecondary }]}>PREFERENCES</Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {/* Currency Row */}
          <View style={[styles.groupRowCol, { borderBottomColor: theme.border, borderBottomWidth: 1 }]}>
            <View style={styles.rowHeaderLine}>
              <MaterialCommunityIcons name="cash-multiple" size={18} color={primaryTone} />
              <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>Currency</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => {
                const c = CURRENCIES[code];
                const active = data.settings.currency === code;
                return (
                  <Pressable
                    key={code}
                    onPress={() => updateSettings({ currency: code })}
                    style={[
                      styles.miniChip,
                      {
                        backgroundColor: active ? theme.primary : theme.surfaceLow,
                        borderColor: active ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.miniChipText,
                        { color: active ? '#FFFFFF' : theme.textSecondary },
                      ]}
                    >
                      {c.code} ({c.symbol})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Theme Mode Row */}
          <View style={[styles.groupRow, { borderBottomColor: theme.border, borderBottomWidth: 1 }]}>
            <View style={styles.rowLeft}>
              <MaterialCommunityIcons name="palette-outline" size={18} color={primaryTone} />
              <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>Theme</Text>
            </View>
            <View
              style={[
                styles.themeSegWrap,
                { backgroundColor: theme.surfaceLow, borderColor: theme.border },
              ]}
            >
              {(['light', 'system', 'dark'] as ThemeMode[]).map((mode) => {
                const active = data.settings.themeMode === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => updateSettings({ themeMode: mode })}
                    style={[
                      styles.themeSegBtn,
                      active && { backgroundColor: theme.primary },
                    ]}
                  >
                    <Text
                      style={[
                        styles.themeSegText,
                        { color: active ? '#FFFFFF' : theme.textSecondary },
                      ]}
                    >
                      {mode === 'light' ? 'Light' : mode === 'system' ? 'System' : 'Dark'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Monthly Budget Cap */}
          <View style={styles.groupRowCol}>
            <View style={styles.rowHeaderLine}>
              <MaterialCommunityIcons name="piggy-bank-outline" size={18} color={theme.income} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                  Monthly budget cap
                </Text>
                <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                  Tracks overall progress bar on Home
                </Text>
              </View>
            </View>
            <View style={styles.budgetRow}>
              <TextInput
                value={overallBudgetText}
                onChangeText={setOverallBudgetText}
                placeholder="e.g., 75000 (0 to disable)"
                placeholderTextColor={theme.textMuted}
                keyboardType="decimal-pad"
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.surfaceLow,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  },
                ]}
              />
              <Pressable
                onPress={handleSaveOverallBudget}
                style={[styles.saveSmallBtn, { backgroundColor: theme.primary }]}
              >
                <Text style={styles.saveSmallText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </FadeSlideView>

      {/* VAULT SECURITY */}
      <FadeSlideView delay={80} style={styles.groupWrap}>
        <View style={styles.groupHeaderRow}>
          <Text style={[styles.groupLabel, { color: theme.textSecondary }]}>VAULT SECURITY</Text>
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: data.settings.lockEnabled ? theme.incomeSoft : theme.surfaceLow,
              },
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                {
                  color: data.settings.lockEnabled ? theme.incomeBadgeText : theme.textSecondary,
                },
              ]}
            >
              {data.settings.lockEnabled ? 'Protected' : 'Unlocked'}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.groupCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Pressable
            onPress={() => setPasscodeModalOpen(true)}
            style={[
              styles.groupRow,
              data.settings.lockEnabled && {
                borderBottomColor: theme.border,
                borderBottomWidth: 1,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <MaterialCommunityIcons name="dialpad" size={19} color={primaryTone} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                  Vault passcode
                </Text>
                <Text
                  style={[
                    styles.rowSub,
                    { color: data.settings.lockEnabled ? theme.income : theme.textSecondary },
                  ]}
                >
                  {data.settings.lockEnabled
                    ? `${data.settings.passcodeMode === 'pin' ? 'Numeric PIN' : 'Password'} active`
                    : 'Set PIN or password to protect vault'}
                </Text>
              </View>
            </View>
            <Text style={[styles.linkText, { color: primaryTone }]}>
              {data.settings.lockEnabled ? 'Change' : 'Set up'}
            </Text>
          </Pressable>

          {data.settings.lockEnabled && (
            <>
              <View
                style={[styles.groupRow, { borderBottomColor: theme.border, borderBottomWidth: 1 }]}
              >
                <View style={styles.rowLeft}>
                  <MaterialCommunityIcons name="fingerprint" size={19} color={theme.textSecondary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                      Biometric unlock
                    </Text>
                    <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                      {bioAvailable
                        ? `Auto-prompt ${bioLabel} on launch`
                        : 'Enroll fingerprint in device settings'}
                    </Text>
                  </View>
                </View>
                <SwitchPill
                  checked={Boolean(data.settings.biometricsEnabled && bioAvailable)}
                  disabled={!bioAvailable}
                  onToggle={() =>
                    updateSettings({ biometricsEnabled: !data.settings.biometricsEnabled })
                  }
                />
              </View>

              <View
                style={[styles.groupRow, { borderBottomColor: theme.border, borderBottomWidth: 1 }]}
              >
                <View style={styles.rowLeft}>
                  <MaterialCommunityIcons name="eye-off-outline" size={19} color={theme.textSecondary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                      Privacy shield
                    </Text>
                    <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                      Lock when app backgrounds
                    </Text>
                  </View>
                </View>
                <SwitchPill
                  checked={data.settings.lockOnBackground}
                  onToggle={() =>
                    updateSettings({ lockOnBackground: !data.settings.lockOnBackground })
                  }
                />
              </View>

              <View style={styles.lockActionsRow}>
                <Pressable
                  onPress={lockVaultNow}
                  style={[
                    styles.halfBtn,
                    { backgroundColor: theme.surfaceLow, borderColor: theme.border },
                  ]}
                >
                  <MaterialCommunityIcons name="lock-outline" size={15} color={primaryTone} />
                  <Text style={[styles.halfBtnText, { color: primaryTone }]}>Lock Now</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setDisablePasscodeInput('');
                    setDisableModalOpen(true);
                  }}
                  style={[
                    styles.halfBtn,
                    { backgroundColor: theme.expenseSoft, borderColor: theme.expenseSoft },
                  ]}
                >
                  <MaterialCommunityIcons name="lock-open-outline" size={15} color={theme.expense} />
                  <Text style={[styles.halfBtnText, { color: theme.expense }]}>
                    Disable Lock
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </FadeSlideView>

      {/* CATEGORIES & BACKUP */}
      <FadeSlideView delay={130} style={styles.groupWrap}>
        <Text style={[styles.groupLabel, { color: theme.textSecondary }]}>
          CATEGORIES & BACKUP
        </Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {/* Custom Categories */}
          <View style={[styles.groupRowCol, { borderBottomColor: theme.border, borderBottomWidth: 1 }]}>
            <Pressable
              onPress={() => setCatModalOpen(true)}
              style={styles.groupRowInner}
            >
              <View style={styles.rowLeft}>
                <MaterialCommunityIcons name="shape-outline" size={19} color={theme.textSecondary} />
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                  Custom categories
                </Text>
              </View>
              <Text style={[styles.linkText, { color: primaryTone }]}>
                + New ({customCategories.length})
              </Text>
            </Pressable>

            {customCategories.length > 0 && (
              <View style={styles.customCatList}>
                {customCategories.map((cat) => (
                  <View
                    key={cat.id}
                    style={[
                      styles.customCatRow,
                      { backgroundColor: theme.surfaceLow, borderColor: theme.border },
                    ]}
                  >
                    <View style={styles.customCatLeft}>
                      <MaterialCommunityIcons
                        name={cat.icon as keyof typeof MaterialCommunityIcons.glyphMap}
                        size={17}
                        color={cat.color}
                      />
                      <Text style={[styles.customCatName, { color: theme.textPrimary }]}>
                        {cat.name}
                      </Text>
                      <Text style={[styles.customCatType, { color: theme.textMuted }]}>
                        ({cat.type})
                      </Text>
                    </View>
                    <Pressable
                      onPress={() =>
                        confirmAction(
                          'Delete Category',
                          `Delete "${cat.name}"? Existing entries move to Other.`,
                          () => deleteCustomCategory(cat.id)
                        )
                      }
                    >
                      <MaterialCommunityIcons name="trash-can-outline" size={17} color={theme.expense} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Export CSV */}
          <Pressable
            onPress={() => void exportTransactionsCsvFile(data.transactions, data.categories)}
            style={[styles.groupRow, { borderBottomColor: theme.border, borderBottomWidth: 1 }]}
          >
            <View style={styles.rowLeft}>
              <MaterialCommunityIcons name="download-outline" size={19} color={theme.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                  Export CSV
                </Text>
                <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                  {data.transactions.length} entries stored locally
                </Text>
              </View>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={19} color={theme.textMuted} />
          </Pressable>

          {/* Import CSV */}
          <Pressable
            onPress={() => setImportModalOpen(true)}
            style={[styles.groupRow, { borderBottomColor: theme.border, borderBottomWidth: 1 }]}
          >
            <View style={styles.rowLeft}>
              <MaterialCommunityIcons name="upload-outline" size={19} color={theme.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                  Import CSV backup
                </Text>
                <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                  Paste exported rows to restore entries
                </Text>
              </View>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={19} color={theme.textMuted} />
          </Pressable>

          {/* App Version & Update Check */}
          <Pressable
            onPress={() => void handleCheckUpdate()}
            disabled={checkingUpdate}
            style={[
              styles.groupRow,
              Platform.OS === 'web' && {
                borderBottomColor: theme.border,
                borderBottomWidth: 1,
              },
            ]}
          >
            <View style={styles.rowLeft}>
              <MaterialCommunityIcons name="update" size={19} color={theme.income} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                  {pendingRelease ? `Update ready (v${pendingRelease.version})` : 'App version'}
                </Text>
                <Text
                  style={[
                    styles.rowSub,
                    { color: pendingRelease ? primaryTone : theme.textSecondary },
                  ]}
                >
                  {updateStatusText}
                </Text>
              </View>
            </View>
            <Text style={[styles.linkText, { color: primaryTone }]}>
              {pendingRelease ? 'Update' : 'Check'}
            </Text>
          </Pressable>

          {Platform.OS === 'web' && (
            <Pressable
              onPress={() => void Linking.openURL(ANDROID_APK_URL)}
              style={styles.groupRow}
            >
              <View style={styles.rowLeft}>
                <MaterialCommunityIcons name="cellphone" size={19} color={primaryTone} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                    Android App ({ANDROID_APK_VERSION})
                  </Text>
                  <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                    Offline APK · {ANDROID_APK_SIZE}
                  </Text>
                </View>
              </View>
              <Text style={[styles.linkText, { color: primaryTone }]}>Download</Text>
            </Pressable>
          )}
        </View>
      </FadeSlideView>

      {/* DANGER ZONE */}
      <Pressable
        onPress={() =>
          confirmAction(
            'Clear All Data',
            'This permanently removes all transactions, budgets, and EMIs from this device.',
            clearAllData,
            'Clear All'
          )
        }
        style={[styles.dangerBtn, { backgroundColor: theme.expenseSoft }]}
      >
        <MaterialCommunityIcons name="delete-forever-outline" size={19} color={theme.expense} />
        <Text style={[styles.dangerBtnText, { color: theme.expense }]}>
          Clear All Local Data
        </Text>
      </Pressable>

      {/* New Custom Category Modal */}
      <Modal
        visible={catModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setCatModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                New Category
              </Text>
              <Pressable onPress={() => setCatModalOpen(false)}>
                <MaterialCommunityIcons name="close" size={22} color={theme.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.themeRow}>
              {(['expense', 'income'] as TransactionType[]).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setCatType(t)}
                  style={[
                    styles.themeBtn,
                    {
                      backgroundColor: catType === t ? theme.primary : theme.surfaceLow,
                      borderColor: catType === t ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.themeLabel,
                      { color: catType === t ? '#FFFFFF' : theme.textSecondary },
                    ]}
                  >
                    {t}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              value={catName}
              onChangeText={setCatName}
              placeholder="Category name (e.g., Coffee, Gold)"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.surfaceLow,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
            />

            <View style={styles.iconGrid}>
              {CUSTOM_CATEGORY_ICONS.map((icon) => (
                <Pressable
                  key={icon}
                  onPress={() => setCatIcon(icon)}
                  style={[
                    styles.iconOption,
                    {
                      backgroundColor: catIcon === icon ? `${catColor}22` : theme.surfaceLow,
                      borderColor: catIcon === icon ? catColor : theme.border,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={icon as keyof typeof MaterialCommunityIcons.glyphMap}
                    size={18}
                    color={catColor}
                  />
                </Pressable>
              ))}
            </View>

            <View style={styles.colorRow}>
              {CUSTOM_CATEGORY_COLORS.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setCatColor(c)}
                  style={[
                    styles.colorSwatch,
                    {
                      backgroundColor: c,
                      borderWidth: catColor === c ? 3 : 0,
                      borderColor: theme.textPrimary,
                    },
                  ]}
                />
              ))}
            </View>

            <Pressable
              onPress={handleCreateCategory}
              style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.primaryBtnText}>Create Category</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        visible={importModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setImportModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                Import CSV
              </Text>
              <Pressable onPress={() => setImportModalOpen(false)}>
                <MaterialCommunityIcons name="close" size={22} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Text style={[styles.mutedDesc, { color: theme.textSecondary }]}>
              Paste CSV contents exported from XTrack:
            </Text>
            <TextInput
              value={csvInput}
              onChangeText={setCsvInput}
              multiline
              numberOfLines={6}
              placeholder="Date,Type,Category,Title,Amount,Payment Method,Recurrence,Note"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.csvBox,
                {
                  backgroundColor: theme.surfaceLow,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
            />
            <Pressable
              onPress={handleImportCsv}
              style={[styles.primaryBtn, { backgroundColor: theme.income }]}
            >
              <Text style={styles.primaryBtnText}>Import Entries</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <PasscodeSetupModal
        visible={passcodeModalOpen}
        onClose={() => setPasscodeModalOpen(false)}
      />

      {/* Disable Lock Verification Modal */}
      <Modal
        visible={disableModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setDisableModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                Disable Vault Lock
              </Text>
              <Pressable onPress={() => setDisableModalOpen(false)}>
                <MaterialCommunityIcons name="close" size={22} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Text style={[styles.mutedDesc, { color: theme.textSecondary }]}>
              Enter your current PIN or password to turn off app lock:
            </Text>
            <TextInput
              value={disablePasscodeInput}
              onChangeText={setDisablePasscodeInput}
              secureTextEntry
              autoCapitalize="none"
              placeholder="Current passcode"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.surfaceLow,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
            />
            <Pressable
              onPress={() => void handleDisableLock()}
              style={[styles.primaryBtn, { backgroundColor: theme.expense }]}
            >
              <Text style={styles.primaryBtnText}>Verify & Disable</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 112,
    gap: 18,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  pageSub: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  groupWrap: {
    gap: 8,
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  groupLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  groupCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  groupRowCol: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
  },
  groupRowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowHeaderLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 1,
  },
  linkText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  chipRow: {
    flexDirection: 'row',
    gap: 6,
  },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  miniChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  themeSegWrap: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 999,
    borderWidth: 1,
    gap: 2,
  },
  themeSegBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  themeSegText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  switchTrack: {
    width: 44,
    height: 24,
    borderRadius: 999,
    borderWidth: 1,
    padding: 3,
    flexDirection: 'row',
    alignItems: 'center',
  },
  switchThumb: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  budgetRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '500',
  },
  saveSmallBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveSmallText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  lockActionsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  halfBtn: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  halfBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  customCatList: {
    gap: 6,
  },
  customCatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  customCatLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  customCatName: {
    fontSize: 13,
    fontWeight: '600',
  },
  customCatType: {
    fontSize: 11.5,
    textTransform: 'capitalize',
  },
  dangerBtn: {
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dangerBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  mutedDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeLabel: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  iconOption: {
    width: 38,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorSwatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  csvBox: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
    minHeight: 110,
    textAlignVertical: 'top',
    fontSize: 12.5,
  },
  primaryBtn: {
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
