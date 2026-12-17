import { MaterialCommunityIcons } from '@expo/vector-icons';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import {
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
import { transactionsToCsv } from '../utils/csv';
import { confirmAction, notifyMessage } from '../utils/dialogs';
import {
  clearGeminiApiKey,
  getBiometricCapability,
  getGeminiApiKey,
  saveGeminiApiKey,
} from '../utils/security';
import { checkForAppUpdate, ReleaseManifest } from '../utils/updateChecker';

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

  // Security / Privacy modals
  const [passcodeModalOpen, setPasscodeModalOpen] = useState(false);
  const [disableModalOpen, setDisableModalOpen] = useState(false);
  const [disablePasscodeInput, setDisablePasscodeInput] = useState('');
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioLabel, setBioLabel] = useState('Fingerprint');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatusText, setUpdateStatusText] = useState(`Installed v${APP_VERSION}`);
  const [pendingRelease, setPendingRelease] = useState<ReleaseManifest | null>(null);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [showGeminiKey, setShowGeminiKey] = useState(false);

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
        `Update v${res.latest.version} ready · Tap to ${Platform.OS === 'web' ? 'refresh' : 'download APK'}`
      );
    } else if (res.latest) {
      setUpdateStatusText(`You are on the latest version (v${APP_VERSION})`);
    } else {
      setUpdateStatusText(`Installed v${APP_VERSION} · Connect to check online`);
    }
  };

  useEffect(() => {
    getBiometricCapability().then((cap) => {
      setBioAvailable(cap.available);
      setBioLabel(cap.label);
    });
    void getGeminiApiKey().then((saved) => {
      const has = Boolean(saved && saved.trim());
      setHasGeminiKey(has);
      if (saved) setGeminiKeyInput(saved);
    });
  }, []);

  const handleSaveGeminiKey = async () => {
    const trimmed = geminiKeyInput.trim();
    if (!trimmed) {
      notifyMessage('API Key Required', 'Paste your Google Gemini API key or tap Clear to remove it.');
      return;
    }
    await saveGeminiApiKey(trimmed);
    setHasGeminiKey(true);
    notifyMessage('Gemini Connected', 'XTrack AI Coach will now use real Google Gemini responses when online.');
  };

  const handleClearGeminiKey = async () => {
    await clearGeminiApiKey();
    setGeminiKeyInput('');
    setHasGeminiKey(false);
    notifyMessage('Gemini Key Cleared', 'XTrack AI Coach reverted to offline-only calculations.');
  };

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
        ? `Overall monthly budget set to ${CURRENCIES[data.settings.currency].symbol}${nextVal}.`
        : 'Overall monthly budget cleared.'
    );
  };

  const handleExportCsv = async () => {
    if (data.transactions.length === 0) {
      notifyMessage('Nothing to Export', 'Add at least one transaction before exporting CSV.');
      return;
    }

    const csv = transactionsToCsv(data.transactions, data.categories);
    const filename = `xtrack-export-${new Date().toISOString().slice(0, 10)}.csv`;

    try {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        anchor.click();
        URL.revokeObjectURL(url);
        notifyMessage('Export Ready', `Downloaded ${filename}`);
        return;
      }

      const file = new File(Paths.cache, filename);
      file.create({ overwrite: true });
      await file.write(csv);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'text/csv',
          dialogTitle: 'Export Xtrack Transactions',
        });
      } else {
        notifyMessage('Export Saved', `Saved to ${file.uri}`);
      }
    } catch {
      notifyMessage('Export Failed', 'Could not create the CSV export file.');
    }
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
      {/* Vault Privacy & Security */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.borderGold },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.secTitleRow}>
            <MaterialCommunityIcons
              name={data.settings.lockEnabled ? 'shield-check-outline' : 'shield-lock'}
              size={19}
              color={theme.primaryBright}
            />
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              Vault Privacy & Lock
            </Text>
          </View>
          <View
            style={[
              styles.secBadge,
              {
                backgroundColor: data.settings.lockEnabled
                  ? theme.incomeSoft
                  : theme.background,
                borderColor: data.settings.lockEnabled ? theme.income : theme.border,
              },
            ]}
          >
            <Text
              style={[
                styles.secBadgeText,
                {
                  color: data.settings.lockEnabled ? theme.income : theme.textMuted,
                },
              ]}
            >
              {data.settings.lockEnabled ? 'Protected' : 'Off'}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => setPasscodeModalOpen(true)}
          style={[
            styles.actionRow,
            { borderColor: theme.borderGold, backgroundColor: theme.primarySoft },
          ]}
        >
          <MaterialCommunityIcons name="key-variant" size={20} color={theme.primaryBright} />
          <View style={styles.actionBody}>
            <Text style={[styles.actionTitle, { color: theme.textPrimary }]}>
              {data.settings.lockEnabled ? 'Change Password / PIN' : 'Set Password / PIN Lock'}
            </Text>
            <Text style={[styles.actionSub, { color: theme.textSecondary }]}>
              {data.settings.lockEnabled
                ? `Active mode: ${data.settings.passcodeMode === 'pin' ? 'Numeric PIN' : 'Password'}`
                : 'Require password or fingerprint to open Xtrack'}
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={18} color={theme.primaryBright} />
        </Pressable>

        {data.settings.lockEnabled && (
          <>
            <Pressable
              disabled={!bioAvailable}
              onPress={() =>
                updateSettings({ biometricsEnabled: !data.settings.biometricsEnabled })
              }
              style={[
                styles.actionRow,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.background,
                  opacity: bioAvailable ? 1 : 0.55,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="fingerprint"
                size={20}
                color={data.settings.biometricsEnabled ? theme.primaryBright : theme.textMuted}
              />
              <View style={styles.actionBody}>
                <Text style={[styles.actionTitle, { color: theme.textPrimary }]}>
                  {bioLabel} Unlock
                </Text>
                <Text style={[styles.actionSub, { color: theme.textMuted }]}>
                  {bioAvailable
                    ? data.settings.biometricsEnabled
                      ? 'Enabled for quick biometric unlock'
                      : 'Tap to enable fingerprint unlock'
                    : 'Enroll fingerprint in device settings to use'}
                </Text>
              </View>
              <MaterialCommunityIcons
                name={
                  data.settings.biometricsEnabled && bioAvailable
                    ? 'check-circle'
                    : 'circle-outline'
                }
                size={20}
                color={
                  data.settings.biometricsEnabled && bioAvailable
                    ? theme.primaryBright
                    : theme.textMuted
                }
              />
            </Pressable>

            <Pressable
              onPress={() =>
                updateSettings({ lockOnBackground: !data.settings.lockOnBackground })
              }
              style={[
                styles.actionRow,
                { borderColor: theme.border, backgroundColor: theme.background },
              ]}
            >
              <MaterialCommunityIcons
                name="lock-reset"
                size={20}
                color={data.settings.lockOnBackground ? theme.primaryBright : theme.textMuted}
              />
              <View style={styles.actionBody}>
                <Text style={[styles.actionTitle, { color: theme.textPrimary }]}>
                  Auto-Lock When Leaving App
                </Text>
                <Text style={[styles.actionSub, { color: theme.textMuted }]}>
                  {data.settings.lockOnBackground
                    ? 'Locks immediately in app switcher'
                    : 'Only locks on fresh app launch'}
                </Text>
              </View>
              <MaterialCommunityIcons
                name={data.settings.lockOnBackground ? 'check-circle' : 'circle-outline'}
                size={20}
                color={data.settings.lockOnBackground ? theme.primaryBright : theme.textMuted}
              />
            </Pressable>

            <View style={styles.lockActionsRow}>
              <Pressable
                onPress={lockVaultNow}
                style={[
                  styles.halfBtn,
                  { backgroundColor: theme.background, borderColor: theme.borderGold },
                ]}
              >
                <MaterialCommunityIcons name="lock-outline" size={16} color={theme.primaryBright} />
                <Text style={[styles.halfBtnText, { color: theme.primaryBright }]}>
                  Lock Now
                </Text>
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
                <MaterialCommunityIcons name="lock-open-outline" size={16} color={theme.expense} />
                <Text style={[styles.halfBtnText, { color: theme.expense }]}>
                  Disable Lock
                </Text>
              </Pressable>
            </View>
          </>
        )}
      </View>

      {/* Currency */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Currency</Text>
        <View style={styles.chipWrap}>
          {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => {
            const c = CURRENCIES[code];
            const active = data.settings.currency === code;
            return (
              <Pressable
                key={code}
                onPress={() => updateSettings({ currency: code })}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.primarySoft : theme.background,
                    borderColor: active ? theme.borderGold : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? theme.primaryBright : theme.textSecondary },
                  ]}
                >
                  {c.symbol} {c.code}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Appearance */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Appearance</Text>
        <View style={styles.themeRow}>
          {(['dark', 'light', 'system'] as ThemeMode[]).map((mode) => {
            const active = data.settings.themeMode === mode;
            const icon =
              mode === 'system'
                ? 'cellphone'
                : mode === 'light'
                ? 'weather-sunny'
                : 'weather-night';
            return (
              <Pressable
                key={mode}
                onPress={() => updateSettings({ themeMode: mode })}
                style={[
                  styles.themeBtn,
                  {
                    backgroundColor: active ? theme.primarySoft : theme.background,
                    borderColor: active ? theme.borderGold : theme.border,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={icon}
                  size={16}
                  color={active ? theme.primaryBright : theme.textSecondary}
                />
                <Text
                  style={[
                    styles.themeLabel,
                    { color: active ? theme.primaryBright : theme.textSecondary },
                  ]}
                >
                  {mode === 'dark' ? 'Obsidian' : mode}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Overall Monthly Budget */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
          Monthly Spend Limit
        </Text>
        <View style={styles.budgetRow}>
          <TextInput
            value={overallBudgetText}
            onChangeText={setOverallBudgetText}
            placeholder="e.g., 50000 (0 to disable)"
            placeholderTextColor={theme.textMuted}
            keyboardType="decimal-pad"
            style={[
              styles.input,
              {
                backgroundColor: theme.background,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
          />
          <Pressable
            onPress={handleSaveOverallBudget}
            style={[styles.saveSmallBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={[styles.saveSmallText, { color: theme.primaryTextOnGold }]}>
              Save
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Custom Categories */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Custom Categories
          </Text>
          <Pressable
            onPress={() => setCatModalOpen(true)}
            style={[
              styles.smallAction,
              { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
            ]}
          >
            <MaterialCommunityIcons name="plus" size={16} color={theme.primaryBright} />
            <Text style={[styles.smallActionText, { color: theme.primaryBright }]}>New</Text>
          </Pressable>
        </View>

        {customCategories.length === 0 ? (
          <Text style={[styles.mutedDesc, { color: theme.textMuted }]}>
            Create custom categories with your own icons and accent colors.
          </Text>
        ) : (
          <View style={styles.customCatList}>
            {customCategories.map((cat) => (
              <View
                key={cat.id}
                style={[
                  styles.customCatRow,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}
              >
                <View style={styles.customCatLeft}>
                  <MaterialCommunityIcons
                    name={cat.icon as keyof typeof MaterialCommunityIcons.glyphMap}
                    size={18}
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
                  <MaterialCommunityIcons name="trash-can-outline" size={18} color={theme.expense} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Real AI Coach (Gemini BYOK) */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.cardHeader}>
          <View style={styles.secTitleRow}>
            <MaterialCommunityIcons name="robot-happy-outline" size={18} color={theme.primaryBright} />
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              XTrack AI (Gemini)
            </Text>
          </View>
          <View
            style={[
              styles.secBadge,
              {
                backgroundColor: hasGeminiKey ? theme.incomeSoft : theme.primarySoft,
                borderColor: hasGeminiKey ? theme.income : theme.borderGold,
              },
            ]}
          >
            <Text
              style={[
                styles.secBadgeText,
                { color: hasGeminiKey ? theme.income : theme.primaryBright },
              ]}
            >
              {hasGeminiKey ? 'Connected' : 'Offline Mode'}
            </Text>
          </View>
        </View>

        <Text style={[styles.helperText, { color: theme.textSecondary }]}>
          Paste your free Google Gemini API key (stored encrypted on this device) to upgrade XTrack AI from offline rules to a live Gemini LLM.
        </Text>

        <View style={styles.aiKeyRow}>
          <TextInput
            value={geminiKeyInput}
            onChangeText={setGeminiKeyInput}
            placeholder="AIzaSy... (Google Gemini API key)"
            placeholderTextColor={theme.textMuted}
            secureTextEntry={!showGeminiKey}
            autoCapitalize="none"
            autoCorrect={false}
            style={[
              styles.input,
              styles.aiKeyInput,
              { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary },
            ]}
          />
          <Pressable
            accessibilityLabel={showGeminiKey ? 'Hide key' : 'Show key'}
            onPress={() => setShowGeminiKey((v) => !v)}
            style={[styles.eyeBtn, { backgroundColor: theme.background, borderColor: theme.border }]}
          >
            <MaterialCommunityIcons
              name={showGeminiKey ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={theme.textSecondary}
            />
          </Pressable>
        </View>

        <View style={styles.lockActionsRow}>
          <Pressable
            onPress={() => void handleSaveGeminiKey()}
            style={[styles.halfBtn, { backgroundColor: theme.primarySoft, borderColor: theme.borderGold }]}
          >
            <MaterialCommunityIcons name="check-circle-outline" size={16} color={theme.primaryBright} />
            <Text style={[styles.halfBtnText, { color: theme.primaryBright }]}>
              Save Gemini Key
            </Text>
          </Pressable>
          {hasGeminiKey ? (
            <Pressable
              onPress={() => void handleClearGeminiKey()}
              style={[styles.halfBtn, { backgroundColor: theme.expenseSoft, borderColor: theme.expense }]}
            >
              <MaterialCommunityIcons name="trash-can-outline" size={16} color={theme.expense} />
              <Text style={[styles.halfBtnText, { color: theme.expense }]}>
                Clear Key
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => void Linking.openURL('https://aistudio.google.com/apikey')}
              style={[styles.halfBtn, { backgroundColor: theme.background, borderColor: theme.border }]}
            >
              <MaterialCommunityIcons name="open-in-new" size={15} color={theme.textSecondary} />
              <Text style={[styles.halfBtnText, { color: theme.textSecondary }]}>
                Get Free Key
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Data & Export */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
          Vault Data & Backup
        </Text>

        {Platform.OS === 'web' && (
          <Pressable
            onPress={() => void Linking.openURL(ANDROID_APK_URL)}
            style={[
              styles.actionRow,
              { borderColor: theme.borderGold, backgroundColor: theme.primarySoft },
            ]}
          >
            <MaterialCommunityIcons name="cellphone" size={20} color={theme.primaryBright} />
            <View style={styles.actionBody}>
              <Text style={[styles.actionTitle, { color: theme.textPrimary }]}>
                Download Android App ({ANDROID_APK_VERSION})
              </Text>
              <Text style={[styles.actionSub, { color: theme.textSecondary }]}>
                Standalone offline APK with Fingerprint Lock · {ANDROID_APK_SIZE}
              </Text>
            </View>
            <MaterialCommunityIcons name="download-outline" size={18} color={theme.primaryBright} />
          </Pressable>
        )}

        <Pressable
          onPress={() => void handleCheckUpdate()}
          disabled={checkingUpdate}
          style={[
            styles.actionRow,
            {
              borderColor: pendingRelease ? theme.borderGold : theme.border,
              backgroundColor: pendingRelease ? theme.primarySoft : theme.background,
            },
          ]}
        >
          <MaterialCommunityIcons
            name="update"
            size={20}
            color={pendingRelease ? theme.primaryBright : theme.textSecondary}
          />
          <View style={styles.actionBody}>
            <Text style={[styles.actionTitle, { color: theme.textPrimary }]}>
              {pendingRelease ? `Update Ready (v${pendingRelease.version})` : 'Check for App Updates'}
            </Text>
            <Text
              style={[
                styles.actionSub,
                { color: pendingRelease ? theme.primaryBright : theme.textMuted },
              ]}
            >
              {updateStatusText}
            </Text>
          </View>
          <MaterialCommunityIcons
            name={pendingRelease ? 'arrow-top-right' : 'refresh'}
            size={18}
            color={pendingRelease ? theme.primaryBright : theme.textMuted}
          />
        </Pressable>

        <Pressable
          onPress={handleExportCsv}
          style={[styles.actionRow, { borderColor: theme.border, backgroundColor: theme.background }]}
        >
          <MaterialCommunityIcons name="download-outline" size={20} color={theme.primaryBright} />
          <View style={styles.actionBody}>
            <Text style={[styles.actionTitle, { color: theme.textPrimary }]}>
              Export Transactions as CSV
            </Text>
            <Text style={[styles.actionSub, { color: theme.textMuted }]}>
              {data.transactions.length} entries stored locally on device
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={18} color={theme.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => setImportModalOpen(true)}
          style={[styles.actionRow, { borderColor: theme.border, backgroundColor: theme.background }]}
        >
          <MaterialCommunityIcons name="upload-outline" size={20} color={theme.income} />
          <View style={styles.actionBody}>
            <Text style={[styles.actionTitle, { color: theme.textPrimary }]}>
              Import CSV Backup
            </Text>
            <Text style={[styles.actionSub, { color: theme.textMuted }]}>
              Paste exported CSV rows to restore entries
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={18} color={theme.textMuted} />
        </Pressable>

        <Pressable
          onPress={() =>
            confirmAction(
              'Clear All Data',
              'This permanently removes all transactions, budgets, and EMIs from this device.',
              clearAllData,
              'Clear All'
            )
          }
          style={[styles.actionRow, { borderColor: theme.expenseSoft, backgroundColor: theme.expenseSoft }]}
        >
          <MaterialCommunityIcons name="trash-can-outline" size={20} color={theme.expense} />
          <View style={styles.actionBody}>
            <Text style={[styles.actionTitle, { color: theme.expense }]}>
              Clear All Local Data
            </Text>
            <Text style={[styles.actionSub, { color: theme.expense }]}>
              Reset vault to an empty ledger
            </Text>
          </View>
        </Pressable>
      </View>

      {/* New Custom Category Modal */}
      <Modal
        visible={catModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setCatModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.borderGold }]}>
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
                      backgroundColor: catType === t ? theme.primarySoft : theme.background,
                      borderColor: catType === t ? theme.borderGold : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.themeLabel,
                      { color: catType === t ? theme.primaryBright : theme.textSecondary },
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
                  backgroundColor: theme.background,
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
                      backgroundColor: catIcon === icon ? `${catColor}25` : theme.background,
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
              <Text style={[styles.primaryBtnText, { color: theme.primaryTextOnGold }]}>
                Create Category
              </Text>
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
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.borderGold }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                Import CSV
              </Text>
              <Pressable onPress={() => setImportModalOpen(false)}>
                <MaterialCommunityIcons name="close" size={22} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Text style={[styles.mutedDesc, { color: theme.textMuted }]}>
              Paste CSV contents exported from Xtrack:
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
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
            />
            <Pressable
              onPress={handleImportCsv}
              style={[styles.primaryBtn, { backgroundColor: theme.income }]}
            >
              <Text style={[styles.primaryBtnText, { color: theme.primaryTextOnGold }]}>
                Import Entries
              </Text>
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
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.borderGold }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                Disable Vault Lock
              </Text>
              <Pressable onPress={() => setDisableModalOpen(false)}>
                <MaterialCommunityIcons name="close" size={22} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Text style={[styles.mutedDesc, { color: theme.textMuted }]}>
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
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
            />
            <Pressable
              onPress={() => void handleDisableLock()}
              style={[styles.primaryBtn, { backgroundColor: theme.expense }]}
            >
              <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }]}>
                Verify & Disable
              </Text>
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
    paddingBottom: 116,
    gap: 16,
  },
  card: {
    borderRadius: 22,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  aiKeyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  helperText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  aiKeyInput: {
    flex: 1,
  },
  eyeBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  secBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  secBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  lockActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  halfBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  themeLabel: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  budgetRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  saveSmallBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
  },
  saveSmallText: {
    fontWeight: '700',
    fontSize: 14,
  },
  smallAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  smallActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  mutedDesc: {
    fontSize: 13,
  },
  customCatList: {
    gap: 8,
  },
  customCatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  customCatLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  customCatName: {
    fontSize: 14,
    fontWeight: '600',
  },
  customCatType: {
    fontSize: 12,
    textTransform: 'capitalize',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  actionBody: {
    flex: 1,
    gap: 2,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  actionSub: {
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  iconOption: {
    width: 40,
    height: 40,
    borderRadius: 10,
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
  primaryBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  csvBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 12,
    minHeight: 120,
    textAlignVertical: 'top',
  },
});
