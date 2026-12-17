import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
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
import { FadeSlideView, ScalePressable } from './Motion';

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
  const primaryTone = theme.isDark ? theme.primaryBright : theme.primary;

  const [entry, setEntry] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [biometricLabel, setBiometricLabel] = useState('Fingerprint');
  const [canUseBiometrics, setCanUseBiometrics] = useState(false);

  const promptedRef = useRef(false);
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const isPinMode = data.settings.passcodeMode === 'pin';

  const triggerShake = () => {
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -9, duration: 55, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(shakeAnim, { toValue: 9, duration: 55, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(shakeAnim, { toValue: -6, duration: 55, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 55, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: Platform.OS !== 'web' }),
    ]).start();
  };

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
    triggerShake();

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
    setEntry((prev) => `${prev}${digit}`);
  };

  const handleBiometricPress = async () => {
    setError(null);
    const res = await unlockWithBiometrics();
    if (
      !res.success &&
      res.error &&
      res.error !== 'user_cancel' &&
      res.error !== 'system_cancel' &&
      res.error !== 'app_cancel'
    ) {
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
          paddingTop: Math.max(insets.top, 20),
          paddingBottom: Math.max(insets.bottom, 20),
        },
      ]}
    >
      {/* Top Privacy Status Header */}
      <View style={styles.topHeader}>
        <View style={styles.brandRow}>
          <View style={[styles.logoBox, { backgroundColor: theme.primary }]}>
            <Text style={styles.logoLetter}>X</Text>
          </View>
          <Text style={[styles.brandName, { color: theme.textPrimary }]}>
            XTrack Vault
          </Text>
        </View>
        <View style={[styles.privacyChip, { backgroundColor: theme.incomeSoft }]}>
          <MaterialCommunityIcons name="shield-lock" size={13} color={theme.incomeBadgeText} />
          <Text style={[styles.privacyChipText, { color: theme.incomeBadgeText }]}>
            Offline encrypted
          </Text>
        </View>
      </View>

      {/* Center Lock Entry */}
      <FadeSlideView style={styles.centerBlock}>
        <View
          style={[
            styles.shieldOuter,
            { backgroundColor: theme.surfaceVariant, borderColor: theme.border },
          ]}
        >
          <MaterialCommunityIcons name="lock-outline" size={26} color={primaryTone} />
        </View>

        <View style={styles.titleStack}>
          <Text style={[styles.heading, { color: theme.textPrimary }]}>
            Unlock your ledger
          </Text>
          <Text style={[styles.subheading, { color: theme.textSecondary }]}>
            {isPinMode
              ? 'Enter your vault PIN or use biometrics'
              : 'Enter your vault password to continue'}
          </Text>
        </View>

        {error && (
          <View style={[styles.errorPill, { backgroundColor: theme.expenseSoft }]}>
            <MaterialCommunityIcons name="alert-circle-outline" size={15} color={theme.expense} />
            <Text style={[styles.errorText, { color: theme.expense }]}>
              {inCooldown ? `Locked for ${secondsLeft}s` : error}
            </Text>
          </View>
        )}

        {isPinMode ? (
          <Animated.View style={[styles.pinWrap, { transform: [{ translateX: shakeAnim }] }]}>
            {/* PIN Dots */}
            <View style={styles.dotsRow}>
              {Array.from({ length: Math.max(4, entry.length) }).map((_, i) => {
                const filled = i < entry.length;
                return (
                  <View
                    key={i}
                    style={[
                      styles.pinDot,
                      {
                        backgroundColor: filled ? theme.primary : theme.surface,
                        borderColor: filled ? theme.primary : theme.border,
                        transform: [{ scale: filled ? 1.12 : 1 }],
                      },
                    ]}
                  />
                );
              })}
            </View>

            {/* 3x4 Numeric Keypad */}
            <View style={styles.keypad}>
              {KEYPAD_ROWS.map((row, idx) => (
                <View key={idx} style={styles.keyRow}>
                  {row.map((digit) => (
                    <ScalePressable
                      key={digit}
                      scaleTo={0.91}
                      containerStyle={{ flex: 1 }}
                      disabled={inCooldown}
                      onPress={() => handleDigitPress(digit)}
                      style={[
                        styles.keyBtn,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.border,
                          opacity: inCooldown ? 0.45 : 1,
                        },
                      ]}
                    >
                      <Text style={[styles.keyText, { color: theme.textPrimary }]}>
                        {digit}
                      </Text>
                    </ScalePressable>
                  ))}
                </View>
              ))}

              <View style={styles.keyRow}>
                <ScalePressable
                  scaleTo={0.91}
                  containerStyle={{ flex: 1 }}
                  disabled={!canUseBiometrics}
                  onPress={handleBiometricPress}
                  accessibilityLabel={`Unlock with ${biometricLabel}`}
                  style={[
                    styles.keyBtn,
                    {
                      backgroundColor: canUseBiometrics ? theme.surfaceVariant : 'transparent',
                      borderColor: canUseBiometrics ? theme.border : 'transparent',
                    },
                  ]}
                >
                  {canUseBiometrics && (
                    <MaterialCommunityIcons
                      name="fingerprint"
                      size={25}
                      color={primaryTone}
                    />
                  )}
                </ScalePressable>

                <ScalePressable
                  scaleTo={0.91}
                  containerStyle={{ flex: 1 }}
                  disabled={inCooldown}
                  onPress={() => handleDigitPress('0')}
                  style={[
                    styles.keyBtn,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      opacity: inCooldown ? 0.45 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.keyText, { color: theme.textPrimary }]}>0</Text>
                </ScalePressable>

                <ScalePressable
                  scaleTo={0.91}
                  containerStyle={{ flex: 1 }}
                  accessibilityLabel="Delete digit"
                  onPress={() => setEntry((prev) => prev.slice(0, -1))}
                  style={[
                    styles.keyBtn,
                    {
                      backgroundColor: theme.surfaceLow,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="backspace-outline"
                    size={22}
                    color={theme.textSecondary}
                  />
                </ScalePressable>
              </View>
            </View>

            <ScalePressable
              scaleTo={0.96}
              containerStyle={{ width: '100%' }}
              disabled={inCooldown || entry.length < 4}
              onPress={() => void handleSubmit(entry)}
              style={[
                styles.unlockBtn,
                {
                  backgroundColor:
                    entry.length >= 4 && !inCooldown ? theme.primary : theme.surfaceElevated,
                  borderColor:
                    entry.length >= 4 && !inCooldown ? theme.primary : theme.border,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="lock-open-outline"
                size={18}
                color={entry.length >= 4 && !inCooldown ? '#FFFFFF' : theme.textMuted}
              />
              <Text
                style={[
                  styles.unlockText,
                  { color: entry.length >= 4 && !inCooldown ? '#FFFFFF' : theme.textMuted },
                ]}
              >
                Unlock Vault
              </Text>
            </ScalePressable>
          </Animated.View>
        ) : (
          <Animated.View style={[styles.passwordWrap, { transform: [{ translateX: shakeAnim }] }]}>
            <View
              style={[
                styles.pwInputBox,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <MaterialCommunityIcons name="key-variant" size={19} color={primaryTone} />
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
                  borderColor:
                    entry.length >= 4 && !inCooldown ? theme.primary : theme.border,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="lock-open-outline"
                size={18}
                color={entry.length >= 4 && !inCooldown ? '#FFFFFF' : theme.textMuted}
              />
              <Text
                style={[
                  styles.unlockText,
                  { color: entry.length >= 4 && !inCooldown ? '#FFFFFF' : theme.textMuted },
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
                  { backgroundColor: theme.surfaceVariant, borderColor: theme.border },
                ]}
              >
                <MaterialCommunityIcons name="fingerprint" size={20} color={primaryTone} />
                <Text style={[styles.bioText, { color: primaryTone }]}>
                  Unlock with {biometricLabel}
                </Text>
              </Pressable>
            )}
          </Animated.View>
        )}
      </FadeSlideView>

      {/* Footer Note */}
      <View style={styles.footer}>
        <Text style={[styles.footerNote, { color: theme.textSecondary }]}>
          {data.settings.lockOnBackground
            ? 'Auto-locks when app moves to background'
            : 'Vault stays unlocked until closed'}
        </Text>
        {Platform.OS === 'web' && data.settings.biometricsEnabled && (
          <Text style={[styles.webNote, { color: theme.textMuted }]}>
            Fingerprint unlock is available on native mobile devices.
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 18,
    justifyContent: 'space-between',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoLetter: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  brandName: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  privacyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  privacyChipText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  centerBlock: {
    alignItems: 'center',
    gap: 18,
    width: '100%',
  },
  shieldOuter: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleStack: {
    alignItems: 'center',
    gap: 4,
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 13.5,
    textAlign: 'center',
  },
  errorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  pinWrap: {
    width: '100%',
    maxWidth: 286,
    alignItems: 'center',
    gap: 16,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 4,
  },
  pinDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },
  keypad: {
    width: '100%',
    gap: 10,
  },
  keyRow: {
    flexDirection: 'row',
    gap: 10,
  },
  keyBtn: {
    flex: 1,
    height: 58,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    fontSize: 22,
    fontWeight: '600',
  },
  unlockBtn: {
    width: '100%',
    height: 46,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  unlockText: {
    fontSize: 14,
    fontWeight: '700',
  },
  passwordWrap: {
    width: '100%',
    maxWidth: 320,
    gap: 12,
  },
  pwInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    gap: 10,
  },
  pwInput: {
    flex: 1,
    fontSize: 15,
  },
  bioBtn: {
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bioText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    gap: 4,
  },
  footerNote: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  webNote: {
    fontSize: 11.5,
    textAlign: 'center',
  },
});
