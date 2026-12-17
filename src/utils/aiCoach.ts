import { AppData, EmiLoan } from '../types/expense';
import { analyzeSalaryAndSpend } from './advisor';
import {
  buildSmartEmiPlan,
  calculateAggregateEmiStats,
  calculateEmiSummary,
  simulateSmartEmiPayoff,
  simulateStepUpEmiPayoff,
} from './emi';
import { calculateCategoryBreakdown, calculateMonthlySummary } from './finance';
import { formatCurrency } from './format';

export interface AiChatHighlight {
  label: string;
  value: string;
  tone?: 'gold' | 'green' | 'red';
}

export interface AiChatAction {
  label: string;
  kind: 'navigate' | 'add_salary' | 'add_expense';
  tab?: 'home' | 'transactions' | 'emis' | 'analytics' | 'settings';
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  highlights?: AiChatHighlight[];
  followUps?: string[];
  action?: AiChatAction;
  createdAt: string;
}

export type AiCoachReplyPayload = Omit<AiChatMessage, 'id' | 'role' | 'createdAt'>;

export const DEFAULT_AI_PROMPTS = [
  'Hold 1 EMI & pay double on another?',
  'How to finish a long loan faster?',
  'What is my safe daily spend?',
  'Next EMI due dates & penalties',
  'Simulate +5,000 extra per month',
];

