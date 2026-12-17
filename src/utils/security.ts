import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { createSaltedPasscodeRecord, verifySaltedPasscodeRecord } from './hash';

const PASSCODE_STORAGE_KEY = 'xtrack_vault_passcode_hash_v1';
const GEMINI_API_KEY_STORAGE_KEY = 'xtrack_gemini_api_key_v1';

async function setSecureItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getSecureItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function deleteSecureItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveVaultPasscode(passcode: string): Promise<void> {
  const record = createSaltedPasscodeRecord(passcode);
  await setSecureItem(PASSCODE_STORAGE_KEY, record);
}

export async function verifyVaultPasscode(passcode: string): Promise<boolean> {
  const record = await getSecureItem(PASSCODE_STORAGE_KEY);
  if (!record) return false;
  return verifySaltedPasscodeRecord(passcode, record);
}

export async function hasVaultPasscode(): Promise<boolean> {
  const record = await getSecureItem(PASSCODE_STORAGE_KEY);
  return Boolean(record);
}

export async function clearVaultPasscode(): Promise<void> {
  await deleteSecureItem(PASSCODE_STORAGE_KEY);
}

export async function saveGeminiApiKey(apiKey: string): Promise<void> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    await clearGeminiApiKey();
    return;
  }
  await setSecureItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
}

export async function getGeminiApiKey(): Promise<string | null> {
  return getSecureItem(GEMINI_API_KEY_STORAGE_KEY);
}

export async function clearGeminiApiKey(): Promise<void> {
  await deleteSecureItem(GEMINI_API_KEY_STORAGE_KEY);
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

export interface BiometricAuthResult {
  success: boolean;
  error?: string;
  warning?: string;
}

export async function authenticateWithBiometrics(): Promise<BiometricAuthResult> {
  if (Platform.OS === 'web') {
    return { success: false, error: 'not_available', warning: 'Biometrics are only available in the native mobile app.' };
  }
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock Xtrack Vault',
      promptSubtitle: 'Verify with your fingerprint or biometrics',
      cancelLabel: 'Use Password',
      disableDeviceFallback: true,
      biometricsSecurityLevel: 'weak',
    });
    if (result.success) {
      return { success: true };
    }
    return {
      success: false,
      error: result.error,
      warning: result.warning,
    };
  } catch (e) {
    return {
      success: false,
      error: 'unknown',
      warning: e instanceof Error ? e.message : undefined,
    };
  }
}
