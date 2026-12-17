import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_CATEGORIES } from '../constants/categories';
import { AppData } from '../types/expense';
import { materializeRecurringTransactions } from '../utils/finance';

const STORAGE_KEY = '@xtrack/app_data_v3';

export function createInitialAppData(): AppData {
  return {
    transactions: [],
    categories: DEFAULT_CATEGORIES,
    budgets: [],
    emis: [],
    settings: {
      currency: 'INR',
      themeMode: 'light',
      overallMonthlyBudget: 0,
      initialized: true,
      lockEnabled: false,
      biometricsEnabled: false,
      lockOnBackground: true,
      passcodeMode: 'pin',
    },
  };
}

export async function loadAppData(): Promise<AppData> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialAppData();
      await saveAppData(initial);
      return initial;
    }

    const parsed = JSON.parse(raw) as Partial<AppData>;
    const categories =
      Array.isArray(parsed.categories) && parsed.categories.length > 0
        ? parsed.categories
        : DEFAULT_CATEGORIES;

    const mergedCategories = [...categories];
    for (const defCat of DEFAULT_CATEGORIES) {
      if (!mergedCategories.some((c) => c.id === defCat.id)) {
        mergedCategories.push(defCat);
      }
    }

    const baseTransactions = Array.isArray(parsed.transactions) ? parsed.transactions : [];
    const { transactions, addedCount } = materializeRecurringTransactions(baseTransactions);

    const data: AppData = {
      transactions,
      categories: mergedCategories,
      budgets: Array.isArray(parsed.budgets) ? parsed.budgets : [],
      emis: Array.isArray(parsed.emis) ? parsed.emis : [],
      settings: {
        currency: parsed.settings?.currency ?? 'INR',
        themeMode: parsed.settings?.themeMode ?? 'dark',
        overallMonthlyBudget:
          typeof parsed.settings?.overallMonthlyBudget === 'number'
            ? parsed.settings.overallMonthlyBudget
            : 0,
        initialized: true,
        lockEnabled: Boolean(parsed.settings?.lockEnabled),
        biometricsEnabled: Boolean(parsed.settings?.biometricsEnabled),
        lockOnBackground: parsed.settings?.lockOnBackground ?? true,
        passcodeMode: parsed.settings?.passcodeMode ?? 'pin',
      },
    };

    if (addedCount > 0) {
      await saveAppData(data);
    }

    return data;
  } catch {
    return createInitialAppData();
  }
}

export async function saveAppData(data: AppData): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or serialization edge errors cleanly
  }
}
