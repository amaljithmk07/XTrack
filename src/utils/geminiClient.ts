import { AI_CHAT_ENDPOINT } from '../constants/links';
import { AppData } from '../types/expense';
import { analyzeSalaryAndSpend } from './advisor';
import { AiCoachReplyPayload, generateAiCoachReply } from './aiCoach';
import {
  buildSmartEmiPlan,
  calculateAggregateEmiStats,
  calculateEmiSummary,
  simulateStepUpEmiPayoff,
} from './emi';
import { calculateCategoryBreakdown, calculateMonthlySummary } from './finance';
import { formatCurrency } from './format';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

export interface AiCoachResult extends AiCoachReplyPayload {
  provider: 'gemini' | 'local';
  fallbackReason?: string;
}

/**
 * Summarizes the user's live month cashflow, categories, and EMIs into a compact
 * grounded context prompt so Gemini answers using exact vault numbers.
 */
export function buildVaultContextSummary(
  data: AppData,
  monthKey: string,
  today = new Date()
): string {
  const currency = data.settings.currency;
  const summary = calculateMonthlySummary(data.transactions, monthKey, today);
  const salary = analyzeSalaryAndSpend(
    data.transactions,
    data.categories,
    monthKey,
    currency,
    today,
    data.emis
  );
  const emiStats = calculateAggregateEmiStats(data.emis, today);
  const emiPlan = buildSmartEmiPlan(data.emis, summary.income, currency);
  const topCats = calculateCategoryBreakdown(
    data.transactions,
    data.categories,
    monthKey,
    'expense'
  )
    .slice(0, 5)
    .map((s) => `${s.category.name}: ${formatCurrency(s.total, currency)} (${s.percentage.toFixed(0)}%)`);

  const activeEmis = data.emis
    .map((emi) => ({ emi, sum: calculateEmiSummary(emi, today) }))
    .filter((x) => !x.sum.isCompleted)
    .map(({ emi, sum }) => {
      const step5 = simulateStepUpEmiPayoff(emi, 5);
      return (
        `- ${emi.name}: EMI ${formatCurrency(sum.monthlyEmi, currency)}/mo, ` +
        `rate ${emi.annualInterestRate}% p.a., ` +
        `balance ${formatCurrency(sum.remainingBalance, currency)}, ` +
        `${sum.remainingInstallments}/${emi.tenureMonths} mo left, ` +
        `nextDue ${sum.nextDueDateISO ?? 'n/a'}` +
        (sum.isOverdue ? ` (OVERDUE ${sum.overdueDays}d, penalty ${formatCurrency(sum.estimatedLatePenalty, currency)})` : '') +
        `, +5%/yr step-up saves ${formatCurrency(step5.interestSaved, currency)} & ${step5.monthsSaved} mo`
      );
    });

  const rolloverLine = emiPlan.rolloverCascade
    ? `Rollover ("Close 1 -> Double Another"): finish ${emiPlan.rolloverCascade.closeFirstLoan.name} (${emiPlan.rolloverCascade.monthsUntilRollover} mo), roll ${formatCurrency(emiPlan.rolloverCascade.freedMonthlyEmi, currency)}/mo into ${emiPlan.rolloverCascade.doubleTargetLoan.name} -> saves ${formatCurrency(emiPlan.rolloverCascade.targetInterestSaved, currency)} & cuts ${emiPlan.rolloverCascade.targetMonthsSaved} mo.`
    : 'Rollover: fewer than 2 qualifying EMIs.';

  return [
    `Currency: ${currency}, Selected Month: ${monthKey}`,
    `Month Cashflow: Income=${formatCurrency(summary.income, currency)}, Expense=${formatCurrency(summary.expense, currency)}, Left=${formatCurrency(summary.net, currency)}`,
    `50/30/20 Split: Needs ${salary.needsPct.toFixed(0)}%, Wants ${salary.wantsPct.toFixed(0)}%, Saved ${salary.savingsPct.toFixed(0)}%, SafeDailySpend=${formatCurrency(salary.safeDailySpend, currency)} (${salary.daysLeftInMonth}d left)`,
    `Top Expense Categories: ${topCats.length > 0 ? topCats.join('; ') : 'None yet'}`,
    `Total Monthly EMIs: ${formatCurrency(emiStats.totalMonthlyEmi, currency)}/mo across ${emiStats.activeCount} active loan(s), Overdue=${emiStats.overdueCount}, PendingPenalty=${formatCurrency(emiStats.totalLatePenalty, currency)}`,
    activeEmis.length > 0 ? `Active Loans:\n${activeEmis.join('\n')}` : 'Active Loans: None logged yet',
    rolloverLine,
  ].join('\n');
}

interface ProxyChatResponse {
  text?: string;
  model?: string;
  error?: string;
}

/**
 * Calls XTrack's secure Vercel /api/chat proxy (backed by Google Gemini) grounded in
 * the user's live vault metrics, falling back quietly to on-device calculations when offline.
 */
export async function askAiCoachWithLiveGemini(params: {
  question: string;
  history: { role: 'user' | 'assistant'; text: string }[];
  data: AppData;
  monthKey: string;
  endpointUrl?: string;
  today?: Date;
  timeoutMs?: number;
}): Promise<AiCoachResult> {
  const {
    question,
    history,
    data,
    monthKey,
    endpointUrl = AI_CHAT_ENDPOINT,
    today = new Date(),
    timeoutMs = 15000,
  } = params;

  const localFallback = generateAiCoachReply(question, data, monthKey, today);

  if (typeof fetch !== 'function') {
    return {
      provider: 'local',
      fallbackReason: 'Offline mode — showing on-device calculation.',
      ...localFallback,
    };
  }

  const vaultContext = buildVaultContextSummary(data, monthKey, today);
  const systemPrompt =
    `You are XTrack AI Coach, a crisp, practical Indian personal-finance and loan/EMI advisor inside a Black & Gold mobile app.\n` +
    `Rules:\n` +
    `1. Reply naturally, clearly, and concisely using real numbers from the user's live vault below.\n` +
    `2. NEVER advise skipping or defaulting on an active EMI informally (warn about late fees and CIBIL impact); explain safe rollover/double-up strategies instead.\n` +
    `3. Use the user's currency (${data.settings.currency}) and do not invent figures not derivable from their vault.\n\n` +
    `LIVE VAULT SNAPSHOT:\n${vaultContext}`;

  const recentTurns = history
    .filter((h) => h.text.trim().length > 0)
    .slice(-8)
    .map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.text }],
    }));

  const contents = [
    ...recentTurns,
    { role: 'user', parts: [{ text: question.trim() }] },
  ];

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetch(endpointUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemPrompt, contents }),
      signal: controller?.signal,
    });

    const json = (await response.json().catch(() => null)) as ProxyChatResponse | null;
    if (!response.ok || !json?.text?.trim()) {
      return {
        provider: 'local',
        fallbackReason: json?.error
          ? `AI cloud busy (${json.error}) — showing offline calculation.`
          : 'Offline or AI unavailable — showing on-device calculation.',
        ...localFallback,
      };
    }

    return {
      provider: 'gemini',
      text: json.text.trim(),
      highlights: localFallback.highlights,
      followUps: localFallback.followUps,
      action: localFallback.action,
    };
  } catch {
    return {
      provider: 'local',
      fallbackReason: 'Offline — showing on-device calculation.',
      ...localFallback,
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
