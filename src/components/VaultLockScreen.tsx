import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useExpenses } from '../context/ExpenseContext';
import { getBiometricCapability } from '../utils/security';

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

export const VaultLockScreen: React.FC = () => {
  const {
    data,
    theme,
    unlockWithPasscode,
    unlockWithBiometrics,
  } = useExpenses();
  const insets = useSafeAreaInsets();

  const [entry, setEntry] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [biometricLabel, setBiometricLabel] = useState('Fingerprint');
  const [canUseBiometrics, setCanUseBiometrics] = useState(false);

  const promptedRef = useRef(false);
  const isPinMode = data.settings.passcodeMode === 'pin';

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!data.settings.biometricsEnabled) {
        setCanUseBiometrics(false);
        return;
      }
      const cap = await getBiometricCapability();
      if (!active) return;
      setCanUseBiometrics(cap.available);
      setBiometricLabel(cap.label);

      if (cap.available && !promptedRef.current) {
        promptedRef.current = true;
        await unlockWithBiometrics();
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [data.settings.biometricsEnabled, unlockWithBiometrics]);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      setSecondsLeft(0);
      return;
    }
    const timer = setInterval(() => {
      const rem = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0) {
        clearInterval(timer);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [cooldownUntil]);

  const handleSubmit = async (candidate: string) => {
    if (Date.now() < cooldownUntil) return;
    if (!candidate) {
      setError('Enter your passcode to unlock.');
      return;
    }

    const ok = await unlockWithPasscode(candidate);
    if (ok) {
      setEntry('');
      setError(null);
      setFailedAttempts(0);
      return;
    }

    const nextAttempts = failedAttempts + 1;
    setFailedAttempts(nextAttempts);
    setEntry('');

    if (nextAttempts >= 5) {
      const waitMs = 30_000;
      setCooldownUntil(Date.now() + waitMs);
      setSecondsLeft(30);
      setError('Too many wrong attempts. Wait 30s or use biometrics.');
    } else {
      setError(`Incorrect ${isPinMode ? 'PIN' : 'password'}. ${5 - nextAttempts} tries left.`);
    }
  };

  const handleDigitPress = (digit: string) => {
    if (Date.now() < cooldownUntil) return;
    if (error) setError(null);
    const next = `${entry}${digit}`;
    setEntry(next);
    if (next.length >= 6) {
      // Allow immediate 4-digit or 6-digit PINs via Unlock or auto-check if >=4;
      // keep explicit Unlock button when length >= 4 for variable PIN lengths (4-6 digits)
    }
  };

  const handleBiometricPress = async () => {
    setError(null);
    const res = await unlockWithBiometrics();
    if (!res.success && res.error && res.error !== 'user_cancel' && res.error !== 'system_cancel' && res.error !== 'app_cancel') {
      if (res.error === 'not_enrolled') {
        setError('No fingerprint enrolled in device settings. Use your passcode.');
      } else if (res.error === 'lockout') {
        setError('Too many fingerprint attempts. Use your passcode.');
      } else {
        setError(res.warning ?? 'Fingerprint unavailable. Use your passcode.');
      }
    }
  };

  const inCooldown = secondsLeft > 0;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.background,
          paddingTop: Math.max(insets.top, 24),
          paddingBottom: Math.max(insets.bottom, 24),
        },
      ]}
    >
      <View style={styles.topSection}>
        <View
          style={[
            styles.shieldOuter,
            { backgroundColor: theme.heroBg, borderColor: theme.borderGold },
          ]}
        >
          <Image
            source={require('../../assets/logo-mark.png')}
            style={styles.vaultLogo}
            resizeMode="contain"
          />
        </View>

        <Text style={[styles.brand, { color: theme.primaryBright }]}>XTRACK VAULT</Text>
        <Text style={[styles.heading, { color: theme.textPrimary }]}>
          Vault Locked
        </Text>
        <Text style={[styles.subheading, { color: theme.textSecondary }]}>
          {isPinMode
            ? 'Enter your PIN to access your ledger'
            : 'Enter your password to unlock Xtrack'}
        </Text>
      </View>

      {error && (
        <View style={[styles.errorPill, { backgroundColor: theme.expenseSoft }]}>
          <MaterialCommunityIcons name="alert-circle-outline" size={16} color={theme.expense} />
          <Text style={[styles.errorText, { color: theme.expense }]}>
            {inCooldown ? `Locked for ${secondsLeft}s` : error}
          </Text>
        </View>
      )}

      {isPinMode ? (
        <View style={styles.pinWrap}>
          {/* PIN dots */}
          <View style={styles.dotsRow}>
            {Array.from({ length: Math.max(4, entry.length) }).map((_, i) => {
              const filled = i < entry.length;
              return (
                <View
                  key={i}
                  style={[
                    styles.pinDot,
                    {
                      backgroundColor: filled ? theme.primaryBright : 'transparent',
                      borderColor: filled ? theme.primaryBright : theme.borderGold,
                    },
                  ]}
                />
              );
            })}
          </View>

          {/* Luxury Numeric Keypad */}
          <View style={styles.keypad}>
            {KEYPAD_ROWS.map((row, idx) => (
              <View key={idx} style={styles.keyRow}>
                {row.map((digit) => (
                  <Pressable
                    key={digit}
                    disabled={inCooldown}
                    onPress={() => handleDigitPress(digit)}
                    style={({ pressed }) => [
                      styles.keyBtn,
                      {
                        backgroundColor: pressed ? theme.primarySoft : theme.surface,
                        borderColor: pressed ? theme.borderGold : theme.border,
                        opacity: inCooldown ? 0.45 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.keyText, { color: theme.textPrimary }]}>
                      {digit}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ))}

            <View style={styles.keyRow}>
              <Pressable
                disabled={!canUseBiometrics}
                onPress={handleBiometricPress}
                style={({ pressed }) => [
                  styles.keyBtn,
                  {
                    backgroundColor: canUseBiometrics ? theme.primarySoft : 'transparent',
                    borderColor: canUseBiometrics ? theme.borderGold : 'transparent',
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                {canUseBiometrics && (
                  <MaterialCommunityIcons
                    name="fingerprint"
                    size={26}
                    color={theme.primaryBright}
                  />
                )}
              </Pressable>

              <Pressable
                disabled={inCooldown}
                onPress={() => handleDigitPress('0')}
                style={({ pressed }) => [
                  styles.keyBtn,
                  {
                    backgroundColor: pressed ? theme.primarySoft : theme.surface,
                    borderColor: pressed ? theme.borderGold : theme.border,
                    opacity: inCooldown ? 0.45 : 1,
                  },
                ]}
              >
                <Text style={[styles.keyText, { color: theme.textPrimary }]}>0</Text>
              </Pressable>

              <Pressable
                onPress={() => setEntry((prev) => prev.slice(0, -1))}
                style={({ pressed }) => [
                  styles.keyBtn,
                  {
                    backgroundColor: pressed ? theme.surfaceElevated : 'transparent',
                    borderColor: 'transparent',
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="backspace-outline"
                  size={24}
                  color={theme.textSecondary}
                />
              </Pressable>
            </View>
          </View>

          <Pressable
            disabled={inCooldown || entry.length < 4}
            onPress={() => void handleSubmit(entry)}
            style={[
              styles.unlockBtn,
              {
                backgroundColor:
                  entry.length >= 4 && !inCooldown ? theme.primary : theme.surfaceElevated,
                borderColor: theme.borderGold,
              },
            ]}
          >
            <MaterialCommunityIcons
              name="lock-open-outline"
              size={18}
              color={
                entry.length >= 4 && !inCooldown
                  ? theme.primaryTextOnGold
                  : theme.textMuted
              }
            />
            <Text
              style={[
                styles.unlockText,
                {
                  color:
                    entry.length >= 4 && !inCooldown
                      ? theme.primaryTextOnGold
                      : theme.textMuted,
                },
              ]}
            >
              Unlock Vault
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.passwordWrap}>
          <View
            style={[
              styles.pwInputBox,
              { backgroundColor: theme.surface, borderColor: theme.borderGold },
            ]}
          >
            <MaterialCommunityIcons name="key-variant" size={20} color={theme.primary} />
            <TextInput
              value={entry}
              onChangeText={(txt) => {
                setEntry(txt);
                if (error) setError(null);
              }}
              secureTextEntry={!showPassword}
              placeholder="Enter vault password"
              placeholderTextColor={theme.textMuted}
              autoCapitalize="none"
              editable={!inCooldown}
              onSubmitEditing={() => void handleSubmit(entry)}
              style={[styles.pwInput, { color: theme.textPrimary }]}
            />
            <Pressable onPress={() => setShowPassword((prev) => !prev)} hitSlop={8}>
              <MaterialCommunityIcons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={theme.textMuted}
              />
            </Pressable>
          </View>

          <Pressable
            disabled={inCooldown || entry.length < 4}
            onPress={() => void handleSubmit(entry)}
            style={[
              styles.unlockBtn,
              {
                backgroundColor:
                  entry.length >= 4 && !inCooldown ? theme.primary : theme.surfaceElevated,
              },
            ]}
          >
            <MaterialCommunityIcons
              name="lock-open-outline"
              size={18}
              color={
                entry.length >= 4 && !inCooldown
                  ? theme.primaryTextOnGold
                  : theme.textMuted
              }
            />
            <Text
              style={[
                styles.unlockText,
                {
                  color:
                    entry.length >= 4 && !inCooldown
                      ? theme.primaryTextOnGold
                      : theme.textMuted,
                },
              ]}
            >
              Unlock Vault
            </Text>
          </Pressable>

          {canUseBiometrics && (
            <Pressable
              onPress={handleBiometricPress}
              style={[
                styles.bioBtn,
                { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
              ]}
            >
              <MaterialCommunityIcons
                name="fingerprint"
                size={22}
                color={theme.primaryBright}
              />
              <Text style={[styles.bioText, { color: theme.primaryBright }]}>
                Unlock with {biometricLabel}
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {Platform.OS === 'web' && data.settings.biometricsEnabled && (
        <Text style={[styles.webNote, { color: theme.textMuted }]}>
          Fingerprint unlock is available on native mobile devices.
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 20,
  },
  topSection: {
    alignItems: 'center',
    gap: 8,
  },
  shieldOuter: {
    width: 84,
    height: 84,
    borderRadius: 26,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  vaultLogo: {
    width: '100%',
    height: '100%',
  },
  brand: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
  },
  heading: {
    fontSize: 24,
    fontWeight: '800',
  },
  subheading: {
    fontSize: 13,
    textAlign: 'center',
  },
  errorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  pinWrap: {
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    gap: 18,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 14,
    paddingVertical: 8,
  },
  pinDot: {
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  keypad: {
    width: '100%',
    gap: 12,
  },
  keyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 14,
  },
  keyBtn: {
    flex: 1,
    height: 64,
    borderRadius: 32,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    fontSize: 24,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  unlockBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  unlockText: {
    fontSize: 15,
    fontWeight: '800',
  },
  passwordWrap: {
    width: '100%',
    maxWidth: 360,
    gap: 14,
  },
  pwInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  pwInput: {
    flex: 1,
    fontSize: 15,
  },
  bioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  bioText: {
    fontSize: 14,
    fontWeight: '700',
  },
  webNote: {
    fontSize: 12,
    textAlign: 'center',
  },
});
