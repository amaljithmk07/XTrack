export type TransactionType = 'expense' | 'income';

export type RecurrenceFrequency = 'none' | 'weekly' | 'monthly';

export type PaymentMethod = 'card' | 'cash' | 'bank' | 'upi' | 'other';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY' | 'CAD' | 'AUD';

export type ThemeMode = 'system' | 'light' | 'dark';

export type PasscodeMode = 'pin' | 'password';

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: TransactionType;
  isCustom?: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  categoryId: string;
  title: string;
  note?: string;
  /** ISO date string in YYYY-MM-DD format */
  dateISO: string;
  paymentMethod: PaymentMethod;
  recurrence: RecurrenceFrequency;
  /** Set on auto-generated instances from a recurring parent transaction */
  recurringParentId?: string;
  createdAt: string;
}

export interface Budget {
  categoryId: string;
  monthlyLimit: number;
}

export type LatePenaltyType = 'flat' | 'percent';

export interface EmiLoan {
  id: string;
  name: string;
  lender?: string;
  principal: number;
  /** Annual interest rate in percentage, e.g. 9.5 for 9.5% p.a. */
  annualInterestRate: number;
  tenureMonths: number;
  paidInstallments: number;
  startDateISO: string;
  dueDayOfMonth: number;
  /** Explicit next payment due date in YYYY-MM-DD format */
  nextDueDateISO?: string;
  /** Penalty configuration applied when payment passes dueDateISO + graceDays */
  latePenaltyType?: LatePenaltyType;
  latePenaltyValue?: number;
  graceDays?: number;
  createdAt: string;
}

export interface AppSettings {
  currency: CurrencyCode;
  themeMode: ThemeMode;
  overallMonthlyBudget: number;
  initialized: boolean;
  lockEnabled: boolean;
  biometricsEnabled: boolean;
  lockOnBackground: boolean;
  passcodeMode: PasscodeMode;
}

export interface AppData {
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  emis: EmiLoan[];
  settings: AppSettings;
}

export interface MonthlySummary {
  monthKey: string;
  income: number;
  expense: number;
  net: number;
  transactionCount: number;
  dailyAverageExpense: number;
  savingsRate: number;
}

export interface CategorySlice {
  category: Category;
  total: number;
  percentage: number;
  count: number;
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
}

export interface BudgetProgress {
  category: Category;
  limit: number;
  spent: number;
  remaining: number;
  ratio: number;
  status: 'ok' | 'warning' | 'over';
}
