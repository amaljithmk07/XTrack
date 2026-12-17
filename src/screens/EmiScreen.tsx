import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AddEmiModal } from '../components/AddEmiModal';
import { MetallicCard } from '../components/MetallicCard';
import { SheetHandle } from '../components/SheetHandle';
import { SmartEmiMovesCard } from '../components/SmartEmiMovesCard';
import { useExpenses } from '../context/ExpenseContext';
import { EmiLoan } from '../types/expense';
import { confirmAction, notifyMessage } from '../utils/dialogs';
import {
  calculateAggregateEmiStats,
  calculateEmiSummary,
  generateAmortizationSchedule,
} from '../utils/emi';
import { calculateMonthlySummary } from '../utils/finance';
import { formatCurrency } from '../utils/format';

interface EmiScreenProps {
  onAskAi?: (prompt?: string) => void;
}

export const EmiScreen: React.FC<EmiScreenProps> = ({ onAskAi }) => {
  const { data, selectedMonth, theme, payNextEmiInstallment, deleteEmi } = useExpenses();
  const currency = data.settings.currency;

  const [emiModalOpen, setEmiModalOpen] = useState(false);
  const [editingEmi, setEditingEmi] = useState<EmiLoan | null>(null);
  const [scheduleEmi, setScheduleEmi] = useState<EmiLoan | null>(null);

  const stats = useMemo(() => calculateAggregateEmiStats(data.emis), [data.emis]);
  const monthSummary = useMemo(
    () => calculateMonthlySummary(data.transactions, selectedMonth),
    [data.transactions, selectedMonth]
  );

  const emiIncomeRatio =
    monthSummary.income > 0 ? (stats.totalMonthlyEmi / monthSummary.income) * 100 : 0;

  const scheduleRows = useMemo(
    () => (scheduleEmi ? generateAmortizationSchedule(scheduleEmi) : []),
    [scheduleEmi]
  );

  const handlePayNext = (emi: EmiLoan) => {
    const sum = calculateEmiSummary(emi);
    const hasPenalty = sum.estimatedLatePenalty > 0;
    const message = hasPenalty
      ? `Installment ${emi.paidInstallments + 1}/${emi.tenureMonths} for "${emi.name}" is ${sum.overdueDays} day(s) overdue.\n\nEMI ${formatCurrency(sum.monthlyEmi, currency)} + Late Penalty ${formatCurrency(sum.estimatedLatePenalty, currency)} = ${formatCurrency(sum.totalDueWithPenalty, currency)}. Log this payment now?`
      : `Mark installment ${emi.paidInstallments + 1}/${emi.tenureMonths} for "${emi.name}" (${formatCurrency(sum.monthlyEmi, currency)}) as paid and log it in today's expenses?`;

    confirmAction(
      hasPenalty ? 'Pay Overdue EMI + Penalty' : 'Mark EMI Paid',
      message,
      () => {
        payNextEmiInstallment(emi.id, true);
        notifyMessage(
          'EMI Logged',
          `Recorded ${formatCurrency(sum.totalDueWithPenalty, currency)} for ${emi.name}.`
        );
      },
      hasPenalty ? 'Pay with Penalty' : 'Mark Paid'
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Metallic EMI Summary Hero */}
        <MetallicCard style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View>
              <Text style={[styles.heroLabel, { color: theme.heroSubtle }]}>
                MONTHLY EMI OUTFLOW
              </Text>
              <Text style={[styles.heroAmount, { color: theme.heroText }]}>
                {formatCurrency(stats.totalMonthlyEmi, currency)}
                <Text style={[styles.perMonth, { color: theme.heroSubtle }]}>/mo</Text>
              </Text>
            </View>
            {monthSummary.income > 0 && (
              <View
                style={[
                  styles.ratioPill,
                  {
                    backgroundColor:
                      emiIncomeRatio > 40 ? theme.expenseSoft : theme.incomeSoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.ratioText,
                    { color: emiIncomeRatio > 40 ? theme.expense : theme.income },
                  ]}
                >
                  {emiIncomeRatio.toFixed(0)}% of income
                </Text>
              </View>
            )}
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Principal Left</Text>
              <Text style={[styles.statVal, { color: theme.heroText }]}>
                {formatCurrency(stats.totalRemainingPrincipal, currency)}
              </Text>
            </View>
            <View style={styles.dividerV} />
            <View style={styles.statBox}>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Interest Left</Text>
              <Text style={[styles.statVal, { color: theme.heroText }]}>
                {formatCurrency(stats.totalRemainingInterest, currency)}
              </Text>
            </View>
            <View style={styles.dividerV} />
            <View style={styles.statBox}>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Avg Rate</Text>
              <Text style={[styles.statVal, { color: theme.primaryBright }]}>
                {stats.weightedAverageRate}%
              </Text>
            </View>
          </View>

          {stats.nextUpcomingDue && (
            <View
              style={[
                styles.heroDueStrip,
                {
                  backgroundColor:
                    stats.overdueCount > 0
                      ? theme.expenseSoft
                      : 'rgba(223, 185, 76, 0.12)',
                  borderColor:
                    stats.overdueCount > 0 ? theme.expense : theme.borderGold,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={stats.overdueCount > 0 ? 'alert-circle-outline' : 'calendar-clock-outline'}
                size={15}
                color={stats.overdueCount > 0 ? theme.expense : theme.primaryBright}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.heroDueText,
                  { color: stats.overdueCount > 0 ? theme.expense : theme.heroText },
                ]}
              >
                {stats.overdueCount > 0
                  ? `${stats.overdueCount} Overdue · Next: ${stats.nextUpcomingDue.name} (${stats.nextUpcomingDue.dueDateISO})${stats.totalLatePenalty > 0 ? ` · +${formatCurrency(stats.totalLatePenalty, currency)} penalty` : ''}`
                  : `Next EMI: ${stats.nextUpcomingDue.name} on ${stats.nextUpcomingDue.dueDateISO} (${formatCurrency(stats.nextUpcomingDue.amount, currency)})`}
              </Text>
            </View>
          )}
        </MetallicCard>

        {/* Header Row */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            EMIs & Loans ({data.emis.length})
          </Text>
          <Pressable
            onPress={() => {
              setEditingEmi(null);
              setEmiModalOpen(true);
            }}
            style={[styles.addBtn, { backgroundColor: theme.primary }]}
          >
            <MaterialCommunityIcons name="plus" size={16} color={theme.primaryTextOnGold} />
            <Text style={[styles.addBtnText, { color: theme.primaryTextOnGold }]}>Add EMI</Text>
          </Pressable>
        </View>

        {data.emis.length === 0 ? (
          <Pressable
            onPress={() => {
              setEditingEmi(null);
              setEmiModalOpen(true);
            }}
            style={[
              styles.emptyCard,
              { backgroundColor: theme.surface, borderColor: theme.borderGold },
            ]}
          >
            <View style={[styles.emptyIconCircle, { backgroundColor: theme.primarySoft }]}>
              <MaterialCommunityIcons name="percent-outline" size={26} color={theme.primaryBright} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              No EMIs added yet
            </Text>
            <Text style={[styles.emptySub, { color: theme.textMuted }]}>
              Track home loans, car loans, or no-cost EMIs with interest rate, monthly outflow, and full schedule.
            </Text>
          </Pressable>
        ) : (
          <View style={styles.list}>
            {data.emis.map((emi) => {
              const summary = calculateEmiSummary(emi);
              const fillPct = `${Math.min(100, Math.round(summary.progressRatio * 100))}%` as `${number}%`;

              return (
                <Pressable
                  key={emi.id}
                  onPress={() => {
                    setEditingEmi(emi);
                    setEmiModalOpen(true);
                  }}
                  style={[
                    styles.emiCard,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <View style={styles.emiHeader}>
                    <View style={styles.emiTitleWrap}>
                      <Text style={[styles.emiName, { color: theme.textPrimary }]}>
                        {emi.name}
                      </Text>
                      <Text style={[styles.emiSub, { color: theme.textMuted }]}>
                        {emi.lender ? `${emi.lender} · ` : ''}
                        Principal {formatCurrency(emi.principal, currency)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.rateBadge,
                        {
                          backgroundColor:
                            emi.annualInterestRate === 0
                              ? theme.incomeSoft
                              : emi.annualInterestRate >= 12
                              ? theme.expenseSoft
                              : theme.primarySoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.rateText,
                          {
                            color:
                              emi.annualInterestRate === 0
                                ? theme.income
                                : emi.annualInterestRate >= 12
                                ? theme.expense
                                : theme.primary,
                          },
                        ]}
                      >
                        {emi.annualInterestRate === 0
                          ? '0% No-Cost'
                          : `${emi.annualInterestRate}% p.a.`}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.emiMid}>
                    <View>
                      <Text style={[styles.emiMonthlyLabel, { color: theme.textMuted }]}>
                        Monthly EMI
                      </Text>
                      <Text style={[styles.emiMonthlyVal, { color: theme.textPrimary }]}>
                        {formatCurrency(summary.monthlyEmi, currency)}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.emiMonthlyLabel, { color: theme.textMuted }]}>
                        Total Interest
                      </Text>
                      <Text style={[styles.emiInterestVal, { color: theme.expense }]}>
                        {formatCurrency(summary.totalInterest, currency)}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.track, { backgroundColor: theme.background }]}>
                    <View
                      style={[
                        styles.fill,
                        {
                          width: fillPct,
                          backgroundColor: summary.isCompleted ? theme.income : theme.primary,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.emiMetaRow}>
                    <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                      {emi.paidInstallments} / {emi.tenureMonths} paid
                      {emi.tenureMonths >= 24
                        ? ` (${(emi.tenureMonths / 12).toFixed(emi.tenureMonths % 12 === 0 ? 0 : 1)}y)`
                        : ''}
                    </Text>
                    <Text style={[styles.metaText, { color: theme.textMuted }]}>
                      {summary.isCompleted
                        ? 'Completed'
                        : `${formatCurrency(summary.remainingBalance, currency)} left`}
                    </Text>
                  </View>

                  {!summary.isCompleted && summary.nextDueDateISO && (
                    <View
                      style={[
                        styles.dueStatusPill,
                        {
                          backgroundColor: summary.isOverdue
                            ? summary.inGracePeriod
                              ? theme.warningSoft
                              : theme.expenseSoft
                            : theme.surfaceElevated,
                          borderColor: summary.isOverdue
                            ? summary.inGracePeriod
                              ? theme.warning
                              : theme.expense
                            : theme.border,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={
                          summary.isOverdue
                            ? 'alert-circle-outline'
                            : 'calendar-check-outline'
                        }
                        size={14}
                        color={
                          summary.isOverdue
                            ? summary.inGracePeriod
                              ? theme.warning
                              : theme.expense
                            : theme.primaryBright
                        }
                      />
                      <Text
                        style={[
                          styles.dueStatusText,
                          {
                            color: summary.isOverdue
                              ? summary.inGracePeriod
                                ? theme.warning
                                : theme.expense
                              : theme.textSecondary,
                          },
                        ]}
                      >
                        {summary.isOverdue
                          ? summary.inGracePeriod
                            ? `Grace Period (${summary.overdueDays}d past ${summary.nextDueDateISO})`
                            : `Overdue ${summary.overdueDays}d (Due ${summary.nextDueDateISO})${
                                summary.estimatedLatePenalty > 0
                                  ? ` · +${formatCurrency(summary.estimatedLatePenalty, currency)} penalty`
                                  : ''
                              }`
                          : summary.daysUntilDue === 0
                          ? `Next EMI Due Today (${summary.nextDueDateISO})`
                          : `Next EMI: ${summary.nextDueDateISO} (in ${summary.daysUntilDue}d)`}
                      </Text>
                      {!summary.isOverdue && summary.configuredPenaltyAmount > 0 && (
                        <Text style={[styles.lateRuleHint, { color: theme.textMuted }]}>
                          Late fee {formatCurrency(summary.configuredPenaltyAmount, currency)}
                        </Text>
                      )}
                    </View>
                  )}

                  <View style={[styles.actionRow, { borderTopColor: theme.border }]}>
                    <Pressable
                      onPress={() => setScheduleEmi(emi)}
                      style={[styles.secondaryBtn, { borderColor: theme.border }]}
                    >
                      <MaterialCommunityIcons name="file-document-outline" size={14} color={theme.textSecondary} />
                      <Text style={[styles.secondaryBtnText, { color: theme.textSecondary }]}>
                        Schedule
                      </Text>
                    </Pressable>

                    {!summary.isCompleted && (
                      <Pressable
                        onPress={() => handlePayNext(emi)}
                        style={[
                          styles.payBtn,
                          {
                            backgroundColor:
                              summary.estimatedLatePenalty > 0
                                ? theme.expenseSoft
                                : theme.primarySoft,
                            borderColor:
                              summary.estimatedLatePenalty > 0
                                ? theme.expense
                                : theme.borderGold,
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name="check-circle-outline"
                          size={15}
                          color={
                            summary.estimatedLatePenalty > 0
                              ? theme.expense
                              : theme.primaryBright
                          }
                        />
                        <Text
                          style={[
                            styles.payBtnText,
                            {
                              color:
                                summary.estimatedLatePenalty > 0
                                  ? theme.expense
                                  : theme.primaryBright,
                            },
                          ]}
                        >
                          {summary.estimatedLatePenalty > 0
                            ? `Pay #${emi.paidInstallments + 1} (${formatCurrency(summary.totalDueWithPenalty, currency)})`
                            : `Pay EMI #${emi.paidInstallments + 1}`}
                        </Text>
                      </Pressable>
                    )}

                    <Pressable
                      hitSlop={8}
                      onPress={() =>
                        confirmAction(
                          'Delete EMI',
                          `Remove "${emi.name}" from EMI tracker?`,
                          () => deleteEmi(emi.id)
                        )
                      }
                      style={styles.iconDel}
                    >
                      <MaterialCommunityIcons name="trash-can-outline" size={16} color={theme.textMuted} />
                    </Pressable>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <SmartEmiMovesCard
          emis={data.emis}
          monthlyIncome={monthSummary.income}
          onAskAi={onAskAi}
        />
      </ScrollView>

      <AddEmiModal
        visible={emiModalOpen}
        editingEmi={editingEmi}
        onClose={() => setEmiModalOpen(false)}
      />

      {/* Amortization Schedule Modal */}
      <Modal
        visible={scheduleEmi !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setScheduleEmi(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.scheduleSheet, { backgroundColor: theme.surface, borderColor: theme.glassBorder }]}>
            <SheetHandle theme={theme} />
            <View style={[styles.scheduleHeader, { borderBottomColor: theme.border }]}>
              <View>
                <Text style={[styles.scheduleTitle, { color: theme.textPrimary }]}>
                  {scheduleEmi?.name} Schedule
                </Text>
                {scheduleEmi && (
                  <Text style={[styles.scheduleSub, { color: theme.textMuted }]}>
                    {scheduleEmi.annualInterestRate}% p.a. · {scheduleEmi.tenureMonths} months
                  </Text>
                )}
              </View>
              <Pressable onPress={() => setScheduleEmi(null)} hitSlop={8}>
                <MaterialCommunityIcons name="close" size={24} color={theme.textSecondary} />
              </Pressable>
            </View>

            <View style={[styles.tableHeader, { backgroundColor: theme.background }]}>
              <Text style={[styles.th, { width: 34, color: theme.textMuted }]}>#</Text>
              <Text style={[styles.th, { flex: 1, color: theme.textMuted }]}>Principal</Text>
              <Text style={[styles.th, { flex: 1, color: theme.textMuted }]}>Interest</Text>
              <Text style={[styles.th, { flex: 1.1, textAlign: 'right', color: theme.textMuted }]}>
                Balance
              </Text>
            </View>

            <ScrollView contentContainerStyle={styles.tableBody}>
              {scheduleRows.map((row) => {
                const isPaid = scheduleEmi ? row.monthIndex <= scheduleEmi.paidInstallments : false;
                return (
                  <View
                    key={row.monthIndex}
                    style={[
                      styles.tr,
                      {
                        borderBottomColor: theme.border,
                        opacity: isPaid ? 0.55 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.td, { width: 34, color: isPaid ? theme.income : theme.textSecondary }]}>
                      {isPaid ? '✓' : row.monthIndex}
                    </Text>
                    <Text style={[styles.td, { flex: 1, color: theme.textPrimary }]}>
                      {formatCurrency(row.principalComponent, currency)}
                    </Text>
                    <Text style={[styles.td, { flex: 1, color: theme.expense }]}>
                      {formatCurrency(row.interestComponent, currency)}
                    </Text>
                    <Text style={[styles.td, { flex: 1.1, textAlign: 'right', color: theme.textSecondary }]}>
                      {formatCurrency(row.remainingBalance, currency)}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 116,
    gap: 16,
  },
  heroCard: {
    padding: 20,
    gap: 16,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  heroLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  heroAmount: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.7,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  perMonth: {
    fontSize: 15,
    fontWeight: '600',
  },
  ratioPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  ratioText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
    padding: 12,
  },
  statBox: {
    flex: 1,
    gap: 3,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  statVal: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dividerV: {
    width: StyleSheet.hairlineWidth,
    height: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    opacity: 0.5,
    marginHorizontal: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  list: {
    gap: 12,
  },
  emiCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
    gap: 12,
  },
  emiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  emiTitleWrap: {
    flex: 1,
    gap: 2,
  },
  emiName: {
    fontSize: 16,
    fontWeight: '700',
  },
  emiSub: {
    fontSize: 12,
  },
  rateBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  rateText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emiMid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  emiMonthlyLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  emiMonthlyVal: {
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  emiInterestVal: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
  },
  emiMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  heroDueStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  heroDueText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dueStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
  },
  dueStatusText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  lateRuleHint: {
    fontSize: 10.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  payBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  payBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  iconDel: {
    padding: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  scheduleSheet: {
    maxHeight: '82%',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderCurve: 'continuous',
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  scheduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
    borderBottomWidth: 1,
  },
  scheduleTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  scheduleSub: {
    fontSize: 12,
    marginTop: 2,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  th: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  tableBody: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
  tr: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  td: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
