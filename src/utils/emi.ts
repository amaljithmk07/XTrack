import { CurrencyCode, EmiLoan, LatePenaltyType } from '../types/expense';
import { addMonthsISO, formatCurrency, isValidDateISO, parseDateISO, toDateISO } from './format';

export interface EmiInstallment {
  monthIndex: number;
  dueDateISO: string;
  emiAmount: number;
  principalComponent: number;
  interestComponent: number;
  remainingBalance: number;
}

export interface EmiSummary {
  monthlyEmi: number;
  totalPayable: number;
  totalInterest: number;
  interestSharePct: number;
  remainingInstallments: number;
  remainingBalance: number;
  remainingInterest: number;
  progressRatio: number;
  nextDueDateISO: string | null;
  daysUntilDue: number | null;
  overdueDays: number;
  isOverdue: boolean;
  inGracePeriod: boolean;
  configuredPenaltyAmount: number;
  estimatedLatePenalty: number;
  totalDueWithPenalty: number;
  isCompleted: boolean;
}

export interface NextDueSummary {
  emiId: string;
  name: string;
  dueDateISO: string;
  amount: number;
  totalWithPenalty: number;
  isOverdue: boolean;
  daysUntilDue: number;
}

export interface AggregateEmiStats {
  activeCount: number;
  completedCount: number;
  totalMonthlyEmi: number;
  totalRemainingPrincipal: number;
  totalRemainingInterest: number;
  weightedAverageRate: number;
  overdueCount: number;
  totalLatePenalty: number;
  nextUpcomingDue: NextDueSummary | null;
}

export function calculateMonthlyEmi(
  principal: number,
  annualInterestRate: number,
  tenureMonths: number
): number {
  if (principal <= 0 || tenureMonths <= 0) return 0;
  if (annualInterestRate <= 0) {
    return Math.round((principal / tenureMonths) * 100) / 100;
  }
  const monthlyRate = annualInterestRate / 12 / 100;
  const factor = Math.pow(1 + monthlyRate, tenureMonths);
  const emi = (principal * monthlyRate * factor) / (factor - 1);
  return Math.round(emi * 100) / 100;
}

