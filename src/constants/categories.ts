import { Category, CurrencyCode, PaymentMethod } from '../types/expense';

export const CURRENCIES: Record<
  CurrencyCode,
  { code: CurrencyCode; symbol: string; name: string; decimals: number }
> = {
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', decimals: 2 },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2 },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2 },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimals: 0 },
  CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', decimals: 2 },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimals: 2 },
};

export const PAYMENT_METHODS: { id: PaymentMethod; label: string; icon: string }[] = [
  { id: 'upi', label: 'UPI', icon: 'cellphone-nfc' },
  { id: 'card', label: 'Card', icon: 'credit-card-chip-outline' },
  { id: 'bank', label: 'Bank', icon: 'bank-outline' },
  { id: 'cash', label: 'Cash', icon: 'cash-multiple' },
  { id: 'other', label: 'Other', icon: 'apps' },
];

export const DEFAULT_CATEGORIES: Category[] = [
  // Expense categories — metallic, jewel & gold-harmonized palette
  { id: 'exp-food', name: 'Food & Dining', icon: 'silverware-fork-knife', color: '#E5A93C', type: 'expense' },
  { id: 'exp-groceries', name: 'Groceries', icon: 'cart-outline', color: '#84CC16', type: 'expense' },
  { id: 'exp-transport', name: 'Transport', icon: 'car-sports', color: '#38BDF8', type: 'expense' },
  { id: 'exp-housing', name: 'Housing', icon: 'home-city-outline', color: '#A78BFA', type: 'expense' },
  { id: 'exp-emi', name: 'EMIs & Loans', icon: 'calendar-clock', color: '#D4AF37', type: 'expense' },
  { id: 'exp-utilities', name: 'Bills & Utilities', icon: 'lightning-bolt', color: '#FBBF24', type: 'expense' },
  { id: 'exp-shopping', name: 'Shopping', icon: 'shopping-outline', color: '#F472B6', type: 'expense' },
  { id: 'exp-health', name: 'Health', icon: 'heart-pulse', color: '#FB7185', type: 'expense' },
  { id: 'exp-entertainment', name: 'Entertainment', icon: 'movie-open-outline', color: '#C084FC', type: 'expense' },
  { id: 'exp-subscriptions', name: 'Subscriptions', icon: 'sync', color: '#2DD4BF', type: 'expense' },
  { id: 'exp-travel', name: 'Travel', icon: 'airplane', color: '#60A5FA', type: 'expense' },
  { id: 'exp-education', name: 'Education', icon: 'school-outline', color: '#818CF8', type: 'expense' },
  { id: 'exp-other', name: 'Other', icon: 'apps', color: '#94A3B8', type: 'expense' },

  // Income categories
  { id: 'inc-salary', name: 'Salary', icon: 'briefcase-outline', color: '#34D399', type: 'income' },
  { id: 'inc-freelance', name: 'Freelance', icon: 'laptop', color: '#2DD4BF', type: 'income' },
  { id: 'inc-investments', name: 'Investments', icon: 'trending-up', color: '#D4AF37', type: 'income' },
  { id: 'inc-gifts', name: 'Gifts', icon: 'gift-outline', color: '#F472B6', type: 'income' },
  { id: 'inc-refund', name: 'Refunds', icon: 'cash-refund', color: '#A78BFA', type: 'income' },
  { id: 'inc-other', name: 'Other Income', icon: 'wallet-outline', color: '#94A3B8', type: 'income' },
];

export const CUSTOM_CATEGORY_ICONS = [
  'coffee-outline',
  'dumbbell',
  'paw-outline',
  'gamepad-variant-outline',
  'book-open-variant',
  'bike',
  'music-note-outline',
  'tshirt-crew-outline',
  'medical-bag',
  'hammer-wrench',
  'star-four-points-outline',
  'diamond-stone',
];

export const CUSTOM_CATEGORY_COLORS = [
  '#D4AF37',
  '#E5A93C',
  '#F59E0B',
  '#FB7185',
  '#F472B6',
  '#A78BFA',
  '#38BDF8',
  '#34D399',
  '#84CC16',
  '#94A3B8',
];
