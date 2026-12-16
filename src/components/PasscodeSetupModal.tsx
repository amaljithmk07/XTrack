import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useExpenses } from '../context/ExpenseContext';
import { PasscodeMode } from '../types/expense';
import { getBiometricCapability, verifyVaultPasscode } from '../utils/security';
import { SheetHandle } from './SheetHandle';

interface PasscodeSetupModalProps {
  visible: boolean;
  onClose: () => void;
}

export const PasscodeSetupModal: React.FC<PasscodeSetupModalProps> = ({
  visible,
  onClose,
}) => {
  const { data, theme, setupVaultPasscode } = useExpenses();
  const isUpdating = data.settings.lockEnabled;

  const [currentEntry, setCurrentEntry] = useState('');
  const [mode, setMode] = useState<PasscodeMode>('pin');
  const [newCode, setNewCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [enableBiometrics, setEnableBiometrics] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioLabel, setBioLabel] = useState('Fingerprint');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setCurrentEntry('');
    setNewCode('');
    setConfirmCode('');
    setMode(data.settings.passcodeMode);
    setEnableBiometrics(data.settings.biometricsEnabled);
    setError(null);

    getBiometricCapability().then((cap) => {
      setBioAvailable(cap.available);
      setBioLabel(cap.label);
      if (!data.settings.lockEnabled && cap.available) {
        setEnableBiometrics(true);
      }
    });
  }, [visible, data.settings.lockEnabled, data.settings.passcodeMode, data.settings.biometricsEnabled]);

  const handleSave = async () => {
    if (isUpdating) {
      const ok = await verifyVaultPasscode(currentEntry);
      if (!ok) {
        setError('Current passcode is incorrect.');
        return;
      }
    }

    if (mode === 'pin') {
      if (!/^\d{4,8}$/.test(newCode)) {
        setError('PIN must be 4 to 8 digits.');
        return;
      }
    } else if (newCode.length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }

    if (newCode !== confirmCode) {
      setError('Passcodes do not match.');
      return;
    }

    await setupVaultPasscode(newCode, mode, enableBiometrics && bioAvailable);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.glassBorder }]}>
          <SheetHandle theme={theme} />
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
              {isUpdating ? 'Change Vault Lock' : 'Protect Xtrack Vault'}
            </Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <MaterialCommunityIcons name="close" size={22} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
          >
            {error && (
              <View style={[styles.errorBanner, { backgroundColor: theme.expenseSoft }]}>
                <MaterialCommunityIcons name="alert-circle-outline" size={16} color={theme.expense} />
                <Text style={[styles.errorText, { color: theme.expense }]}>{error}</Text>
              </View>
            )}

            {isUpdating && (
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Current Passcode
                </Text>
                <TextInput
                  value={currentEntry}
                  onChangeText={setCurrentEntry}
                  secureTextEntry
                  placeholder="Enter current PIN or password"
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary },
                  ]}
                />
              </View>
            )}

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Lock Type</Text>
              <View style={styles.modeRow}>
                {(['pin', 'password'] as PasscodeMode[]).map((m) => {
                  const active = mode === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => {
                        setMode(m);
                        setNewCode('');
                        setConfirmCode('');
                        setError(null);
                      }}
                      style={[
                        styles.modeBtn,
                        {
                          backgroundColor: active ? theme.primarySoft : theme.background,
                          borderColor: active ? theme.borderGold : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeText,
                          { color: active ? theme.primaryBright : theme.textSecondary },
                        ]}
                      >
                        {m === 'pin' ? 'Numeric PIN' : 'Password'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                {mode === 'pin' ? 'New PIN (4-8 digits)' : 'New Password (min 4 chars)'}
              </Text>
              <TextInput
                value={newCode}
                onChangeText={(txt) => {
                  setNewCode(txt);
                  if (error) setError(null);
                }}
                secureTextEntry
                keyboardType={mode === 'pin' ? 'number-pad' : 'default'}
                autoCapitalize="none"
                placeholder={mode === 'pin' ? 'e.g., 2580' : 'Enter strong password'}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                Confirm {mode === 'pin' ? 'PIN' : 'Password'}
              </Text>
              <TextInput
                value={confirmCode}
                onChangeText={(txt) => {
                  setConfirmCode(txt);
                  if (error) setError(null);
                }}
                secureTextEntry
                keyboardType={mode === 'pin' ? 'number-pad' : 'default'}
                autoCapitalize="none"
                placeholder="Re-enter to confirm"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary },
                ]}
              />
            </View>

            <Pressable
              disabled={!bioAvailable}
              onPress={() => setEnableBiometrics((prev) => !prev)}
              style={[
                styles.bioRow,
                {
                  backgroundColor: theme.background,
                  borderColor: enableBiometrics && bioAvailable ? theme.borderGold : theme.border,
                  opacity: bioAvailable ? 1 : 0.55,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="fingerprint"
                size={22}
                color={enableBiometrics && bioAvailable ? theme.primaryBright : theme.textMuted}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.bioTitle, { color: theme.textPrimary }]}>
                  Enable {bioLabel}
                </Text>
                <Text style={[styles.bioSub, { color: theme.textMuted }]}>
                  {bioAvailable
                    ? 'Unlock quickly with biometrics as well as your passcode'
                    : 'No enrolled fingerprint/biometrics detected on this device'}
                </Text>
              </View>
              <MaterialCommunityIcons
                name={enableBiometrics && bioAvailable ? 'check-circle' : 'circle-outline'}
                size={22}
                color={enableBiometrics && bioAvailable ? theme.primaryBright : theme.textMuted}
              />
            </Pressable>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <Pressable
              onPress={() => void handleSave()}
              style={[styles.saveBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={[styles.saveText, { color: theme.primaryTextOnGold }]}>
                {isUpdating ? 'Update Vault Lock' : 'Enable Vault Lock'}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderCurve: 'continuous',
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  body: {
    padding: 20,
    gap: 14,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  modeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 15,
  },
  bioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  bioTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  bioSub: {
    fontSize: 12,
    marginTop: 2,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  saveBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
