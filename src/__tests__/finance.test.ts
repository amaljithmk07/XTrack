/// <reference types="jest" />
import { DEFAULT_CATEGORIES } from '../constants/categories';
import { Budget, EmiLoan, Transaction } from '../types/expense';
import { analyzeSalaryAndSpend } from '../utils/advisor';
import { parseCsvToTransactions, transactionsToCsv } from '../utils/csv';
import { generateAiCoachReply } from '../utils/aiCoach';
import { askAiCoachWithOptionalGemini, buildVaultContextSummary } from '../utils/geminiClient';
import {
  advanceEmiDueDate,
  buildSmartEmiPlan,
  calculateAggregateEmiStats,
  calculateEmiSummary,
  calculateMonthlyEmi,
  generateAmortizationSchedule,
  simulateRolloverCascade,
  simulateSmartEmiPayoff,
  simulateStepUpEmiPayoff,
} from '../utils/emi';
import {
  calculateBudgetProgress,
  calculateCategoryBreakdown,
  calculateLastNMonthsTrend,
  calculateMonthlySummary,
  filterTransactions,
  groupTransactionsByDate,
  materializeRecurringTransactions,
} from '../utils/finance';
import {
  addMonthsISO,
  formatCompactCurrency,
  formatCurrency,
  isValidDateISO,
  shiftMonthKey,
} from '../utils/format';
import {
  createSaltedPasscodeRecord,
  sha256Hex,
  verifySaltedPasscodeRecord,
} from '../utils/hash';
import { checkForAppUpdate, compareVersions } from '../utils/updateChecker';

const SAMPLE: Transaction[] = [
  {
    id: '1',
    type: 'income',
    amount: 4000,
    categoryId: 'inc-salary',
    title: 'Salary',
    dateISO: '2026-12-01',
    paymentMethod: 'bank',
    recurrence: 'none',
    createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: '2',
    type: 'expense',
    amount: 1200,
    categoryId: 'exp-housing',
    title: 'Rent',
    dateISO: '2026-12-02',
    paymentMethod: 'bank',
    recurrence: 'none',
    createdAt: '2026-12-02T10:00:00.000Z',
  },
  {
    id: '3',
    type: 'expense',
    amount: 150,
    categoryId: 'exp-food',
    title: 'Dinner Bistro',
    note: 'With friends',
    dateISO: '2026-12-10',
    paymentMethod: 'card',
    recurrence: 'none',
    createdAt: '2026-12-10T20:00:00.000Z',
  },
  {
    id: '4',
    type: 'expense',
    amount: 90,
    categoryId: 'exp-food',
    title: 'Coffee & Bakery',
    dateISO: '2026-11-18',
    paymentMethod: 'upi',
    recurrence: 'none',
    createdAt: '2026-11-18T08:00:00.000Z',
  },
];