function computeDueDateForStep(startDateISO: string, dueDay: number, monthOffset: number): string {
  const shifted = addMonthsISO(startDateISO, monthOffset);
  const [y, m] = shifted.split('-').map(Number);
  const maxDay = new Date(y, m, 0).getDate();
  const clamped = Math.min(Math.max(1, dueDay), maxDay);
  return `${y}-${String(m).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

/**
 * Returns the nearest upcoming due date (YYYY-MM-DD) for a given day of month (1-28).
 */
export function computeUpcomingDueDate(dueDayOfMonth: number, today = new Date()): string {
  const clampedDay = Math.min(Math.max(1, Math.round(dueDayOfMonth) || 5), 28);
  const todayISO = toDateISO(today);
  const offset = today.getDate() <= clampedDay ? 0 : 1;
  return computeDueDateForStep(todayISO, clampedDay, offset);
}

/**
 * Advances an EMI's next due date forward by one billing month.
 */
export function advanceEmiDueDate(currentDueISO: string, dueDayOfMonth: number): string {
  return computeDueDateForStep(currentDueISO, dueDayOfMonth, 1);
}

/**
 * Calculates the penalty charge for a single late EMI based on flat or percentage settings.
 */
export function computeLatePenaltyAmount(
  monthlyEmi: number,
  latePenaltyType: LatePenaltyType = 'flat',
  latePenaltyValue = 0
): number {
  if (!Number.isFinite(latePenaltyValue) || latePenaltyValue <= 0 || monthlyEmi <= 0) {
    return 0;
  }
  if (latePenaltyType === 'percent') {
    return Math.round(((monthlyEmi * latePenaltyValue) / 100) * 100) / 100;
  }
  return Math.round(latePenaltyValue * 100) / 100;
}

export function generateAmortizationSchedule(emi: EmiLoan): EmiInstallment[] {
  const { principal, annualInterestRate, tenureMonths, startDateISO, dueDayOfMonth, paidInstallments, nextDueDateISO } = emi;
  if (principal <= 0 || tenureMonths <= 0) return [];

  const monthlyRate = annualInterestRate > 0 ? annualInterestRate / 12 / 100 : 0;
  const baseEmi = calculateMonthlyEmi(principal, annualInterestRate, tenureMonths);
  const paid = Math.min(Math.max(0, paidInstallments), tenureMonths);
  const hasExplicitNextDue = Boolean(nextDueDateISO && isValidDateISO(nextDueDateISO));

  const schedule: EmiInstallment[] = [];
  let balance = principal;

  for (let i = 1; i <= tenureMonths; i++) {
    const interest = Math.round(balance * monthlyRate * 100) / 100;
    let principalPart = Math.round((baseEmi - interest) * 100) / 100;

    if (i === tenureMonths || principalPart > balance) {
      principalPart = Math.round(balance * 100) / 100;
    }

    const installmentAmount = Math.round((principalPart + interest) * 100) / 100;
    balance = Math.max(0, Math.round((balance - principalPart) * 100) / 100);

    const dueDateISO =
      hasExplicitNextDue && i > paid && nextDueDateISO
        ? computeDueDateForStep(nextDueDateISO, dueDayOfMonth, i - (paid + 1))
        : computeDueDateForStep(startDateISO, dueDayOfMonth, i - 1);

    schedule.push({
      monthIndex: i,
      dueDateISO,
      emiAmount: installmentAmount,
      principalComponent: principalPart,
      interestComponent: interest,
      remainingBalance: balance,
    });
  }

  return schedule;
}

export function calculateEmiSummary(emi: EmiLoan, today = new Date()): EmiSummary {
  const schedule = generateAmortizationSchedule(emi);
  const paid = Math.min(Math.max(0, emi.paidInstallments), emi.tenureMonths);

  const totalPayable =
    Math.round(schedule.reduce((acc, row) => acc + row.emiAmount, 0) * 100) / 100;
  const totalInterest = Math.max(0, Math.round((totalPayable - emi.principal) * 100) / 100);
  const monthlyEmi = schedule[0]?.emiAmount ?? 0;

  const remainingRows = schedule.slice(paid);
  const remainingBalance =
    paid === 0
      ? emi.principal
      : schedule[paid - 1]?.remainingBalance ?? 0;
  const remainingInterest =
    Math.round(remainingRows.reduce((acc, row) => acc + row.interestComponent, 0) * 100) / 100;

  const remainingInstallments = Math.max(0, emi.tenureMonths - paid);
  const isCompleted = remainingInstallments === 0;
  const nextDueDateISO = isCompleted
    ? null
    : emi.nextDueDateISO && isValidDateISO(emi.nextDueDateISO)
    ? emi.nextDueDateISO
    : remainingRows[0]?.dueDateISO ?? null;

  let daysUntilDue: number | null = null;
  if (nextDueDateISO && isValidDateISO(nextDueDateISO)) {
    const dueDt = parseDateISO(nextDueDateISO);
    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    daysUntilDue = Math.round((dueDt.getTime() - todayMidnight.getTime()) / 86400000);
  }

  const overdueDays = daysUntilDue !== null && daysUntilDue < 0 ? -daysUntilDue : 0;
  const isOverdue = overdueDays > 0;
  const graceDays = Math.max(0, emi.graceDays ?? 0);
  const inGracePeriod = isOverdue && overdueDays <= graceDays;
  const configuredPenaltyAmount = computeLatePenaltyAmount(
    monthlyEmi,
    emi.latePenaltyType ?? 'flat',
    emi.latePenaltyValue ?? 0
  );
  const estimatedLatePenalty =
    isOverdue && overdueDays > graceDays ? configuredPenaltyAmount : 0;
  const totalDueWithPenalty = Math.round((monthlyEmi + estimatedLatePenalty) * 100) / 100;

  return {
    monthlyEmi,
    totalPayable,
    totalInterest,
    interestSharePct: totalPayable > 0 ? (totalInterest / totalPayable) * 100 : 0,
    remainingInstallments,
    remainingBalance,
    remainingInterest,
    progressRatio: emi.tenureMonths > 0 ? paid / emi.tenureMonths : 1,
    nextDueDateISO,
    daysUntilDue,
    overdueDays,
    isOverdue,
    inGracePeriod,
    configuredPenaltyAmount,
    estimatedLatePenalty,
    totalDueWithPenalty,
    isCompleted,
  };
}

export function calculateAggregateEmiStats(
  emis: EmiLoan[],
  today = new Date()
): AggregateEmiStats {
  let activeCount = 0;
  let completedCount = 0;
  let totalMonthlyEmi = 0;
  let totalRemainingPrincipal = 0;
  let totalRemainingInterest = 0;
  let weightedRateNumerator = 0;
  let overdueCount = 0;
  let totalLatePenalty = 0;
  let nextUpcomingDue: NextDueSummary | null = null;

  for (const emi of emis) {
    const summary = calculateEmiSummary(emi, today);
    if (summary.isCompleted) {
      completedCount += 1;
      continue;
    }
    activeCount += 1;
    totalMonthlyEmi += summary.monthlyEmi;
    totalRemainingPrincipal += summary.remainingBalance;
    totalRemainingInterest += summary.remainingInterest;
    weightedRateNumerator += summary.remainingBalance * emi.annualInterestRate;
    if (summary.isOverdue) {
      overdueCount += 1;
      totalLatePenalty += summary.estimatedLatePenalty;
    }
    if (summary.nextDueDateISO && summary.daysUntilDue !== null) {
      if (
        !nextUpcomingDue ||
        summary.nextDueDateISO < nextUpcomingDue.dueDateISO
      ) {
        nextUpcomingDue = {
          emiId: emi.id,
          name: emi.name,
          dueDateISO: summary.nextDueDateISO,
          amount: summary.monthlyEmi,
          totalWithPenalty: summary.totalDueWithPenalty,
          isOverdue: summary.isOverdue,
          daysUntilDue: summary.daysUntilDue,
        };
      }
    }
  }

  return {
    activeCount,
    completedCount,
    totalMonthlyEmi: Math.round(totalMonthlyEmi * 100) / 100,
    totalRemainingPrincipal: Math.round(totalRemainingPrincipal * 100) / 100,
    totalRemainingInterest: Math.round(totalRemainingInterest * 100) / 100,
    weightedAverageRate:
      totalRemainingPrincipal > 0
        ? Math.round((weightedRateNumerator / totalRemainingPrincipal) * 100) / 100
        : 0,
    overdueCount,
    totalLatePenalty: Math.round(totalLatePenalty * 100) / 100,
    nextUpcomingDue,
  };
}

export interface EmiPrepaymentSimulation {
  originalRemainingMonths: number;
  newRemainingMonths: number;
  monthsSaved: number;
  originalRemainingInterest: number;
  newRemainingInterest: number;
  interestSaved: number;
  firstMonthPrincipalSharePct: number;
}

/**
 * Simulates reducing-balance payoff from the loan's current remaining balance
 * when adding an extra monthly principal payment and/or an immediate lump sum.
 */
export function simulateSmartEmiPayoff(
  emi: EmiLoan,
  extraMonthly: number = 0,
  lumpSumNow: number = 0
): EmiPrepaymentSimulation {
  const summary = calculateEmiSummary(emi);
  const origMonths = summary.remainingInstallments;
  const origInterest = summary.remainingInterest;

  if (summary.isCompleted || summary.remainingBalance <= 0 || origMonths <= 0) {
    return {
      originalRemainingMonths: 0,
      newRemainingMonths: 0,
      monthsSaved: 0,
      originalRemainingInterest: 0,
      newRemainingInterest: 0,
      interestSaved: 0,
      firstMonthPrincipalSharePct: 100,
    };
  }

  const safeExtra = Math.max(0, extraMonthly);
  const safeLump = Math.max(0, lumpSumNow);
  const monthlyRate = emi.annualInterestRate > 0 ? emi.annualInterestRate / 12 / 100 : 0;

  const firstMonthInt = summary.remainingBalance * monthlyRate;
  const firstMonthPrin = Math.max(0, summary.monthlyEmi - firstMonthInt);
  const firstMonthPrincipalSharePct =
    summary.monthlyEmi > 0
      ? Math.min(100, Math.max(0, Math.round((firstMonthPrin / summary.monthlyEmi) * 100)))
      : 100;

  if (safeExtra === 0 && safeLump === 0) {
    return {
      originalRemainingMonths: origMonths,
      newRemainingMonths: origMonths,
      monthsSaved: 0,
      originalRemainingInterest: origInterest,
      newRemainingInterest: origInterest,
      interestSaved: 0,
      firstMonthPrincipalSharePct,
    };
  }

  let balance = Math.max(0, Math.round((summary.remainingBalance - safeLump) * 100) / 100);
  if (balance <= 0.01) {
    return {
      originalRemainingMonths: origMonths,
      newRemainingMonths: 0,
      monthsSaved: origMonths,
      originalRemainingInterest: origInterest,
      newRemainingInterest: 0,
      interestSaved: origInterest,
      firstMonthPrincipalSharePct,
    };
  }

  let newMonths = 0;
  let newInterest = 0;
  const maxSteps = Math.max(origMonths + 12, 600);

  while (balance > 0.01 && newMonths < maxSteps) {
    const interest = Math.round(balance * monthlyRate * 100) / 100;
    const desiredPayment = summary.monthlyEmi + safeExtra;
    let principalPart = Math.round((desiredPayment - interest) * 100) / 100;
    if (principalPart <= 0) break;
    if (principalPart > balance) {
      principalPart = balance;
    }

    newInterest += interest;
    balance = Math.max(0, Math.round((balance - principalPart) * 100) / 100);
    newMonths += 1;
  }

  const roundedNewInterest = Math.round(newInterest * 100) / 100;
  return {
    originalRemainingMonths: origMonths,
    newRemainingMonths: newMonths,
    monthsSaved: Math.max(0, origMonths - newMonths),
    originalRemainingInterest: origInterest,
    newRemainingInterest: roundedNewInterest,
    interestSaved: Math.max(0, Math.round((origInterest - roundedNewInterest) * 100) / 100),
    firstMonthPrincipalSharePct,
  };
}

export interface SmartEmiMove {
  id: string;
  badge: string;
  title: string;
  detail: string;
  tone: 'gold' | 'green' | 'amber';
  icon: 'lightning-bolt' | 'trending-down' | 'shield-check-outline' | 'cash-fast' | 'piggy-bank-outline';
}

export interface SmartEmiPlan {
  avalancheTarget: EmiLoan | null;
  snowballTarget: EmiLoan | null;
  allZeroCost: boolean;
  recommendedExtraMonthly: number;
  targetInterestSaved: number;
  targetMonthsSaved: number;
  moves: SmartEmiMove[];
}

/**
 * Generates personalized "Smart EMI Moves" using Avalanche/Snowball payoff ranking
 * and salary headroom without any network calls.
 */
export function buildSmartEmiPlan(
  emis: EmiLoan[],
  monthlyIncome: number,
  currency: CurrencyCode
): SmartEmiPlan {
  const active = emis.filter((e) => !calculateEmiSummary(e).isCompleted);

  if (active.length === 0) {
    return {
      avalancheTarget: null,
      snowballTarget: null,
      allZeroCost: false,
      recommendedExtraMonthly: 0,
      targetInterestSaved: 0,
      targetMonthsSaved: 0,
      moves: [
        {
          id: 'rule-avalanche',
          badge: 'Avalanche',
          title: 'Pay highest interest rate first',
          detail:
            'Always pay minimum on all EMIs, then put every extra rupee into the loan with the highest % p.a. rate.',
          tone: 'gold',
          icon: 'lightning-bolt',
        },
        {
          id: 'rule-one-extra',
          badge: '+1 EMI/Yr',
          title: 'Add 1 extra EMI every year',
          detail:
            'Paying +8.3% extra monthly (or 1 annual bonus prepayment) can cut multi-year loan tenure dramatically.',
          tone: 'green',
          icon: 'trending-down',
        },
        {
          id: 'rule-35-cap',
          badge: '35% Rule',
          title: 'Keep total EMIs under 35% of salary',
          detail:
            'Schedule auto-debits 2-4 days after salary credit and keep total EMIs <= 35% of take-home pay.',
          tone: 'amber',
          icon: 'shield-check-outline',
        },
        {
          id: 'rule-nocost',
          badge: '0% Loans',
          title: 'Never prepay 0% No-Cost EMIs early',
          detail:
            'Keep cash earning 6-7% in liquid savings instead of closing 0% interest EMIs ahead of schedule.',
          tone: 'green',
          icon: 'piggy-bank-outline',
        },
      ],
    };
  }

  const withSummary = active.map((emi) => ({
    emi,
    summary: calculateEmiSummary(emi),
  }));

  const interestBearing = [...withSummary]
    .filter((x) => x.emi.annualInterestRate > 0)
    .sort((a, b) => {
      if (b.emi.annualInterestRate !== a.emi.annualInterestRate) {
        return b.emi.annualInterestRate - a.emi.annualInterestRate;
      }
      return b.summary.remainingBalance - a.summary.remainingBalance;
    });

  const smallestBalance = [...withSummary].sort(
    (a, b) => a.summary.remainingBalance - b.summary.remainingBalance
  )[0];

  const avalancheTarget = interestBearing[0]?.emi ?? null;
  const snowballTarget = smallestBalance?.emi ?? null;
  const allZeroCost = interestBearing.length === 0;

  const moves: SmartEmiMove[] = [];
  let recommendedExtraMonthly = 0;
  let targetInterestSaved = 0;
  let targetMonthsSaved = 0;

  const overdueOrSoon = withSummary.find(
    (x) =>
      x.summary.isOverdue ||
      (x.summary.daysUntilDue !== null &&
        x.summary.daysUntilDue <= 3 &&
        x.summary.configuredPenaltyAmount > 0)
  );
  if (overdueOrSoon) {
    const { emi: urgentEmi, summary: urgentSum } = overdueOrSoon;
    moves.push({
      id: 'smart-avoid-penalty',
      badge: urgentSum.isOverdue
        ? `${urgentSum.overdueDays}d Overdue`
        : `Due ${urgentSum.nextDueDateISO}`,
      title: urgentSum.isOverdue
        ? `Clear ${urgentEmi.name} EMI immediately`
        : `Pay ${urgentEmi.name} before penalty hits`,
      detail: urgentSum.estimatedLatePenalty > 0
        ? `Past due date by ${urgentSum.overdueDays}d—total due is ${formatCurrency(urgentSum.totalDueWithPenalty, currency)} (incl. ${formatCurrency(urgentSum.estimatedLatePenalty, currency)} late penalty). Pay right away to prevent compounding charges.`
        : `Due ${urgentSum.nextDueDateISO}. Paying on time avoids a ${formatCurrency(urgentSum.configuredPenaltyAmount, currency)} late fee and protects your credit score.`,
      tone: 'amber',
      icon: 'shield-check-outline',
    });
  }

  if (avalancheTarget) {
    const targetSum = calculateEmiSummary(avalancheTarget);
    recommendedExtraMonthly = Math.max(500, Math.round(targetSum.monthlyEmi * 0.1));
    const sim = simulateSmartEmiPayoff(avalancheTarget, recommendedExtraMonthly, 0);
    targetInterestSaved = sim.interestSaved;
    targetMonthsSaved = sim.monthsSaved;

    moves.push({
      id: 'smart-avalanche',
      badge: `${avalancheTarget.annualInterestRate}% p.a.`,
      title: `Priority Target: ${avalancheTarget.name}`,
      detail: `Highest rate with ${formatCurrency(targetSum.remainingInterest, currency)} interest left. Adding +${formatCurrency(recommendedExtraMonthly, currency)}/mo (10% step-up) saves ${formatCurrency(sim.interestSaved, currency)} and finishes ${sim.monthsSaved} mo early.`,
      tone: 'gold',
      icon: 'lightning-bolt',
    });

    const oneExtraPerYear = Math.round(targetSum.monthlyEmi / 12);
    const yearlySim = simulateSmartEmiPayoff(avalancheTarget, oneExtraPerYear, 0);
    moves.push({
      id: 'smart-principal-split',
      badge: `${yearlySim.firstMonthPrincipalSharePct}% Principal`,
      title: 'Cut principal early with +1 EMI/year',
      detail: `Only ${yearlySim.firstMonthPrincipalSharePct}% of your next ${avalancheTarget.name} EMI reduces principal. Putting 1 extra EMI/year (~${formatCurrency(oneExtraPerYear, currency)}/mo) saves ${formatCurrency(yearlySim.interestSaved, currency)} in interest.`,
      tone: 'green',
      icon: 'trending-down',
    });
  } else if (allZeroCost && snowballTarget) {
    const sum = calculateEmiSummary(snowballTarget);
    moves.push({
      id: 'smart-zero-cost',
      badge: '0% Arbitrage',
      title: 'Do not prepay 0% No-Cost EMIs',
      detail: `All ${active.length} active EMI(s) charge 0% interest. Keep paying ${formatCurrency(sum.monthlyEmi, currency)} on schedule and park surplus cash in an interest-earning account.`,
      tone: 'green',
      icon: 'piggy-bank-outline',
    });
  }

  if (snowballTarget && snowballTarget.id !== avalancheTarget?.id) {
    const snowSum = calculateEmiSummary(snowballTarget);
    moves.push({
      id: 'smart-snowball',
      badge: `${snowSum.remainingInstallments} mo left`,
      title: `Quick Win: Close ${snowballTarget.name}`,
      detail: `Smallest balance (${formatCurrency(snowSum.remainingBalance, currency)}). Clearing this frees +${formatCurrency(snowSum.monthlyEmi, currency)}/mo to snowball straight into your top-rate loan.`,
      tone: 'gold',
      icon: 'cash-fast',
    });
  }

  const totalMonthlyEmi = withSummary.reduce((acc, x) => acc + x.summary.monthlyEmi, 0);
  if (monthlyIncome > 0) {
    const pct = (totalMonthlyEmi / monthlyIncome) * 100;
    moves.push({
      id: 'smart-salary-timing',
      badge: `${pct.toFixed(0)}% of Pay`,
      title: pct > 35 ? 'Trim EMI ratio below 35% of salary' : 'Align auto-debit 3 days after salary',
      detail:
        pct > 35
          ? `EMIs take ${pct.toFixed(0)}% of this month's income (${formatCurrency(totalMonthlyEmi, currency)}). Pause new loans and direct bonuses to ${avalancheTarget?.name ?? snowballTarget?.name}.`
          : `Healthy ${pct.toFixed(0)}% EMI load (${formatCurrency(totalMonthlyEmi, currency)}/mo). Keep auto-debit 2-4 days after payday to avoid bounce penalties.`,
      tone: pct > 35 ? 'amber' : 'green',
      icon: 'shield-check-outline',
    });
  } else {
    moves.push({
      id: 'smart-salary-missing',
      badge: 'Salary Sync',
      title: 'Log salary to unlock EMI-to-pay ratio',
      detail: `Add this month's salary on Home so XTrack can check your safe 35% EMI ceiling and set auto-debit buffer alerts.`,
      tone: 'amber',
      icon: 'shield-check-outline',
    });
  }

  return {
    avalancheTarget,
    snowballTarget,
    allZeroCost,
    recommendedExtraMonthly,
    targetInterestSaved,
    targetMonthsSaved,
    moves,
  };
}
