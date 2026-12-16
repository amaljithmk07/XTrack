import {
  Budget,
  BudgetProgress,
  Category,
  CategorySlice,
  MonthlySummary,
  MonthlyTrendPoint,
  Transaction,
  TransactionType,
} from '../types/expense';
import {
  addDaysISO,
  addMonthsISO,
  formatShortMonth,
  getCurrentMonthKey,
  getDaysInMonth,
  getMonthKey,
  shiftMonthKey,
  toDateISO,
} from './format';

export interface TransactionFilter {
  monthKey?: string;
  type?: TransactionType | 'all';
  categoryId?: string | 'all';
  search?: string;
}

export function filterTransactions(
  transactions: Transaction[],
  filter: TransactionFilter,
  categories: Category[] = []
): Transaction[] {
  const query = filter.search?.trim().toLowerCase() ?? '';
  const categoryMap = new Map(categories.map((c) => [c.id, c.name.toLowerCase()]));

  return transactions
    .filter((tx) => {
      if (filter.monthKey && getMonthKey(tx.dateISO) !== filter.monthKey) return false;
      if (filter.type && filter.type !== 'all' && tx.type !== filter.type) return false;
      if (filter.categoryId && filter.categoryId !== 'all' && tx.categoryId !== filter.categoryId) {
        return false;
      }
      if (query) {
        const catName = categoryMap.get(tx.categoryId) ?? '';
        const haystack = `${tx.title} ${tx.note ?? ''} ${catName}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.dateISO !== b.dateISO) return b.dateISO.localeCompare(a.dateISO);
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export interface DateSection {
  dateISO: string;
  items: Transaction[];
  netTotal: number;
}

export function groupTransactionsByDate(transactions: Transaction[]): DateSection[] {
  const sorted = [...transactions].sort((a, b) => {
    if (a.dateISO !== b.dateISO) return b.dateISO.localeCompare(a.dateISO);
    return b.createdAt.localeCompare(a.createdAt);
  });

  const groups = new Map<string, DateSection>();
  for (const tx of sorted) {
    let section = groups.get(tx.dateISO);
    if (!section) {
      section = { dateISO: tx.dateISO, items: [], netTotal: 0 };
      groups.set(tx.dateISO, section);
    }
    section.items.push(tx);
    section.netTotal += tx.type === 'income' ? tx.amount : -tx.amount;
  }

  return Array.from(groups.values());
}

export function calculateMonthlySummary(
  transactions: Transaction[],
  monthKey: string,
  today = new Date()
): MonthlySummary {
  let income = 0;
  let expense = 0;
  let count = 0;

  for (const tx of transactions) {
    if (getMonthKey(tx.dateISO) !== monthKey) continue;
    count += 1;
    if (tx.type === 'income') {
      income += tx.amount;
    } else {
      expense += tx.amount;
    }
  }

  const currentMonthKey = getCurrentMonthKey(today);
  const daysElapsed =
    monthKey === currentMonthKey ? Math.max(1, today.getDate()) : getDaysInMonth(monthKey);

  const net = income - expense;
  const savingsRate = income > 0 ? Math.max(0, ((income - expense) / income) * 100) : 0;

  return {
    monthKey,
    income,
    expense,
    net,
    transactionCount: count,
    dailyAverageExpense: expense / daysElapsed,
    savingsRate,
  };
}

export function calculateCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  monthKey: string,
  type: TransactionType
): CategorySlice[] {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, { total: number; count: number }>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== type || getMonthKey(tx.dateISO) !== monthKey) continue;
    grandTotal += tx.amount;
    const prev = totals.get(tx.categoryId) ?? { total: 0, count: 0 };
    totals.set(tx.categoryId, { total: prev.total + tx.amount, count: prev.count + 1 });
  }

  const fallbackCategory: Category = {
    id: 'unknown',
    name: 'Uncategorized',
    icon: 'apps',
    color: '#94A3B8',
    type,
  };

  const slices: CategorySlice[] = [];
  for (const [categoryId, entry] of totals.entries()) {
    const category = categoryMap.get(categoryId) ?? fallbackCategory;
    slices.push({
      category,
      total: entry.total,
      count: entry.count,
      percentage: grandTotal > 0 ? (entry.total / grandTotal) * 100 : 0,
    });
  }

  return slices.sort((a, b) => b.total - a.total);
}

export function calculateLastNMonthsTrend(
  transactions: Transaction[],
  endMonthKey: string,
  monthsCount = 6
): MonthlyTrendPoint[] {
  const monthKeys: string[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    monthKeys.push(shiftMonthKey(endMonthKey, -i));
  }

  const map = new Map<string, MonthlyTrendPoint>(
    monthKeys.map((mk) => [
      mk,
      { monthKey: mk, label: formatShortMonth(mk), income: 0, expense: 0 },
    ])
  );

  for (const tx of transactions) {
    const mk = getMonthKey(tx.dateISO);
    const point = map.get(mk);
    if (!point) continue;
    if (tx.type === 'income') {
      point.income += tx.amount;
    } else {
      point.expense += tx.amount;
    }
  }

  return monthKeys.map((mk) => map.get(mk)!);
}

export function calculateBudgetProgress(
  transactions: Transaction[],
  categories: Category[],
  budgets: Budget[],
  monthKey: string
): BudgetProgress[] {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const spentByCategory = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type !== 'expense' || getMonthKey(tx.dateISO) !== monthKey) continue;
    spentByCategory.set(tx.categoryId, (spentByCategory.get(tx.categoryId) ?? 0) + tx.amount);
  }

  const results: BudgetProgress[] = [];
  for (const budget of budgets) {
    if (budget.monthlyLimit <= 0) continue;
    const category = categoryMap.get(budget.categoryId);
    if (!category || category.type !== 'expense') continue;
    const spent = spentByCategory.get(budget.categoryId) ?? 0;
    const ratio = spent / budget.monthlyLimit;
    const status: BudgetProgress['status'] =
      ratio >= 1 ? 'over' : ratio >= 0.8 ? 'warning' : 'ok';

    results.push({
      category,
      limit: budget.monthlyLimit,
      spent,
      remaining: budget.monthlyLimit - spent,
      ratio,
      status,
    });
  }

  return results.sort((a, b) => b.ratio - a.ratio);
}

export function materializeRecurringTransactions(
  transactions: Transaction[],
  upToDateISO = toDateISO(new Date())
): { transactions: Transaction[]; addedCount: number } {
  const existingKeys = new Set<string>();
  for (const tx of transactions) {
    if (tx.recurringParentId) {
      existingKeys.add(`${tx.recurringParentId}:${tx.dateISO}`);
    } else if (tx.recurrence !== 'none') {
      existingKeys.add(`${tx.id}:${tx.dateISO}`);
    }
  }

  const generated: Transaction[] = [];

  for (const parent of transactions) {
    if (parent.recurrence === 'none' || parent.recurringParentId) continue;

    let step = 1;
    let safety = 0;
    while (safety < 120) {
      safety += 1;
      const nextDate =
        parent.recurrence === 'weekly'
          ? addDaysISO(parent.dateISO, step * 7)
          : addMonthsISO(parent.dateISO, step);

      if (nextDate > upToDateISO) break;

      const key = `${parent.id}:${nextDate}`;
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        generated.push({
          ...parent,
          id: `${parent.id}_rec_${nextDate}`,
          dateISO: nextDate,
          recurrence: 'none',
          recurringParentId: parent.id,
          createdAt: `${nextDate}T09:00:00.000Z`,
        });
      }
      step += 1;
    }
  }

  if (generated.length === 0) {
    return { transactions, addedCount: 0 };
  }

  return {
    transactions: [...generated, ...transactions],
    addedCount: generated.length,
  };
}
