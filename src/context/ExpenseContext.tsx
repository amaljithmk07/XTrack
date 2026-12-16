import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, AppStateStatus, useColorScheme } from 'react-native';
import { createInitialAppData, loadAppData, saveAppData } from '../storage/storage';
import { DARK_THEME, LIGHT_THEME, ThemeColors } from '../theme/colors';
import {
  AppData,
  AppSettings,
  Category,
  EmiLoan,
  PasscodeMode,
  Transaction,
  TransactionType,
} from '../types/expense';
import { parseCsvToTransactions } from '../utils/csv';
import { advanceEmiDueDate, calculateEmiSummary } from '../utils/emi';
import { getCurrentMonthKey, toDateISO } from '../utils/format';
import {
  authenticateWithBiometrics,
  BiometricAuthResult,
  clearVaultPasscode,
  hasVaultPasscode,
  saveVaultPasscode,
  verifyVaultPasscode,
} from '../utils/security';

export type TransactionInput = Omit<Transaction, 'id' | 'createdAt' | 'recurringParentId'>;
export type EmiInput = Omit<EmiLoan, 'id' | 'createdAt'>;

interface ExpenseContextValue {
  data: AppData;
  isLoading: boolean;
  isLocked: boolean;
  isAppBackgrounded: boolean;
  theme: ThemeColors;
  selectedMonth: string;
  setSelectedMonth: (monthKey: string) => void;
  addTransaction: (input: TransactionInput) => void;
  updateTransaction: (id: string, input: TransactionInput) => void;
  deleteTransaction: (id: string) => void;
  addEmi: (input: EmiInput) => void;
  updateEmi: (id: string, input: EmiInput) => void;
  deleteEmi: (id: string) => void;
  payNextEmiInstallment: (id: string, alsoLogExpense?: boolean) => void;
  setCategoryBudget: (categoryId: string, monthlyLimit: number) => void;
  removeCategoryBudget: (categoryId: string) => void;
  addCustomCategory: (name: string, icon: string, color: string, type: TransactionType) => void;
  deleteCustomCategory: (categoryId: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  setupVaultPasscode: (passcode: string, mode: PasscodeMode, enableBiometrics: boolean) => Promise<void>;
  disableVaultLock: (currentPasscode: string) => Promise<boolean>;
  unlockWithPasscode: (passcode: string) => Promise<boolean>;
  unlockWithBiometrics: () => Promise<BiometricAuthResult>;
  lockVaultNow: () => void;
  importCsvData: (csvText: string) => number;
  clearAllData: () => void;
}

const ExpenseContext = createContext<ExpenseContextValue | null>(null);

export const ExpenseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [data, setData] = useState<AppData>(() => createInitialAppData());
  const [isLoading, setIsLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [isAppBackgrounded, setIsAppBackgrounded] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentMonthKey());
  const isAuthenticatingBioRef = useRef(false);