describe('format utilities', () => {
  test('formats currencies and signs properly', () => {
    expect(formatCurrency(1234.5, 'USD')).toBe('$1,234.50');
    expect(formatCurrency(125000, 'INR')).toBe('₹1,25,000.00');
    expect(formatCompactCurrency(250000, 'INR')).toBe('₹2.5L');
    expect(formatCurrency(-45, 'EUR')).toBe('-€45.00');
    expect(formatCurrency(250, 'USD', true)).toBe('+$250.00');
    expect(formatCurrency(1500, 'JPY')).toBe('¥1,500');
  });

  test('clamps month-end dates safely when adding months', () => {
    expect(addMonthsISO('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsISO('2024-01-31', 1)).toBe('2024-02-29');
    expect(shiftMonthKey('2026-01', -1)).toBe('2025-12');
    expect(isValidDateISO('2026-02-29')).toBe(false);
    expect(isValidDateISO('2024-02-29')).toBe(true);
  });
});

describe('finance analytics', () => {
  test('computes monthly summary accurately', () => {
    const summary = calculateMonthlySummary(
      SAMPLE,
      '2026-12',
      new Date(2026, 11, 15)
    );
    expect(summary.income).toBe(4000);
    expect(summary.expense).toBe(1350);
    expect(summary.net).toBe(2650);
    expect(summary.transactionCount).toBe(3);
    expect(summary.dailyAverageExpense).toBeCloseTo(1350 / 15);
    expect(summary.savingsRate).toBeCloseTo((2650 / 4000) * 100);
  });

  test('computes category breakdown sorted descending', () => {
    const slices = calculateCategoryBreakdown(
      SAMPLE,
      DEFAULT_CATEGORIES,
      '2026-12',
      'expense'
    );
    expect(slices).toHaveLength(2);
    expect(slices[0].category.id).toBe('exp-housing');
    expect(slices[0].total).toBe(1200);
    expect(slices[1].category.id).toBe('exp-food');
    expect(slices[1].total).toBe(150);
  });

  test('computes 6-month trend window', () => {
    const trend = calculateLastNMonthsTrend(SAMPLE, '2026-12', 6);
    expect(trend).toHaveLength(6);
    expect(trend[4]).toMatchObject({ monthKey: '2026-11', income: 0, expense: 90 });
    expect(trend[5]).toMatchObject({ monthKey: '2026-12', income: 4000, expense: 1350 });
  });

  test('filters and groups transactions by date', () => {
    const filtered = filterTransactions(
      SAMPLE,
      { monthKey: '2026-12', search: 'bistro' },
      DEFAULT_CATEGORIES
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe('3');

    const decAll = filterTransactions(SAMPLE, { monthKey: '2026-12' }, DEFAULT_CATEGORIES);
    const sections = groupTransactionsByDate(decAll);
    expect(sections.map((s) => s.dateISO)).toEqual([
      '2026-12-10',
      '2026-12-02',
      '2026-12-01',
    ]);
  });

  test('computes budget progress status thresholds', () => {
    const budgets: Budget[] = [
      { categoryId: 'exp-housing', monthlyLimit: 1000 }, // over (1200/1000)
      { categoryId: 'exp-food', monthlyLimit: 180 }, // warning (150/180 = 83%)
    ];
    const progress = calculateBudgetProgress(SAMPLE, DEFAULT_CATEGORIES, budgets, '2026-12');
    expect(progress[0].status).toBe('over');
    expect(progress[0].remaining).toBe(-200);
    expect(progress[1].status).toBe('warning');
  });

  test('materializes recurring transactions idempotently', () => {
    const base: Transaction[] = [
      {
        id: 'rec-1',
        type: 'expense',
        amount: 20,
        categoryId: 'exp-subscriptions',
        title: 'Streaming',
        dateISO: '2026-10-05',
        paymentMethod: 'card',
        recurrence: 'monthly',
        createdAt: '2026-10-05T08:00:00.000Z',
      },
    ];
    const first = materializeRecurringTransactions(base, '2026-12-16');
    expect(first.addedCount).toBe(2);
    expect(first.transactions.some((t) => t.dateISO === '2026-11-05')).toBe(true);
    expect(first.transactions.some((t) => t.dateISO === '2026-12-05')).toBe(true);

    const second = materializeRecurringTransactions(first.transactions, '2026-12-16');
    expect(second.addedCount).toBe(0);
  });
});

describe('CSV round-trip', () => {
  test('exports and parses transactions preserving quotes and commas', () => {
    const txs: Transaction[] = [
      {
        id: 'c1',
        type: 'expense',
        amount: 42.75,
        categoryId: 'exp-food',
        title: 'Coffee, Bagels & "Jam"',
        note: 'Morning, team',
        dateISO: '2026-12-12',
        paymentMethod: 'card',
        recurrence: 'none',
        createdAt: '2026-12-12T08:00:00.000Z',
      },
    ];
    const csv = transactionsToCsv(txs, DEFAULT_CATEGORIES);
    const parsed = parseCsvToTransactions(csv, DEFAULT_CATEGORIES);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].title).toBe('Coffee, Bagels & "Jam"');
    expect(parsed[0].note).toBe('Morning, team');
    expect(parsed[0].amount).toBe(42.75);
    expect(parsed[0].categoryId).toBe('exp-food');
  });
});

describe('salary and spend advisor', () => {
  test('computes 50/30/20 split, safe daily spend, and healthy pace advice', () => {
    const txs: Transaction[] = [
      {
        id: 's1',
        type: 'income',
        amount: 5000,
        categoryId: 'inc-salary',
        title: 'Monthly Salary',
        dateISO: '2026-12-01',
        paymentMethod: 'bank',
        recurrence: 'none',
        createdAt: '2026-12-01T09:00:00.000Z',
      },
      {
        id: 's2',
        type: 'expense',
        amount: 2000,
        categoryId: 'exp-housing',
        title: 'Rent',
        dateISO: '2026-12-02',
        paymentMethod: 'bank',
        recurrence: 'none',
        createdAt: '2026-12-02T09:00:00.000Z',
      },
      {
        id: 's3',
        type: 'expense',
        amount: 1000,
        categoryId: 'exp-shopping',
        title: 'Holiday Gifts',
        dateISO: '2026-12-10',
        paymentMethod: 'card',
        recurrence: 'none',
        createdAt: '2026-12-10T09:00:00.000Z',
      },
    ];

    const result = analyzeSalaryAndSpend(
      txs,
      DEFAULT_CATEGORIES,
      '2026-12',
      'USD',
      new Date(2026, 11, 16) // 16 days remaining in Dec (Dec 16..31)
    );

    expect(result.needsPct).toBeCloseTo(40);
    expect(result.wantsPct).toBeCloseTo(20);
    expect(result.savingsPct).toBeCloseTo(40);
    expect(result.daysLeftInMonth).toBe(16);
    // 20% target = 1000 -> pool = 5000 - 1000 - 3000 = 1000 -> 1000 / 16 = 62.5
    expect(result.safeDailySpend).toBeCloseTo(62.5);
    expect(result.advice.some((a) => a.id === 'healthy-pace')).toBe(true);
    expect(result.advice.some((a) => a.id === 'daily-allowance')).toBe(true);
  });

  test('flags overspending and high wants when exceeding salary', () => {
    const txs: Transaction[] = [
      {
        id: 'o1',
        type: 'income',
        amount: 2000,
        categoryId: 'inc-salary',
        title: 'Salary',
        dateISO: '2026-12-01',
        paymentMethod: 'bank',
        recurrence: 'none',
        createdAt: '2026-12-01T09:00:00.000Z',
      },
      {
        id: 'o2',
        type: 'expense',
        amount: 1200,
        categoryId: 'exp-housing',
        title: 'Rent',
        dateISO: '2026-12-02',
        paymentMethod: 'bank',
        recurrence: 'none',
        createdAt: '2026-12-02T09:00:00.000Z',
      },
      {
        id: 'o3',
        type: 'expense',
        amount: 1100,
        categoryId: 'exp-food',
        title: 'Dining Out',
        dateISO: '2026-12-08',
        paymentMethod: 'card',
        recurrence: 'none',
        createdAt: '2026-12-08T09:00:00.000Z',
      },
    ];

    const result = analyzeSalaryAndSpend(
      txs,
      DEFAULT_CATEGORIES,
      '2026-12',
      'USD',
      new Date(2026, 11, 16)
    );

    expect(result.advice.some((a) => a.id === 'overspent')).toBe(true);
    expect(result.advice.some((a) => a.id === 'wants-high')).toBe(true);
  });

  test('flags heavy EMI burden and high-interest prepayment advice', () => {
    const txs: Transaction[] = [
      {
        id: 'e1',
        type: 'income',
        amount: 50000,
        categoryId: 'inc-salary',
        title: 'Salary',
        dateISO: '2026-12-01',
        paymentMethod: 'bank',
        recurrence: 'none',
        createdAt: '2026-12-01T09:00:00.000Z',
      },
    ];
    const emis: EmiLoan[] = [
      {
        id: 'loan-1',
        name: 'Personal Loan',
        principal: 400000,
        annualInterestRate: 15,
        tenureMonths: 24,
        paidInstallments: 2,
        startDateISO: '2026-10-05',
        dueDayOfMonth: 5,
        createdAt: '2026-10-05T09:00:00.000Z',
      },
      {
        id: 'loan-2',
        name: 'Bike Loan',
        principal: 120000,
        annualInterestRate: 11,
        tenureMonths: 24,
        paidInstallments: 4,
        startDateISO: '2026-08-05',
        dueDayOfMonth: 5,
        createdAt: '2026-08-05T09:00:00.000Z',
      },
    ];

    const result = analyzeSalaryAndSpend(
      txs,
      DEFAULT_CATEGORIES,
      '2026-12',
      'INR',
      new Date(2026, 11, 16),
      emis
    );
    expect(result.emiToIncomePct).toBeGreaterThan(40);
    expect(result.advice.some((a) => a.id === 'emi-heavy')).toBe(true);
  });
});

describe('EMI calculator and amortization', () => {
  test('computes standard interest EMI and zero-cost EMI accurately', () => {
    const monthly = calculateMonthlyEmi(100000, 12, 12);
    expect(monthly).toBeCloseTo(8884.88, 2);

    const zeroCost = calculateMonthlyEmi(60000, 0, 12);
    expect(zeroCost).toBe(5000);
  });

  test('amortizes loan balance cleanly to zero and aggregates active EMIs', () => {
    const loan: EmiLoan = {
      id: 'l1',
      name: 'Car Loan',
      principal: 500000,
      annualInterestRate: 9.5,
      tenureMonths: 36,
      paidInstallments: 6,
      startDateISO: '2026-06-05',
      dueDayOfMonth: 5,
      createdAt: '2026-06-05T09:00:00.000Z',
    };

    const schedule = generateAmortizationSchedule(loan);
    expect(schedule).toHaveLength(36);
    expect(schedule[35].remainingBalance).toBe(0);
    expect(schedule[0].interestComponent).toBeGreaterThan(schedule[35].interestComponent);

    const summary = calculateEmiSummary(loan);
    expect(summary.remainingInstallments).toBe(30);
    expect(summary.totalInterest).toBeGreaterThan(70000);
    expect(summary.nextDueDateISO).toBe('2026-12-05');

    const agg = calculateAggregateEmiStats([loan]);
    expect(agg.activeCount).toBe(1);
    expect(agg.weightedAverageRate).toBe(9.5);
  });
});

describe('vault passcode security', () => {
  test('computes standard SHA-256 digest', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  test('hashes and verifies salted passcode records', () => {
    const rec = createSaltedPasscodeRecord('2580', 'fixed_salt');
    expect(rec.startsWith('fixed_salt$')).toBe(true);
    expect(verifySaltedPasscodeRecord('2580', rec)).toBe(true);
    expect(verifySaltedPasscodeRecord('0000', rec)).toBe(false);
    expect(verifySaltedPasscodeRecord('2580', 'invalid')).toBe(false);
  });
});

describe('in-app update checker', () => {
  test('compares semantic version strings accurately', () => {
    expect(compareVersions('1.2.0', '1.1.0')).toBe(1);
    expect(compareVersions('v1.10.0', '1.2.0')).toBe(1);
    expect(compareVersions('v1.1.0', '1.1.0')).toBe(0);
    expect(compareVersions('1.0.9', '1.1.0')).toBe(-1);
  });

  test('detects remote update and fails silently when offline', async () => {
    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          version: '1.2.0',
          changelog: 'Faster insights',
          apkUrl: 'https://example.com/xtrack.apk',
        }),
      }) as unknown as typeof fetch;

      const available = await checkForAppUpdate('1.1.0');
      expect(available.hasUpdate).toBe(true);
      expect(available.latest?.version).toBe('1.2.0');

      const upToDate = await checkForAppUpdate('1.2.0');
      expect(upToDate.hasUpdate).toBe(false);

      globalThis.fetch = jest
        .fn()
        .mockRejectedValue(new Error('Network request failed')) as unknown as typeof fetch;

      const offline = await checkForAppUpdate('1.1.0');
      expect(offline.hasUpdate).toBe(false);
      expect(offline.latest).toBeNull();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('smart EMI payoff simulator & strategy', () => {
  test('computes months saved and interest saved from extra payments', () => {
    const loan: EmiLoan = {
      id: 'smart-loan-1',
      name: 'Personal Loan',
      principal: 300000,
      annualInterestRate: 14,
      tenureMonths: 36,
      paidInstallments: 6,
      startDateISO: '2026-06-05',
      dueDayOfMonth: 5,
      createdAt: '2026-06-05T09:00:00.000Z',
    };

    const baseline = simulateSmartEmiPayoff(loan, 0, 0);
    expect(baseline.monthsSaved).toBe(0);
    expect(baseline.interestSaved).toBe(0);

    const boosted = simulateSmartEmiPayoff(loan, 2000, 10000);
    expect(boosted.monthsSaved).toBeGreaterThan(3);
    expect(boosted.interestSaved).toBeGreaterThan(5000);
    expect(boosted.newRemainingMonths).toBeLessThan(boosted.originalRemainingMonths);
  });

  test('ranks highest interest loan for avalanche and handles zero-cost EMIs', () => {
    const starter = buildSmartEmiPlan([], 50000, 'INR');
    expect(starter.moves).toHaveLength(6);

    const lowRateSmall: EmiLoan = {
      id: 'emi-a',
      name: 'Phone No-Cost',
      principal: 48000,
      annualInterestRate: 0,
      tenureMonths: 12,
      paidInstallments: 6,
      startDateISO: '2026-06-01',
      dueDayOfMonth: 5,
      createdAt: '2026-06-01T09:00:00.000Z',
    };
    const highRateLarge: EmiLoan = {
      id: 'emi-b',
      name: 'Credit Loan',
      principal: 200000,
      annualInterestRate: 15,
      tenureMonths: 24,
      paidInstallments: 4,
      startDateISO: '2026-08-01',
      dueDayOfMonth: 5,
      createdAt: '2026-08-01T09:00:00.000Z',
    };

    const plan = buildSmartEmiPlan([lowRateSmall, highRateLarge], 80000, 'INR');
    expect(plan.avalancheTarget?.id).toBe('emi-b');
    expect(plan.snowballTarget?.id).toBe('emi-a');
    expect(plan.targetInterestSaved).toBeGreaterThan(0);

    const zeroOnly = buildSmartEmiPlan([lowRateSmall], 80000, 'INR');
    expect(zeroOnly.allZeroCost).toBe(true);
    expect(zeroOnly.moves.some((m) => m.id === 'smart-zero-cost')).toBe(true);
  });

  test('supports long 19-year (228-month) home loan amortization and prepayments', () => {
    const homeLoan: EmiLoan = {
      id: 'home-19y',
      name: 'Home Loan 19Y',
      principal: 4000000,
      annualInterestRate: 8.75,
      tenureMonths: 228,
      paidInstallments: 0,
      startDateISO: '2026-12-05',
      dueDayOfMonth: 5,
      createdAt: '2026-12-05T09:00:00.000Z',
    };

    const schedule = generateAmortizationSchedule(homeLoan);
    expect(schedule).toHaveLength(228);
    expect(schedule[227].remainingBalance).toBe(0);

    const sim = simulateSmartEmiPayoff(homeLoan, 4000, 0);
    expect(sim.monthsSaved).toBeGreaterThan(24);
    expect(sim.interestSaved).toBeGreaterThan(500000);
  });

  test('computes next due date, grace period, and flat/percent late penalties', () => {
    const overdueLoan: EmiLoan = {
      id: 'late-flat',
      name: 'Bike Loan',
      principal: 100000,
      annualInterestRate: 12,
      tenureMonths: 12,
      paidInstallments: 2,
      startDateISO: '2026-10-05',
      dueDayOfMonth: 5,
      nextDueDateISO: '2026-12-05',
      latePenaltyType: 'flat',
      latePenaltyValue: 500,
      graceDays: 3,
      createdAt: '2026-10-05T09:00:00.000Z',
    };

    const inGrace = calculateEmiSummary(overdueLoan, new Date(2026, 11, 7)); // 2d past -> within 3d grace
    expect(inGrace.isOverdue).toBe(true);
    expect(inGrace.inGracePeriod).toBe(true);
    expect(inGrace.estimatedLatePenalty).toBe(0);

    const pastGrace = calculateEmiSummary(overdueLoan, new Date(2026, 11, 10)); // 5d past -> penalty applies
    expect(pastGrace.isOverdue).toBe(true);
    expect(pastGrace.inGracePeriod).toBe(false);
    expect(pastGrace.overdueDays).toBe(5);
    expect(pastGrace.estimatedLatePenalty).toBe(500);
    expect(pastGrace.totalDueWithPenalty).toBeCloseTo(pastGrace.monthlyEmi + 500);

    const pctLoan: EmiLoan = {
      ...overdueLoan,
      id: 'late-pct',
      latePenaltyType: 'percent',
      latePenaltyValue: 2,
      graceDays: 0,
    };
    const pctSum = calculateEmiSummary(pctLoan, new Date(2026, 11, 10));
    expect(pctSum.estimatedLatePenalty).toBeCloseTo(pctSum.monthlyEmi * 0.02, 1);

    const agg = calculateAggregateEmiStats([overdueLoan], new Date(2026, 11, 10));
    expect(agg.overdueCount).toBe(1);
    expect(agg.totalLatePenalty).toBe(500);
    expect(agg.nextUpcomingDue?.dueDateISO).toBe('2026-12-05');

    expect(advanceEmiDueDate('2026-12-05', 5)).toBe('2027-01-05');
  });

  test('computes step-up payoff, rollover cascade (hold 1 & double another), and AI chatbot replies', () => {
    const smallLoan: EmiLoan = {
      id: 'emi-short',
      name: 'Bike EMI',
      principal: 60000,
      annualInterestRate: 10,
      tenureMonths: 12,
      paidInstallments: 6,
      startDateISO: '2026-06-05',
      dueDayOfMonth: 5,
      createdAt: '2026-06-05T09:00:00.000Z',
    };
    const bigLoan: EmiLoan = {
      id: 'emi-long',
      name: 'Home Loan',
      principal: 3000000,
      annualInterestRate: 9,
      tenureMonths: 228,
      paidInstallments: 0,
      startDateISO: '2026-12-05',
      dueDayOfMonth: 5,
      createdAt: '2026-12-05T09:00:00.000Z',
    };

    const stepUp = simulateStepUpEmiPayoff(bigLoan, 5);
    expect(stepUp.monthsSaved).toBeGreaterThan(60);
    expect(stepUp.interestSaved).toBeGreaterThan(800000);

    const cascade = simulateRolloverCascade([smallLoan, bigLoan]);
    expect(cascade).not.toBeNull();
    expect(cascade?.closeFirstLoan.id).toBe('emi-short');
    expect(cascade?.doubleTargetLoan.id).toBe('emi-long');
    expect(cascade?.targetMonthsSaved).toBeGreaterThan(10);

    const reply = generateAiCoachReply(
      'Can I hold one EMI and pay double another EMI?',
      {
        transactions: [],
        categories: DEFAULT_CATEGORIES,
        budgets: [],
        emis: [smallLoan, bigLoan],
        settings: {
          currency: 'INR',
          themeMode: 'dark',
          overallMonthlyBudget: 0,
          initialized: true,
          lockEnabled: false,
          biometricsEnabled: false,
          lockOnBackground: false,
          passcodeMode: 'pin',
        },
      },
      '2026-12'
    );
    expect(reply.text).toContain('Bike EMI');
    expect(reply.text).toContain('Home Loan');
    expect(reply.highlights?.length).toBeGreaterThan(0);
  });

  test('calls live Gemini API when BYOK key exists and falls back cleanly on error', async () => {
    const sampleData = {
      transactions: [],
      categories: DEFAULT_CATEGORIES,
      budgets: [],
      emis: [],
      settings: {
        currency: 'INR' as const,
        themeMode: 'dark' as const,
        overallMonthlyBudget: 0,
        initialized: true,
        lockEnabled: false,
        biometricsEnabled: false,
        lockOnBackground: false,
        passcodeMode: 'pin' as const,
      },
    };

    const ctx = buildVaultContextSummary(sampleData, '2026-12');
    expect(ctx).toContain('Currency: INR');

    const noKeyRes = await askAiCoachWithOptionalGemini({
      question: 'Hold 1 EMI and double another?',
      history: [],
      data: sampleData,
      monthKey: '2026-12',
      apiKey: '',
    });
    expect(noKeyRes.provider).toBe('local');

    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: 'Real Gemini advice: close your smallest EMI first.' }],
              },
            },
          ],
        }),
      }) as unknown as typeof fetch;

      const geminiRes = await askAiCoachWithOptionalGemini({
        question: 'Hold 1 EMI and double another?',
        history: [{ role: 'user', text: 'Hi' }],
        data: sampleData,
        monthKey: '2026-12',
        apiKey: 'test-gemini-key',
      });
      expect(geminiRes.provider).toBe('gemini');
      expect(geminiRes.text).toContain('Real Gemini advice');

      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 403,
        json: async () => ({ error: { message: 'API key invalid' } }),
      }) as unknown as typeof fetch;

      const badKeyRes = await askAiCoachWithOptionalGemini({
        question: 'What is my safe daily spend?',
        history: [],
        data: sampleData,
        monthKey: '2026-12',
        apiKey: 'bad-key',
      });
      expect(badKeyRes.provider).toBe('local');
      expect(badKeyRes.fallbackReason).toContain('rejected');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
