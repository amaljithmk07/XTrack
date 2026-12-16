import { Category, CurrencyCode, EmiLoan, Transaction } from '../types/expense';
import { calculateAggregateEmiStats, calculateEmiSummary } from './emi';
import { calculateCategoryBreakdown, calculateMonthlySummary } from './finance';
import { formatCurrency, getCurrentMonthKey, getDaysInMonth, shiftMonthKey } from './format';

export type AdviceTone = 'good' | 'tip' | 'warning' | 'alert';

export interface SalaryAdviceItem {
  id: string;
  tone: AdviceTone;
  title: string;
  message: string;
  badge?: string;
}

export interface SalaryAllocation {
  income: number;
  salaryIncome: number;
  totalExpense: number;
  needsAmount: number;
  wantsAmount: number;
  savingsAmount: number;
  needsPct: number;
  wantsPct: number;
  savingsPct: number;
  monthlyEmiCommitment: number;
  emiToIncomePct: number;
  safeDailySpend: number;
  daysLeftInMonth: number;
  targetSavingsAmount: number;
  advice: SalaryAdviceItem[];
}

const NEED_CATEGORY_IDS = new Set([
  'exp-housing',
  'exp-emi',
  'exp-groceries',
  'exp-utilities',
  'exp-transport',
  'exp-health',
  'exp-education',
]);