  useEffect(() => {
    let active = true;
    loadAppData().then(async (loaded) => {
      let shouldLock = false;
      if (loaded.settings.lockEnabled) {
        shouldLock = await hasVaultPasscode();
      }
      if (active) {
        setData(loaded);
        setIsLocked(shouldLock);
        setIsLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'background') {
        setIsAppBackgrounded(true);
        // Do not re-lock while the OS biometric prompt itself temporarily pauses the activity
        if (
          data.settings.lockEnabled &&
          data.settings.lockOnBackground &&
          !isAuthenticatingBioRef.current
        ) {
          setIsLocked(true);
        }
      } else if (nextState === 'inactive') {
        if (data.settings.lockEnabled && !isAuthenticatingBioRef.current) {
          setIsAppBackgrounded(true);
        }
      } else if (nextState === 'active') {
        setIsAppBackgrounded(false);
      }
    };

    const sub = AppState.addEventListener('change', handleStateChange);
    return () => sub.remove();
  }, [data.settings.lockEnabled, data.settings.lockOnBackground]);

  const updateAndPersist = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => {
      const next = updater(prev);
      void saveAppData(next);
      return next;
    });
  }, []);

  const addTransaction = useCallback(
    (input: TransactionInput) => {
      const newTx: Transaction = {
        ...input,
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
      };
      updateAndPersist((prev) => ({
        ...prev,
        transactions: [newTx, ...prev.transactions],
      }));
    },
    [updateAndPersist]
  );

  const updateTransaction = useCallback(
    (id: string, input: TransactionInput) => {
      updateAndPersist((prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) =>
          tx.id === id ? { ...tx, ...input } : tx
        ),
      }));
    },
    [updateAndPersist]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      updateAndPersist((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((tx) => tx.id !== id),
      }));
    },
    [updateAndPersist]
  );

  const addEmi = useCallback(
    (input: EmiInput) => {
      const newEmi: EmiLoan = {
        ...input,
        id: `emi_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
      };
      updateAndPersist((prev) => ({
        ...prev,
        emis: [newEmi, ...prev.emis],
      }));
    },
    [updateAndPersist]
  );

  const updateEmi = useCallback(
    (id: string, input: EmiInput) => {
      updateAndPersist((prev) => ({
        ...prev,
        emis: prev.emis.map((e) => (e.id === id ? { ...e, ...input } : e)),
      }));
    },
    [updateAndPersist]
  );

  const deleteEmi = useCallback(
    (id: string) => {
      updateAndPersist((prev) => ({
        ...prev,
        emis: prev.emis.filter((e) => e.id !== id),
      }));
    },
    [updateAndPersist]
  );

  const payNextEmiInstallment = useCallback(
    (id: string, alsoLogExpense = true) => {
      updateAndPersist((prev) => {
        const target = prev.emis.find((e) => e.id === id);
        if (!target || target.paidInstallments >= target.tenureMonths) return prev;

        const summary = calculateEmiSummary(target);
        const nextPaid = target.paidInstallments + 1;
        const nextDueAfterPay =
          nextPaid < target.tenureMonths && summary.nextDueDateISO
            ? advanceEmiDueDate(summary.nextDueDateISO, target.dueDayOfMonth)
            : undefined;
        const updatedEmis = prev.emis.map((e) =>
          e.id === id
            ? { ...e, paidInstallments: nextPaid, nextDueDateISO: nextDueAfterPay }
            : e
        );

        let updatedTransactions = prev.transactions;
        const paidTotal = summary.totalDueWithPenalty;
        if (alsoLogExpense && paidTotal > 0) {
          const baseNote = target.lender
            ? `${target.lender} · ${target.annualInterestRate}% p.a.`
            : `${target.annualInterestRate}% p.a.`;
          const emiTx: Transaction = {
            id: `tx_emi_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: 'expense',
            amount: paidTotal,
            categoryId: 'exp-emi',
            title: `${target.name} EMI (${nextPaid}/${target.tenureMonths})`,
            note:
              summary.estimatedLatePenalty > 0
                ? `${baseNote} · Incl. ${summary.estimatedLatePenalty} late penalty`
                : baseNote,
            dateISO: toDateISO(new Date()),
            paymentMethod: 'bank',
            recurrence: 'none',
            createdAt: new Date().toISOString(),
          };
          updatedTransactions = [emiTx, ...prev.transactions];
        }

        return {
          ...prev,
          emis: updatedEmis,
          transactions: updatedTransactions,
        };
      });
    },
    [updateAndPersist]
  );

  const setCategoryBudget = useCallback(
    (categoryId: string, monthlyLimit: number) => {
      updateAndPersist((prev) => {
        const filtered = prev.budgets.filter((b) => b.categoryId !== categoryId);
        if (monthlyLimit <= 0) {
          return { ...prev, budgets: filtered };
        }
        return {
          ...prev,
          budgets: [...filtered, { categoryId, monthlyLimit }],
        };
      });
    },
    [updateAndPersist]
  );

  const removeCategoryBudget = useCallback(
    (categoryId: string) => {
      updateAndPersist((prev) => ({
        ...prev,
        budgets: prev.budgets.filter((b) => b.categoryId !== categoryId),
      }));
    },
    [updateAndPersist]
  );

  const addCustomCategory = useCallback(
    (name: string, icon: string, color: string, type: TransactionType) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const newCat: Category = {
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        icon,
        color,
        type,
        isCustom: true,
      };
      updateAndPersist((prev) => ({
        ...prev,
        categories: [...prev.categories, newCat],
      }));
    },
    [updateAndPersist]
  );

  const deleteCustomCategory = useCallback(
    (categoryId: string) => {
      updateAndPersist((prev) => {
        const target = prev.categories.find((c) => c.id === categoryId);
        if (!target?.isCustom) return prev;
        const fallbackId = target.type === 'income' ? 'inc-other' : 'exp-other';
        return {
          ...prev,
          categories: prev.categories.filter((c) => c.id !== categoryId),
          budgets: prev.budgets.filter((b) => b.categoryId !== categoryId),
          transactions: prev.transactions.map((tx) =>
            tx.categoryId === categoryId ? { ...tx, categoryId: fallbackId } : tx
          ),
        };
      });
    },
    [updateAndPersist]
  );

  const updateSettings = useCallback(
    (partial: Partial<AppSettings>) => {
      updateAndPersist((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...partial },
      }));
    },
    [updateAndPersist]
  );

  const importCsvData = useCallback(
    (csvText: string): number => {
      let importedCount = 0;
      updateAndPersist((prev) => {
        const parsed = parseCsvToTransactions(csvText, prev.categories);
        importedCount = parsed.length;
        if (parsed.length === 0) return prev;
        return {
          ...prev,
          transactions: [...parsed, ...prev.transactions],
        };
      });
      return importedCount;
    },
    [updateAndPersist]
  );

  const clearAllData = useCallback(() => {
    updateAndPersist((prev) => ({
      ...createInitialAppData(),
      settings: {
        ...prev.settings,
        overallMonthlyBudget: 0,
      },
    }));
  }, [updateAndPersist]);

  const setupVaultPasscode = useCallback(
    async (passcode: string, mode: PasscodeMode, enableBiometrics: boolean) => {
      await saveVaultPasscode(passcode);
      updateAndPersist((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          lockEnabled: true,
          passcodeMode: mode,
          biometricsEnabled: enableBiometrics,
        },
      }));
      setIsLocked(false);
    },
    [updateAndPersist]
  );

  const disableVaultLock = useCallback(
    async (currentPasscode: string): Promise<boolean> => {
      const ok = await verifyVaultPasscode(currentPasscode);
      if (!ok) return false;
      await clearVaultPasscode();
      updateAndPersist((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          lockEnabled: false,
          biometricsEnabled: false,
        },
      }));
      setIsLocked(false);
      return true;
    },
    [updateAndPersist]
  );

  const unlockWithPasscode = useCallback(async (passcode: string): Promise<boolean> => {
    const ok = await verifyVaultPasscode(passcode);
    if (ok) {
      setIsLocked(false);
    }
    return ok;
  }, []);

  const unlockWithBiometrics = useCallback(async (): Promise<BiometricAuthResult> => {
    isAuthenticatingBioRef.current = true;
    try {
      const res = await authenticateWithBiometrics();
      if (res.success) {
        setIsLocked(false);
      }
      return res;
    } finally {
      isAuthenticatingBioRef.current = false;
    }
  }, []);

  const lockVaultNow = useCallback(() => {
    if (data.settings.lockEnabled) {
      setIsLocked(true);
    }
  }, [data.settings.lockEnabled]);

  const theme = useMemo<ThemeColors>(() => {
    if (data.settings.themeMode === 'dark') return DARK_THEME;
    if (data.settings.themeMode === 'light') return LIGHT_THEME;
    return systemScheme === 'dark' ? DARK_THEME : LIGHT_THEME;
  }, [data.settings.themeMode, systemScheme]);

  const value = useMemo<ExpenseContextValue>(
    () => ({
      data,
      isLoading,
      isLocked,
      isAppBackgrounded,
      theme,
      selectedMonth,
      setSelectedMonth,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addEmi,
      updateEmi,
      deleteEmi,
      payNextEmiInstallment,
      setCategoryBudget,
      removeCategoryBudget,
      addCustomCategory,
      deleteCustomCategory,
      updateSettings,
      setupVaultPasscode,
      disableVaultLock,
      unlockWithPasscode,
      unlockWithBiometrics,
      lockVaultNow,
      importCsvData,
      clearAllData,
    }),
    [
      data,
      isLoading,
      isLocked,
      isAppBackgrounded,
      theme,
      selectedMonth,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addEmi,
      updateEmi,
      deleteEmi,
      payNextEmiInstallment,
      setCategoryBudget,
      removeCategoryBudget,
      addCustomCategory,
      deleteCustomCategory,
      updateSettings,
      setupVaultPasscode,
      disableVaultLock,
      unlockWithPasscode,
      unlockWithBiometrics,
      lockVaultNow,
      importCsvData,
      clearAllData,
    ]
  );

  return <ExpenseContext.Provider value={value}>{children}</ExpenseContext.Provider>;
};

export function useExpenses(): ExpenseContextValue {
  const ctx = useContext(ExpenseContext);
  if (!ctx) {
    throw new Error('useExpenses must be used inside ExpenseProvider');
  }
  return ctx;
}