function extractNumericAmount(text: string): number | null {
  const lakhMatch = /(\d+(?:\.\d+)?)\s*(?:l|lac|lakh|lakhs)\b/i.exec(text);
  if (lakhMatch) {
    const val = Number.parseFloat(lakhMatch[1]) * 100000;
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  const kMatch = /(\d+(?:\.\d+)?)\s*k\b/i.exec(text);
  if (kMatch) {
    const val = Number.parseFloat(kMatch[1]) * 1000;
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  const matches = text.replace(/,/g, '').match(/\b\d{3,8}(?:\.\d+)?\b/g);
  if (!matches || matches.length === 0) return null;
  const parsed = Number.parseFloat(matches[0]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function findMentionedLoan(text: string, activeEmis: EmiLoan[]): EmiLoan | null {
  const lower = text.toLowerCase();
  return (
    activeEmis.find((e) => lower.includes(e.name.toLowerCase())) ?? null
  );
}

/**
 * Generates an instant, 100% private on-device response using the user's
 * live vault transactions, budgets, salary, and EMIs ($0 network cost).
 */
export function generateAiCoachReply(
  rawQuestion: string,
  data: AppData,
  monthKey: string,
  today = new Date()
): AiCoachReplyPayload {
  const q = rawQuestion.trim().toLowerCase();
  const currency = data.settings.currency;
  const monthSummary = calculateMonthlySummary(data.transactions, monthKey, today);
  const salaryAnalysis = analyzeSalaryAndSpend(
    data.transactions,
    data.categories,
    monthKey,
    currency,
    today,
    data.emis
  );
  const emiStats = calculateAggregateEmiStats(data.emis, today);
  const emiPlan = buildSmartEmiPlan(data.emis, monthSummary.income, currency);
  const activeEmis = data.emis.filter((e) => !calculateEmiSummary(e, today).isCompleted);
  const slices = calculateCategoryBreakdown(data.transactions, data.categories, monthKey, 'expense');

  const topTarget = findMentionedLoan(q, activeEmis) ?? emiPlan.avalancheTarget ?? activeEmis[0] ?? null;

  // 0. Natural conversational greetings & small talk (only when offline fallback runs)
  const cleanWord = q.replace(/[!?.]+$/g, '').trim();
  if (/^(h+i+|h+e+l+o+|h+e+y+|yo|good\s*(morning|afternoon|evening)|how\s+are\s+you|sup)$/i.test(cleanWord)) {
    return {
      text:
        monthSummary.income === 0 && activeEmis.length === 0
          ? `Hey! I'm ready to help—right now your vault is empty, and I'm running in offline math mode (tap "Set Gemini Key" above for full conversational Gemini AI).\n\nWant to add your monthly salary or an EMI first, or ask me any loan strategy question?`
          : `Hey! Looking at ${monthKey}, you have ${formatCurrency(monthSummary.net, currency)} net balance and ${activeEmis.length} active EMI(s). What would you like to analyze or simulate?`,
      followUps:
        monthSummary.income === 0
          ? ['Hold 1 EMI & pay double on another?', 'How to finish a long loan faster?']
          : DEFAULT_AI_PROMPTS.slice(0, 3),
    };
  }

  if (/^(thanks|thank\s*you|thx|ok|okay|cool|nice|great)$/i.test(cleanWord)) {
    return {
      text: `Anytime! Let me know if you want to run another EMI payoff simulation, check late penalty risks, or review your 50/30/20 spending split.`,
      followUps: DEFAULT_AI_PROMPTS.slice(0, 3),
    };
  }

  // 1. "Hold one EMI & pay double another" / Rollover / Double / Snowball vs Avalanche
  if (
    q.includes('hold') ||
    q.includes('skip') ||
    q.includes('pause') ||
    q.includes('double') ||
    q.includes('2x') ||
    q.includes('rollover') ||
    q.includes('cascade') ||
    q.includes('snowball') ||
    q.includes('avalanche')
  ) {
    if (emiPlan.rolloverCascade) {
      const r = emiPlan.rolloverCascade;
      const doubleSim = simulateSmartEmiPayoff(
        r.doubleTargetLoan,
        calculateEmiSummary(r.doubleTargetLoan, today).monthlyEmi,
        0
      );
      return {
        text:
          `Important rule first: never skip or "hold" an active EMI informally without bank approval—that triggers late penalties and hurts your credit score.\n\n` +
          `Here is the SAFE way to "Hold 1 & Double Another" with your real loans:\n` +
          `1. Keep paying the standard minimum on ${r.closeFirstLoan.name} (${r.monthsUntilRollover} mo left) — or foreclose its ${formatCurrency(calculateEmiSummary(r.closeFirstLoan, today).remainingBalance, currency)} balance first.\n` +
          `2. The moment ${r.closeFirstLoan.name} ends, roll 100% of its freed ${formatCurrency(r.freedMonthlyEmi, currency)}/mo straight onto ${r.doubleTargetLoan.name} (${r.doubleTargetLoan.annualInterestRate}% p.a.).\n` +
          `3. If you pay full 2x EMI right now on ${r.doubleTargetLoan.name}, you save ${formatCurrency(doubleSim.interestSaved, currency)} and cut ${doubleSim.monthsSaved} months!`,
        highlights: [
          { label: 'Rollover Savings', value: formatCurrency(r.targetInterestSaved, currency), tone: 'green' },
          { label: 'Rollover Cut', value: `${r.targetMonthsSaved} mo`, tone: 'gold' },
          { label: 'Full 2x Saves', value: formatCurrency(doubleSim.interestSaved, currency), tone: 'green' },
        ],
        followUps: [
          `Simulate +5,000 extra on ${r.doubleTargetLoan.name}`,
          'How to finish a long loan faster?',
          'Next EMI due dates & penalties',
        ],
        action: { label: 'Open EMI Simulator', kind: 'navigate', tab: 'emis' },
      };
    }

    if (topTarget) {
      const sum = calculateEmiSummary(topTarget, today);
      const doubleSim = simulateSmartEmiPayoff(topTarget, sum.monthlyEmi, 0);
      return {
        text:
          `Never skip a live EMI without lender approval (it causes late fees and CIBIL damage). Instead, keep any low-rate or 0% EMI at minimum auto-debit, cut discretionary wants, and pay 2x on ${topTarget.name} (${topTarget.annualInterestRate}% p.a.).\n\n` +
          `Paying 2x (${formatCurrency(sum.monthlyEmi * 2, currency)}/mo) on ${topTarget.name} eliminates ${formatCurrency(doubleSim.interestSaved, currency)} in interest and finishes ${doubleSim.monthsSaved} months early!`,
        highlights: [
          { label: '2x Monthly Pay', value: formatCurrency(sum.monthlyEmi * 2, currency), tone: 'gold' },
          { label: 'Interest Saved', value: formatCurrency(doubleSim.interestSaved, currency), tone: 'green' },
          { label: 'Time Cut', value: `${doubleSim.monthsSaved} mo`, tone: 'gold' },
        ],
        followUps: ['Simulate +5% yearly step-up', 'What is my safe daily spend?'],
        action: { label: 'Try 2x in EMI Tab', kind: 'navigate', tab: 'emis' },
      };
    }

    return {
      text:
        `The safest way to use the "Hold 1 & Double Another" strategy:\n` +
        `• Never miss/pause an active EMI without formal bank moratorium (late penalties + credit score drop).\n` +
        `• Instead: keep 0% No-Cost or lowest-rate EMIs at minimum, pay off your smallest balance loan first (or trim Wants), then roll 100% of that freed monthly EMI to pay 1.5x–2x on your highest interest rate loan.\n\nAdd your loans in the EMIs tab and I will calculate your exact savings!`,
      followUps: ['How to finish a long loan faster?', 'What is my safe daily spend?'],
      action: { label: 'Go to EMIs Tab', kind: 'navigate', tab: 'emis' },
    };
  }

  // 2. Explicit extra / lump sum simulation (e.g. "pay 5000 extra" or "lump sum 50000")
  const customAmt = extractNumericAmount(q);
  if (
    topTarget &&
    customAmt !== null &&
    (q.includes('extra') ||
      q.includes('prepay') ||
      q.includes('lump') ||
      q.includes('bonus') ||
      q.includes('simulate') ||
      q.includes('pay'))
  ) {
    const isLump = q.includes('lump') || q.includes('once') || q.includes('bonus') || customAmt >= 20000;
    const sim = simulateSmartEmiPayoff(
      topTarget,
      isLump ? 0 : customAmt,
      isLump ? customAmt : 0
    );
    return {
      text:
        `Simulated ${isLump ? 'one-time prepayment' : 'extra monthly payment'} of ${formatCurrency(customAmt, currency)} on ${topTarget.name} (${topTarget.annualInterestRate}% p.a.):\n` +
        `• Remaining tenure drops from ${sim.originalRemainingMonths} mo to ${sim.newRemainingMonths} mo.\n` +
        `• You save ${formatCurrency(sim.interestSaved, currency)} in total future interest!`,
      highlights: [
        { label: 'Interest Saved', value: formatCurrency(sim.interestSaved, currency), tone: 'green' },
        { label: 'Months Cut', value: `${sim.monthsSaved} mo`, tone: 'gold' },
        { label: 'New Tenure', value: `${sim.newRemainingMonths} mo`, tone: 'gold' },
      ],
      followUps: ['Hold 1 EMI & pay double on another?', 'Simulate +5% yearly step-up'],
      action: { label: 'Open EMI Simulator', kind: 'navigate', tab: 'emis' },
    };
  }

  // 3. Long tenure / 19-year / Step-up strategy
  if (
    q.includes('step') ||
    q.includes('year') ||
    q.includes('long') ||
    q.includes('home loan') ||
    q.includes('faster') ||
    q.includes('reduce tenure') ||
    q.includes('tip') ||
    q.includes('emi')
  ) {
    if (topTarget) {
      const step5 = simulateStepUpEmiPayoff(topTarget, 5);
      const step10 = simulateStepUpEmiPayoff(topTarget, 10);
      return {
        text:
          `Best smart moves for ${topTarget.name} (${topTarget.annualInterestRate}% p.a., ${step5.originalRemainingMonths} mo left):\n` +
          `1. +5% Annual Step-Up (on yearly salary raise): cuts ${step5.monthsSaved} months and saves ${formatCurrency(step5.interestSaved, currency)}.\n` +
          `2. +10% Annual Step-Up: cuts ${step10.monthsSaved} months and saves ${formatCurrency(step10.interestSaved, currency)}.\n` +
          `3. Prepay in early years (currently only ${step5.firstMonthPrincipalSharePct}% of your next EMI goes to principal).`,
        highlights: [
          { label: '+5%/yr Saves', value: formatCurrency(step5.interestSaved, currency), tone: 'green' },
          { label: '+5%/yr Cuts', value: `${step5.monthsSaved} mo`, tone: 'gold' },
          { label: '+10%/yr Cuts', value: `${step10.monthsSaved} mo`, tone: 'gold' },
        ],
        followUps: ['Hold 1 EMI & pay double on another?', 'Next EMI due dates & penalties'],
        action: { label: 'Try Step-Up in EMI Tab', kind: 'navigate', tab: 'emis' },
      };
    }

    return {
      text:
        `Top 4 Smart EMI Tips:\n` +
        `1. +5%/yr Salary Step-Up: raising EMI 5% yearly cuts a 19–20 year home loan nearly in half.\n` +
        `2. +1 Extra EMI/year: wipes out peak early-year interest compounding.\n` +
        `3. Avalanche Priority: attack highest % p.a. rate first, never prepay 0% No-Cost EMIs.\n` +
        `4. 35% Cap + 3-Day Buffer: keep total EMIs <= 35% of salary and auto-debit 3 days after payday.`,
      followUps: ['Hold 1 EMI & pay double on another?', 'What is my safe daily spend?'],
      action: { label: 'Add Your First EMI', kind: 'navigate', tab: 'emis' },
    };
  }

  // 4. Overdue, due dates & late penalties
  if (q.includes('due') || q.includes('late') || q.includes('penalty') || q.includes('overdue') || q.includes('date')) {
    if (activeEmis.length === 0) {
      return {
        text: 'You have no active EMIs logged right now. Add an EMI with its Next Payment Date and Late Penalty rules in the EMIs tab to track due countdowns automatically.',
        followUps: ['Hold 1 EMI & pay double on another?', 'What is my safe daily spend?'],
        action: { label: 'Open EMIs Tab', kind: 'navigate', tab: 'emis' },
      };
    }
    const next = emiStats.nextUpcomingDue;
    return {
      text:
        (emiStats.overdueCount > 0
          ? `Heads up: ${emiStats.overdueCount} EMI is currently overdue with ${formatCurrency(emiStats.totalLatePenalty, currency)} in estimated late penalty.\n`
          : `All ${activeEmis.length} active EMIs are on track.\n`) +
        (next
          ? `Next payment: ${next.name} on ${next.dueDateISO} for ${formatCurrency(next.totalWithPenalty, currency)}.`
          : ''),
      highlights: [
        { label: 'Active EMIs', value: `${activeEmis.length}`, tone: 'gold' },
        {
          label: 'Overdue',
          value: `${emiStats.overdueCount}`,
          tone: emiStats.overdueCount > 0 ? 'red' : 'green',
        },
        {
          label: 'Late Penalty',
          value: formatCurrency(emiStats.totalLatePenalty, currency),
          tone: emiStats.totalLatePenalty > 0 ? 'red' : 'green',
        },
      ],
      followUps: ['Hold 1 EMI & pay double on another?', 'How to finish a long loan faster?'],
      action: { label: 'View Due Dates', kind: 'navigate', tab: 'emis' },
    };
  }

  // 5. Salary, safe daily spend, budget & spending breakdown
  if (
    q.includes('salary') ||
    q.includes('spend') ||
    q.includes('safe') ||
    q.includes('budget') ||
    q.includes('save') ||
    q.includes('today') ||
    q.includes('category') ||
    q.includes('where')
  ) {
    if (monthSummary.income <= 0) {
      return {
        text: `You haven't logged this month's salary yet (${formatCurrency(monthSummary.expense, currency)} spent so far). Add your salary so I can calculate your 50/30/20 allocation and safe daily spend limit.`,
        followUps: ['How to finish a long loan faster?', 'How does XTrack AI protect privacy?'],
        action: { label: 'Add Monthly Salary', kind: 'add_salary' },
      };
    }

    const topCat = slices[0];
    return {
      text:
        `Monthly Salary & Spend Snapshot:\n` +
        `• Income: ${formatCurrency(monthSummary.income, currency)} | Spent: ${formatCurrency(monthSummary.expense, currency)}\n` +
        `• 50/30/20 Split: ${salaryAnalysis.needsPct.toFixed(0)}% Needs · ${salaryAnalysis.wantsPct.toFixed(0)}% Wants · ${salaryAnalysis.savingsPct.toFixed(0)}% Saved\n` +
        (topCat
          ? `• Highest spend category: ${topCat.category.name} (${formatCurrency(topCat.total, currency)}).\n`
          : '') +
        (salaryAnalysis.daysLeftInMonth > 0
          ? `To hit your 20% savings target, keep daily variable spending within ${formatCurrency(salaryAnalysis.safeDailySpend, currency)}/day for the next ${salaryAnalysis.daysLeftInMonth} day(s).`
          : ''),
      highlights: [
        { label: 'Left This Month', value: formatCurrency(monthSummary.net, currency), tone: monthSummary.net >= 0 ? 'green' : 'red' },
        { label: 'Safe Daily Limit', value: `${formatCurrency(salaryAnalysis.safeDailySpend, currency)}/d`, tone: 'gold' },
        { label: 'Savings Rate', value: `${salaryAnalysis.savingsPct.toFixed(0)}%`, tone: salaryAnalysis.savingsPct >= 20 ? 'green' : 'gold' },
      ],
      followUps: ['Hold 1 EMI & pay double on another?', 'How to finish a long loan faster?'],
      action: { label: 'Open Insights & Charts', kind: 'navigate', tab: 'analytics' },
    };
  }

  // 6. Privacy / Offline / Cloud AI questions
  if (q.includes('offline') || q.includes('cloud') || q.includes('gpt') || q.includes('gemini') || q.includes('privacy') || q.includes('api')) {
    return {
      text:
        `XTrack AI runs 100% on-device inside your encrypted vault:\n` +
        `• Zero internet needed and $0 subscription or token fees.\n` +
        `• Your salary, transactions, and EMI balances never leave your phone.\n` +
        `• Need external GPT/Gemini chat later? We can optionally connect a secure backend proxy without hardcoding keys in the app.`,
      highlights: [
        { label: 'Cost', value: '$0 Forever', tone: 'green' },
        { label: 'Privacy', value: 'On-Device', tone: 'gold' },
      ],
      followUps: ['What is my safe daily spend?', 'Hold 1 EMI & pay double on another?'],
    };
  }

  // 7. General smart overview fallback
  return {
    text:
      `Here is your instant XTrack AI summary:\n` +
      `• Month Net: ${formatCurrency(monthSummary.net, currency)} (Income ${formatCurrency(monthSummary.income, currency)}, Spent ${formatCurrency(monthSummary.expense, currency)})\n` +
      `• Active EMIs: ${emiStats.activeCount} (${formatCurrency(emiStats.totalMonthlyEmi, currency)}/mo)\n` +
      `Ask me things like "Hold 1 EMI & pay double on another?", "Simulate +5,000 extra", or "What is my safe daily spend?"`,
    highlights: [
      { label: 'Left This Month', value: formatCurrency(monthSummary.net, currency), tone: monthSummary.net >= 0 ? 'green' : 'red' },
      { label: 'Monthly EMIs', value: formatCurrency(emiStats.totalMonthlyEmi, currency), tone: 'gold' },
    ],
    followUps: DEFAULT_AI_PROMPTS.slice(0, 3),
  };
}
