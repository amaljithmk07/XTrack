import { CURRENCIES } from '../constants/categories';
import { CurrencyCode } from '../types/expense';

export function formatCurrency(amount: number, currency: CurrencyCode, showSign = false): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES.INR;
  const abs = Math.abs(amount);
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const formatted = abs.toLocaleString(locale, {
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals,
  });

  if (amount < 0) {
    return `-${cfg.symbol}${formatted}`;
  }
  if (showSign && amount > 0) {
    return `+${cfg.symbol}${formatted}`;
  }
  return `${cfg.symbol}${formatted}`;
}

export function formatCompactCurrency(amount: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES.INR;
  const abs = Math.abs(amount);
  const prefix = amount < 0 ? '-' : '';
  if (currency === 'INR') {
    if (abs >= 10_000_000) {
      return `${prefix}${cfg.symbol}${(abs / 10_000_000).toFixed(1)}Cr`;
    }
    if (abs >= 100_000) {
      return `${prefix}${cfg.symbol}${(abs / 100_000).toFixed(1)}L`;
    }
    if (abs >= 1_000) {
      return `${prefix}${cfg.symbol}${(abs / 1_000).toFixed(1)}k`;
    }
    return `${prefix}${cfg.symbol}${Math.round(abs)}`;
  }
  if (abs >= 1_000_000) {
    return `${prefix}${cfg.symbol}${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${prefix}${cfg.symbol}${(abs / 1_000).toFixed(1)}k`;
  }
  return `${prefix}${cfg.symbol}${Math.round(abs)}`;
}

export function toDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateISO(dateISO: string): Date {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function isValidDateISO(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function addDaysISO(dateISO: string, days: number): string {
  const dt = parseDateISO(dateISO);
  dt.setDate(dt.getDate() + days);
  return toDateISO(dt);
}

export function addMonthsISO(dateISO: string, months: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const targetMonthIndex = (m - 1) + months;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);
  return toDateISO(new Date(targetYear, normalizedMonth, clampedDay));
}

export function getMonthKey(dateISO: string): string {
  return dateISO.slice(0, 7);
}

export function getCurrentMonthKey(now = new Date()): string {
  return getMonthKey(toDateISO(now));
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, (m - 1) + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatMonthLabel(monthKey: string, full = false): string {
  const [y, m] = monthKey.split('-').map(Number);
  const names = full ? FULL_MONTH_NAMES : MONTH_NAMES;
  return `${names[(m - 1) % 12]} ${y}`;
}

export function formatShortMonth(monthKey: string): string {
  const [, m] = monthKey.split('-').map(Number);
  return MONTH_NAMES[(m - 1) % 12];
}

export function formatDateHeading(dateISO: string, todayISO = toDateISO(new Date())): string {
  if (dateISO === todayISO) return 'Today';
  if (dateISO === addDaysISO(todayISO, -1)) return 'Yesterday';
  const dt = parseDateISO(dateISO);
  return `${MONTH_NAMES[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;
}

export function getDaysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}
