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

export const GEMINI_MODEL = 'gemini-2.5-flash';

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

interface GeminiResponseJson {
  candidates?: {
    content?: {
      parts?: { text?: string }[];
    };
  }[];
  error?: {
    message?: string;
    status?: string;
  };
}

/**
 * Calls Google Gemini (if a BYOK key is saved and online), grounded in the user's live
 * vault metrics, and automatically falls back to the offline math coach on missing key/error.
 */
export async function askAiCoachWithOptionalGemini(params: {
  question: string;
  history: { role: 'user' | 'assistant'; text: string }[];
  data: AppData;
  monthKey: string;
  apiKey?: string | null;
  today?: Date;
  timeoutMs?: number;
}): Promise<AiCoachResult> {
  const {
    question,
    history,
    data,
    monthKey,
    apiKey: rawKey,
    today = new Date(),
    timeoutMs = 15000,
  } = params;

  const localFallback = generateAiCoachReply(question, data, monthKey, today);
  const apiKey = rawKey?.trim() ?? '';

  if (!apiKey) {
    return {
      provider: 'local',
      ...localFallback,
    };
  }

  if (typeof fetch !== 'function') {
    return {
      provider: 'local',
      fallbackReason: 'Network unavailable — showing offline calculation.',
      ...localFallback,
    };
  }

  const vaultContext = buildVaultContextSummary(data, monthKey, today);
  const systemPrompt =
    `You are XTrack AI Coach, a crisp, practical Indian personal-finance and loan/EMI advisor inside a Black & Gold mobile app.\n` +
    `Rules:\n` +
    `1. Answer concisely in clear bullet points with real numbers from the user's live vault below.\n` +
    `2. NEVER advise defaulting or skipping an active EMI informally (warn about late fees and CIBIL impact); explain safe rollover/double-up strategies instead.\n` +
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
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents,
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 650,
        },
      }),
      signal: controller?.signal,
    });

    const json = (await response.json().catch(() => null)) as GeminiResponseJson | null;
    if (!response.ok) {
      const apiMsg = json?.error?.message;
      const reason =
        response.status === 400 || response.status === 401 || response.status === 403
          ? 'Gemini API key was rejected — showing offline calculation.'
          : response.status === 429
          ? 'Gemini free quota hit rate limit — showing offline calculation.'
          : apiMsg
          ? `Gemini unavailable (${apiMsg}) — showing offline calculation.`
          : 'Gemini request failed — showing offline calculation.';
      return {
        provider: 'local',
        fallbackReason: reason,
        ...localFallback,
      };
    }

    const replyText = json?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim();

    if (!replyText) {
      return {
        provider: 'local',
        fallbackReason: 'Gemini returned an empty response — showing offline calculation.',
        ...localFallback,
      };
    }

    return {
      provider: 'gemini',
      text: replyText,
      highlights: localFallback.highlights,
      followUps: localFallback.followUps,
      action: localFallback.action,
    };
  } catch {
    return {
      provider: 'local',
      fallbackReason: 'Offline or timed out — showing on-device calculation.',
      ...localFallback,
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