export function analyzeSalaryAndSpend(
  transactions: Transaction[],
  categories: Category[],
  monthKey: string,
  currency: CurrencyCode,
  today = new Date(),
  emis: EmiLoan[] = []
): SalaryAllocation {
  const summary = calculateMonthlySummary(transactions, monthKey, today);
  const prevMonthKey = shiftMonthKey(monthKey, -1);
  const prevSummary = calculateMonthlySummary(transactions, prevMonthKey, today);
  const slices = calculateCategoryBreakdown(transactions, categories, monthKey, 'expense');
  const emiStats = calculateAggregateEmiStats(emis);

  let salaryIncome = 0;
  for (const tx of transactions) {
    if (tx.type === 'income' && tx.dateISO.slice(0, 7) === monthKey && tx.categoryId === 'inc-salary') {
      salaryIncome += tx.amount;
    }
  }

  let needsAmount = 0;
  let wantsAmount = 0;
  for (const slice of slices) {
    if (NEED_CATEGORY_IDS.has(slice.category.id)) {
      needsAmount += slice.total;
    } else {
      wantsAmount += slice.total;
    }
  }

  const income = summary.income;
  const totalExpense = summary.expense;
  const savingsAmount = Math.max(0, income - totalExpense);

  const needsPct = income > 0 ? (needsAmount / income) * 100 : 0;
  const wantsPct = income > 0 ? (wantsAmount / income) * 100 : 0;
  const savingsPct = income > 0 ? (savingsAmount / income) * 100 : 0;
  const emiToIncomePct = income > 0 ? (emiStats.totalMonthlyEmi / income) * 100 : 0;

  const totalDays = getDaysInMonth(monthKey);
  const isCurrentMonth = monthKey === getCurrentMonthKey(today);
  const daysLeftInMonth = isCurrentMonth ? Math.max(1, totalDays - today.getDate() + 1) : 0;

  const targetSavingsAmount = income * 0.2;
  const budgetAfterSavingsTarget = Math.max(0, income - targetSavingsAmount - totalExpense);
  const rawRemaining = Math.max(0, income - totalExpense);
  const safeDailyPool = budgetAfterSavingsTarget > 0 ? budgetAfterSavingsTarget : rawRemaining;
  const safeDailySpend = daysLeftInMonth > 0 ? safeDailyPool / daysLeftInMonth : 0;

  const advice: SalaryAdviceItem[] = [];

  if (income <= 0) {
    advice.push({
      id: 'no-income',
      tone: 'tip',
      title: 'Add your monthly salary',
      badge: 'Setup',
      message:
        totalExpense > 0
          ? `You've logged ${formatCurrency(totalExpense, currency)} in expenses this month. Log your salary so Xtrack can calculate your safe daily spend and EMI load.`
          : 'Tap + to add your monthly salary and expenses to unlock personalized spending advice.',
    });
    return {
      income,
      salaryIncome,
      totalExpense,
      needsAmount,
      wantsAmount,
      savingsAmount,
      needsPct,
      wantsPct,
      savingsPct,
      monthlyEmiCommitment: emiStats.totalMonthlyEmi,
      emiToIncomePct,
      safeDailySpend,
      daysLeftInMonth,
      targetSavingsAmount,
      advice,
    };
  }

  // 1. Cashflow status
  if (totalExpense > income) {
    const deficit = totalExpense - income;
    const topWant = slices.find((s) => !NEED_CATEGORY_IDS.has(s.category.id)) ?? slices[0];
    advice.push({
      id: 'overspent',
      tone: 'alert',
      title: 'Spending exceeds salary',
      badge: `${Math.round((totalExpense / income) * 100)}% spent`,
      message: topWant
        ? `You're over your income by ${formatCurrency(deficit, currency)}. Pausing non-essential spending—starting with ${topWant.category.name} (${formatCurrency(topWant.total, currency)})—helps close the gap.`
        : `You're over your income by ${formatCurrency(deficit, currency)}. Hold discretionary purchases until next month.`,
    });
  } else if (savingsPct >= 20) {
    advice.push({
      id: 'healthy-pace',
      tone: 'good',
      title: 'Strong savings pace',
      badge: `${savingsPct.toFixed(0)}% saved`,
      message: `You've kept ${formatCurrency(savingsAmount, currency)} (${savingsPct.toFixed(0)}% of income), meeting the 20% savings benchmark. Consider moving ${formatCurrency(savingsAmount * 0.5, currency)} to savings or investments.`,
    });
  } else {
    const shortfall = Math.max(0, targetSavingsAmount - savingsAmount);
    advice.push({
      id: 'boost-savings',
      tone: 'warning',
      title: 'Room to boost savings',
      badge: `${savingsPct.toFixed(0)}% saved`,
      message: `You have ${formatCurrency(savingsAmount, currency)} left (${savingsPct.toFixed(0)}%). Saving ${formatCurrency(shortfall, currency)} more would reach the 20% goal (${formatCurrency(targetSavingsAmount, currency)}).`,
    });
  }

  // 2. EMI Burden & High-Interest Advice
  if (emiStats.activeCount > 0) {
    if (emiToIncomePct > 40) {
      advice.push({
        id: 'emi-heavy',
        tone: 'alert',
        title: 'EMIs exceed 40% of income',
        badge: `${emiToIncomePct.toFixed(0)}% EMI`,
        message: `Active EMIs total ${formatCurrency(emiStats.totalMonthlyEmi, currency)}/mo (${emiToIncomePct.toFixed(0)}% of income). Keep EMIs under 35% of salary and avoid taking new loans for now.`,
      });
    } else {
      const highestRateEmi = [...emis]
        .filter((e) => e.paidInstallments < e.tenureMonths && e.annualInterestRate >= 12)
        .sort((a, b) => b.annualInterestRate - a.annualInterestRate)[0];

      if (highestRateEmi) {
        const emiSum = calculateEmiSummary(highestRateEmi);
        advice.push({
          id: 'emi-prepay',
          tone: 'tip',
          title: `High interest on ${highestRateEmi.name}`,
          badge: `${highestRateEmi.annualInterestRate}% p.a.`,
          message: `${highestRateEmi.name} carries ${formatCurrency(emiSum.remainingInterest, currency)} in remaining interest. Prepaying extra when you have surplus saves the most here.`,
        });
      }
    }
  }

  // 3. Safe daily allowance for current month
  if (isCurrentMonth && rawRemaining > 0) {
    if (budgetAfterSavingsTarget > 0) {
      advice.push({
        id: 'daily-allowance',
        tone: 'tip',
        title: `Spend up to ${formatCurrency(safeDailySpend, currency)}/day`,
        badge: `${daysLeftInMonth}d left`,
        message: `Keeping daily variable spending under ${formatCurrency(safeDailySpend, currency)} for the next ${daysLeftInMonth} day${daysLeftInMonth === 1 ? '' : 's'} keeps your 20% savings target intact.`,
      });
    } else {
      advice.push({
        id: 'daily-breakeven',
        tone: 'warning',
        title: `Limit daily spend to ${formatCurrency(safeDailySpend, currency)}/day`,
        badge: `${daysLeftInMonth}d left`,
        message: `You have ${formatCurrency(rawRemaining, currency)} remaining for the rest of the month. Stay under ${formatCurrency(safeDailySpend, currency)}/day to avoid dipping into savings.`,
      });
    }
  }

  // 4. 50/30/20 Needs & Wants balance check
  if (wantsPct > 30) {
    const excessWants = wantsAmount - income * 0.3;
    const topWant = slices.find((s) => !NEED_CATEGORY_IDS.has(s.category.id));
    advice.push({
      id: 'wants-high',
      tone: 'warning',
      title: 'Wants above 30% target',
      badge: `${wantsPct.toFixed(0)}% of income`,
      message: topWant
        ? `Discretionary spending is ${formatCurrency(wantsAmount, currency)} (${wantsPct.toFixed(0)}%). Trimming ${formatCurrency(excessWants, currency)}—mostly from ${topWant.category.name}—brings Wants back to 30%.`
        : `Discretionary spending is ${wantsPct.toFixed(0)}% of income. Aim to trim ${formatCurrency(excessWants, currency)} to hit the 30% guideline.`,
    });
  }

  if (needsPct > 55) {
    advice.push({
      id: 'needs-high',
      tone: 'tip',
      title: 'Essentials take over half your pay',
      badge: `${needsPct.toFixed(0)}% needs`,
      message: `Needs (including rent & EMIs) total ${formatCurrency(needsAmount, currency)} (${needsPct.toFixed(0)}% vs. 50% target). Keep flexible bills and groceries lean.`,
    });
  }

  // 5. Month-over-month spend comparison
  if (prevSummary.expense > 0 && totalExpense > 0) {
    const diff = totalExpense - prevSummary.expense;
    const diffPct = (diff / prevSummary.expense) * 100;
    if (diffPct >= 15) {
      advice.push({
        id: 'mom-up',
        tone: 'warning',
        title: `Spending is up ${diffPct.toFixed(0)}% vs last month`,
        message: `You've spent ${formatCurrency(diff, currency)} more than last month (${formatCurrency(prevSummary.expense, currency)}). Review one-off purchases before month-end.`,
      });
    } else if (diffPct <= -10) {
      advice.push({
        id: 'mom-down',
        tone: 'good',
        title: `Spending down ${Math.abs(diffPct).toFixed(0)}% vs last month`,
        message: `Great discipline—you've spent ${formatCurrency(Math.abs(diff), currency)} less than last month so far.`,
      });
    }
  }

  return {
    income,
    salaryIncome,
    totalExpense,
    needsAmount,
    wantsAmount,
    savingsAmount,
    needsPct,
    wantsPct,
    savingsPct,
    monthlyEmiCommitment: emiStats.totalMonthlyEmi,
    emiToIncomePct,
    safeDailySpend,
    daysLeftInMonth,
    targetSavingsAmount,
    advice: advice.slice(0, 4),
  };
}
