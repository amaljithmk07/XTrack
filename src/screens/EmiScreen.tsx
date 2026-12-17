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
import { AnimatedProgressBar, FadeSlideView, ScalePressable } from '../components/Motion';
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
  const primaryTone = theme.isDark ? theme.primaryBright : theme.primary;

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

  const completedCount = useMemo(
    () => data.emis.filter((e) => calculateEmiSummary(e).isCompleted).length,
    [data.emis]
  );
  const activeCount = data.emis.length - completedCount;

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Heading + Add Loan CTA */}
        <View style={styles.topHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.pageTitle, { color: theme.textPrimary }]}>
              EMI tracker
            </Text>
            <Text style={[styles.pageSub, { color: theme.textSecondary }]}>
              {activeCount} active loan{activeCount === 1 ? '' : 's'} ·{' '}
              {formatCurrency(stats.totalMonthlyEmi, currency)} due/mo
            </Text>
          </View>
          <ScalePressable
            onPress={() => {
              setEditingEmi(null);
              setEmiModalOpen(true);
            }}
            style={[styles.addBtn, { backgroundColor: theme.primary }]}
          >
            <MaterialCommunityIcons name="plus" size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add Loan</Text>
          </ScalePressable>
        </View>

        {/* 2x2 EMI Stats Bento */}
        <FadeSlideView delay={50} style={styles.bentoGrid}>
          <View
            style={[
              styles.bentoCell,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.bentoLabel, { color: theme.textSecondary }]}>
              Monthly outflow
            </Text>
            <Text style={[styles.bentoVal, { color: theme.textPrimary }]}>
              {formatCurrency(stats.totalMonthlyEmi, currency)}
            </Text>
            <Text style={[styles.bentoHint, { color: primaryTone }]}>
              {monthSummary.income > 0
                ? `${emiIncomeRatio.toFixed(0)}% of salary`
                : 'Add salary for ratio'}
            </Text>
          </View>

          <View
            style={[
              styles.bentoCell,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.bentoLabel, { color: theme.textSecondary }]}>
              Principal left
            </Text>
            <Text style={[styles.bentoVal, { color: theme.textPrimary }]}>
              {formatCurrency(stats.totalRemainingPrincipal, currency)}
            </Text>
            <Text style={[styles.bentoHint, { color: theme.income }]}>
              {completedCount} of {data.emis.length} completed
            </Text>
          </View>

          <View
            style={[
              styles.bentoCell,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.bentoLabel, { color: theme.textSecondary }]}>
              Interest left
            </Text>
            <Text style={[styles.bentoVal, { color: theme.textPrimary }]}>
              {formatCurrency(stats.totalRemainingInterest, currency)}
            </Text>
            <Text style={[styles.bentoHint, { color: theme.textSecondary }]}>
              Across {activeCount} active
            </Text>
          </View>

          <View
            style={[
              styles.bentoCell,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.bentoLabel, { color: theme.textSecondary }]}>
              Avg rate
            </Text>
            <Text style={[styles.bentoVal, { color: theme.textPrimary }]}>
              {stats.weightedAverageRate}%
            </Text>
            <Text
              numberOfLines={1}
              style={[
                styles.bentoHint,
                { color: stats.overdueCount > 0 ? theme.expense : theme.warning },
              ]}
            >
              {stats.overdueCount > 0
                ? `${stats.overdueCount} overdue`
                : stats.nextUpcomingDue
                ? `Next: ${stats.nextUpcomingDue.dueDateISO}`
                : 'No upcoming dues'}
            </Text>
          </View>
        </FadeSlideView>

        {/* Live Overdue / Penalty Alert */}
        {stats.overdueCount > 0 && (
          <View
            style={[
              styles.alertBanner,
              { backgroundColor: theme.expenseSoft, borderColor: theme.expense },
            ]}
          >
            <MaterialCommunityIcons name="alert-circle-outline" size={18} color={theme.expense} />
            <Text style={[styles.alertText, { color: theme.expense }]}>
              {stats.overdueCount} overdue EMI{stats.overdueCount === 1 ? '' : 's'}
              {stats.totalLatePenalty > 0
                ? ` · Est. late fee +${formatCurrency(stats.totalLatePenalty, currency)}`
                : ''}
            </Text>
          </View>
        )}

        {/* Smart EMI Payoff Lab */}
        <FadeSlideView delay={100}>
          <SmartEmiMovesCard
            emis={data.emis}
            monthlyIncome={monthSummary.income}
            onAskAi={onAskAi}
          />
        </FadeSlideView>

        {/* Active Loans Section */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Active loans ({data.emis.length})
          </Text>
        </View>

        {data.emis.length === 0 ? (
          <Pressable
            onPress={() => {
              setEditingEmi(null);
              setEmiModalOpen(true);
            }}
            style={[
              styles.emptyCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={[styles.emptyIconCircle, { backgroundColor: theme.surfaceVariant }]}>
              <MaterialCommunityIcons name="percent-outline" size={24} color={primaryTone} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              No EMIs added yet
            </Text>
            <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
              Track home loans (up to 40 years), car loans, or no-cost EMIs with interest rate, next due date, and late penalties.
            </Text>
          </Pressable>
        ) : (
          <View style={styles.list}>
            {data.emis.map((emi, idx) => {
              const summary = calculateEmiSummary(emi);
              const remainingCount = Math.max(0, emi.tenureMonths - emi.paidInstallments);

              const statusBadge = summary.isCompleted
                ? { label: 'Paid off', bg: theme.incomeSoft, fg: theme.incomeBadgeText }
                : summary.isOverdue
                ? { label: 'Overdue', bg: theme.expenseSoft, fg: theme.expense }
                : summary.daysUntilDue !== null && summary.daysUntilDue <= 3
                ? { label: 'Due soon', bg: theme.expenseSoft, fg: theme.expense }
                : { label: 'Upcoming', bg: theme.surfaceElevated, fg: theme.textSecondary };

              const tenureNote =
                emi.tenureMonths >= 24
                  ? `${remainingCount} of ${emi.tenureMonths} (${(emi.tenureMonths / 12).toFixed(
                      emi.tenureMonths % 12 === 0 ? 0 : 1
                    )}y)`
                  : `${remainingCount} of ${emi.tenureMonths} left`;

              return (
                <FadeSlideView key={emi.id} delay={130 + idx * 45}>
                <Pressable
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
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.emiName, { color: theme.textPrimary }]}>
                        {emi.name}
                      </Text>
                      <Text style={[styles.emiSub, { color: theme.textSecondary }]}>
                        {emi.lender ? `${emi.lender} · ` : ''}
                        {tenureNote} ·{' '}
                        {emi.annualInterestRate === 0
                          ? '0% No-Cost'
                          : `${emi.annualInterestRate}%`}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: statusBadge.bg }]}>
                      <Text style={[styles.statusBadgeText, { color: statusBadge.fg }]}>
                        {statusBadge.label}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.emiNumbersRow}>
                    <Text style={[styles.emiMonthlyVal, { color: theme.textPrimary }]}>
                      {formatCurrency(summary.monthlyEmi, currency)}/mo
                    </Text>
                    <Text style={[styles.balanceText, { color: theme.textSecondary }]}>
                      {summary.isCompleted
                        ? 'Completed'
                        : `Balance: ${formatCurrency(summary.remainingBalance, currency)}`}
                    </Text>
                  </View>

                  <AnimatedProgressBar
                    progress={summary.progressRatio}
                    trackColor={theme.surfaceElevated}
                    fillColor={summary.isCompleted ? theme.income : theme.primary}
                    height={7}
                    delay={160 + idx * 40}
                  />

                  {!summary.isCompleted && summary.nextDueDateISO && (
                    <View
                      style={[
                        styles.dueStatusPill,
                        {
                          backgroundColor: summary.isOverdue
                            ? summary.inGracePeriod
                              ? theme.warningSoft
                              : theme.expenseSoft
                            : theme.surfaceLow,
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
                          summary.isOverdue ? 'alert-circle-outline' : 'calendar-check-outline'
                        }
                        size={14}
                        color={
                          summary.isOverdue
                            ? summary.inGracePeriod
                              ? theme.warning
                              : theme.expense
                            : primaryTone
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

                  <View style={styles.actionRow}>
                    {!summary.isCompleted && (
                      <ScalePressable
                        containerStyle={{ flex: 1 }}
                        onPress={() => handlePayNext(emi)}
                        style={[
                          styles.payBtn,
                          {
                            backgroundColor:
                              summary.estimatedLatePenalty > 0 ? theme.expense : theme.primary,
                          },
                        ]}
                      >
                        <Text style={styles.payBtnText}>
                          {summary.estimatedLatePenalty > 0
                            ? `Pay #${emi.paidInstallments + 1} (${formatCurrency(
                                summary.totalDueWithPenalty,
                                currency
                              )})`
                            : `Pay EMI #${emi.paidInstallments + 1}`}
                        </Text>
                      </ScalePressable>
                    )}

                    <ScalePressable
                      containerStyle={{ flex: 1 }}
                      onPress={() => setScheduleEmi(emi)}
                      style={[
                        styles.secondaryBtn,
                        { backgroundColor: theme.surfaceLow, borderColor: theme.border },
                      ]}
                    >
                      <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>
                        Schedule
                      </Text>
                    </ScalePressable>

                    <Pressable
                      hitSlop={8}
                      accessibilityLabel={`Delete ${emi.name}`}
                      onPress={() =>
                        confirmAction(
                          'Delete EMI',
                          `Remove "${emi.name}" from EMI tracker?`,
                          () => deleteEmi(emi.id)
                        )
                      }
                      style={[
                        styles.iconDel,
                        { backgroundColor: theme.surfaceLow, borderColor: theme.border },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="trash-can-outline"
                        size={16}
                        color={theme.textSecondary}
                      />
                    </Pressable>
                  </View>
                </Pressable>
                </FadeSlideView>
              );
            })}
          </View>
        )}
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
          <View
            style={[
              styles.scheduleSheet,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <SheetHandle theme={theme} />
            <View style={[styles.scheduleHeader, { borderBottomColor: theme.border }]}>
              <View>
                <Text style={[styles.scheduleTitle, { color: theme.textPrimary }]}>
                  {scheduleEmi?.name} Schedule
                </Text>
                {scheduleEmi && (
                  <Text style={[styles.scheduleSub, { color: theme.textSecondary }]}>
                    {scheduleEmi.annualInterestRate}% p.a. · {scheduleEmi.tenureMonths} months
                  </Text>
                )}
              </View>
              <Pressable onPress={() => setScheduleEmi(null)} hitSlop={8}>
                <MaterialCommunityIcons name="close" size={24} color={theme.textSecondary} />
              </Pressable>
            </View>

            <View style={[styles.tableHeader, { backgroundColor: theme.surfaceLow }]}>
              <Text style={[styles.th, { width: 34, color: theme.textSecondary }]}>#</Text>
              <Text style={[styles.th, { flex: 1, color: theme.textSecondary }]}>Principal</Text>
              <Text style={[styles.th, { flex: 1, color: theme.textSecondary }]}>Interest</Text>
              <Text style={[styles.th, { flex: 1.1, textAlign: 'right', color: theme.textSecondary }]}>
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
                    <Text
                      style={[
                        styles.td,
                        { width: 34, color: isPaid ? theme.income : theme.textSecondary },
                      ]}
                    >
                      {isPaid ? '✓' : row.monthIndex}
                    </Text>
                    <Text style={[styles.td, { flex: 1, color: theme.textPrimary }]}>
                      {formatCurrency(row.principalComponent, currency)}
                    </Text>
                    <Text style={[styles.td, { flex: 1, color: theme.expense }]}>
                      {formatCurrency(row.interestComponent, currency)}
                    </Text>
                    <Text
                      style={[
                        styles.td,
                        { flex: 1.1, textAlign: 'right', color: theme.textSecondary },
                      ]}
                    >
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
    paddingBottom: 112,
    gap: 18,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  pageSub: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  bentoCell: {
    width: '48.3%',
    flexGrow: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  bentoLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  bentoVal: {
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  bentoHint: {
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  alertText: {
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: -6,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  emptyCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 15.5,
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
    borderRadius: 12,
    borderWidth: 1,
    padding: 15,
    gap: 11,
  },
  emiHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  emiName: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  emiSub: {
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  emiNumbersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emiMonthlyVal: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  balanceText: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  dueStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    flexWrap: 'wrap',
  },
  dueStatusText: {
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
    minWidth: 160,
  },
  lateRuleHint: {
    fontSize: 11,
    fontWeight: '500',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 2,
  },
  payBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  iconDel: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  scheduleSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    maxHeight: '86%',
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    overflow: 'hidden',
  },
  scheduleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
    paddingBottom: 30,
  },
  tr: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: 0.6,
  },
  td: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
