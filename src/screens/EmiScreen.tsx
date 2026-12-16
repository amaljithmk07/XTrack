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

export const EmiScreen: React.FC = () => {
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
    confirmAction(
      'Mark EMI Paid',
      `Mark installment ${emi.paidInstallments + 1}/${emi.tenureMonths} for "${emi.name}" (${formatCurrency(sum.monthlyEmi, currency)}) as paid and log it in today's expenses?`,
      () => {
        payNextEmiInstallment(emi.id, true);
        notifyMessage(
          'EMI Logged',
          `Recorded ${formatCurrency(sum.monthlyEmi, currency)} for ${emi.name}.`
        );
      },
      'Mark Paid'
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* EMI Summary Hero */}
        <View
          style={[
            styles.heroCard,
            { backgroundColor: theme.heroBg, borderColor: theme.heroBorder },
          ]}
        >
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

          <View
            style={[
              styles.statsRow,
              { backgroundColor: 'rgba(255,255,255,0.03)', borderColor: theme.border },
            ]}
          >
            <View style={styles.statBox}>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Principal Left</Text>
              <Text style={[styles.statVal, { color: theme.heroText }]}>
                {formatCurrency(stats.totalRemainingPrincipal, currency)}
              </Text>
            </View>
            <View style={[styles.dividerV, { backgroundColor: theme.borderGold }]} />
            <View style={styles.statBox}>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Interest Left</Text>
              <Text style={[styles.statVal, { color: theme.heroText }]}>
                {formatCurrency(stats.totalRemainingInterest, currency)}
              </Text>
            </View>
            <View style={[styles.dividerV, { backgroundColor: theme.borderGold }]} />
            <View style={styles.statBox}>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Avg Rate</Text>
              <Text style={[styles.statVal, { color: theme.primaryBright }]}>
                {stats.weightedAverageRate}%
              </Text>
            </View>
          </View>
        </View>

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
                    </Text>
                    <Text style={[styles.metaText, { color: theme.textMuted }]}>
                      {summary.isCompleted
                        ? 'Completed'
                        : `${formatCurrency(summary.remainingBalance, currency)} left · Due ${summary.nextDueDateISO}`}
                    </Text>
                  </View>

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
                        style={[styles.payBtn, { backgroundColor: theme.primarySoft, borderColor: theme.borderGold }]}
                      >
                        <MaterialCommunityIcons name="check-circle-outline" size={15} color={theme.primaryBright} />
                        <Text style={[styles.payBtnText, { color: theme.primaryBright }]}>
                          Pay EMI #{emi.paidInstallments + 1}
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

        <SmartEmiMovesCard emis={data.emis} monthlyIncome={monthSummary.income} />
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
    borderRadius: 26,
    borderCurve: 'continuous',
    borderWidth: 1,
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
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  heroAmount: {
    fontSize: 30,
    fontWeight: '800',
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
    borderRadius: 14,
    borderWidth: 1,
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
    width: 1,
    height: 30,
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
