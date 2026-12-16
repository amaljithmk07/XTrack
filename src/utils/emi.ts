import { EmiLoan } from '../types/expense';
import { addMonthsISO } from './format';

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
  isCompleted: boolean;
}

export interface AggregateEmiStats {
  activeCount: number;
  completedCount: number;
  totalMonthlyEmi: number;
  totalRemainingPrincipal: number;
  totalRemainingInterest: number;
  weightedAverageRate: number;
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

export function generateAmortizationSchedule(emi: EmiLoan): EmiInstallment[] {
  const { principal, annualInterestRate, tenureMonths, startDateISO, dueDayOfMonth } = emi;
  if (principal <= 0 || tenureMonths <= 0) return [];

  const monthlyRate = annualInterestRate > 0 ? annualInterestRate / 12 / 100 : 0;
  const baseEmi = calculateMonthlyEmi(principal, annualInterestRate, tenureMonths);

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

    schedule.push({
      monthIndex: i,
      dueDateISO: computeDueDateForStep(startDateISO, dueDayOfMonth, i - 1),
      emiAmount: installmentAmount,
      principalComponent: principalPart,
      interestComponent: interest,
      remainingBalance: balance,
    });
  }

  return schedule;
}

export function calculateEmiSummary(emi: EmiLoan): EmiSummary {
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
  const nextDueDateISO = isCompleted ? null : remainingRows[0]?.dueDateISO ?? null;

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
    isCompleted,
  };
}

export function calculateAggregateEmiStats(emis: EmiLoan[]): AggregateEmiStats {
  let activeCount = 0;
  let completedCount = 0;
  let totalMonthlyEmi = 0;
  let totalRemainingPrincipal = 0;
  let totalRemainingInterest = 0;
  let weightedRateNumerator = 0;

  for (const emi of emis) {
    const summary = calculateEmiSummary(emi);
    if (summary.isCompleted) {
      completedCount += 1;
      continue;
    }
    activeCount += 1;
    totalMonthlyEmi += summary.monthlyEmi;
    totalRemainingPrincipal += summary.remainingBalance;
    totalRemainingInterest += summary.remainingInterest;
    weightedRateNumerator += summary.remainingBalance * emi.annualInterestRate;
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
  };
}
