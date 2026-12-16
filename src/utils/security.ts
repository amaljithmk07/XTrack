import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { createSaltedPasscodeRecord, verifySaltedPasscodeRecord } from './hash';

const PASSCODE_STORAGE_KEY = 'xtrack_vault_passcode_hash_v1';

export async function saveVaultPasscode(passcode: string): Promise<void> {
  const record = createSaltedPasscodeRecord(passcode);
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(PASSCODE_STORAGE_KEY, record);
    return;
  }
  await SecureStore.setItemAsync(PASSCODE_STORAGE_KEY, record);
}

export async function verifyVaultPasscode(passcode: string): Promise<boolean> {
  const record =
    Platform.OS === 'web'
      ? await AsyncStorage.getItem(PASSCODE_STORAGE_KEY)
      : await SecureStore.getItemAsync(PASSCODE_STORAGE_KEY);
  if (!record) return false;
  return verifySaltedPasscodeRecord(passcode, record);
}

export async function hasVaultPasscode(): Promise<boolean> {
  const record =
    Platform.OS === 'web'
      ? await AsyncStorage.getItem(PASSCODE_STORAGE_KEY)
      : await SecureStore.getItemAsync(PASSCODE_STORAGE_KEY);
  return Boolean(record);
}

export async function clearVaultPasscode(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(PASSCODE_STORAGE_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(PASSCODE_STORAGE_KEY);
}

export interface BiometricCapability {
  available: boolean;
  label: string;
}

export async function getBiometricCapability(): Promise<BiometricCapability> {
  if (Platform.OS === 'web') {
    return { available: false, label: 'Biometrics' };
  }
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    if (!hasHardware) return { available: false, label: 'Biometrics' };
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!enrolled) return { available: false, label: 'Biometrics (not enrolled)' };

    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    const hasFace = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
    const hasFingerprint = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
    const label = hasFingerprint && hasFace
      ? 'Fingerprint / Face'
      : hasFace
      ? 'Face Unlock'
      : 'Fingerprint';

    return { available: true, label };
  } catch {
    return { available: false, label: 'Biometrics' };
  }
}

export async function authenticateWithBiometrics(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock Xtrack Vault',
      cancelLabel: 'Use Password',
      disableDeviceFallback: false,
    });
    return result.success;
  } catch {
    return false;
  }
}
