import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MonthSelector } from '../components/MonthSelector';
import { SalaryCoachCard } from '../components/SalaryCoachCard';
import { TransactionRow } from '../components/TransactionRow';
import { ANDROID_APK_SIZE, ANDROID_APK_URL, ANDROID_APK_VERSION } from '../constants/links';
import { useExpenses } from '../context/ExpenseContext';
import { Transaction } from '../types/expense';
import { analyzeSalaryAndSpend } from '../utils/advisor';
import { confirmAction } from '../utils/dialogs';
import { calculateMonthlySummary, filterTransactions } from '../utils/finance';
import { formatCurrency } from '../utils/format';

interface HomeScreenProps {
  onOpenAdd: () => void;
  onOpenAddSalary: () => void;
  onOpenGuide: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onNavigateTab: (tab: 'transactions' | 'analytics' | 'emis' | 'settings') => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onOpenAdd,
  onOpenAddSalary,
  onOpenGuide,
  onEditTransaction,
  onNavigateTab,
}) => {
  const { data, selectedMonth, theme, deleteTransaction } = useExpenses();
  const currency = data.settings.currency;

  const summary = useMemo(
    () => calculateMonthlySummary(data.transactions, selectedMonth),
    [data.transactions, selectedMonth]
  );

  const salaryAnalysis = useMemo(
    () =>
      analyzeSalaryAndSpend(
        data.transactions,
        data.categories,
        selectedMonth,
        currency,
        new Date(),
        data.emis
      ),
    [data.transactions, data.categories, selectedMonth, currency, data.emis]
  );

  const recentTransactions = useMemo(
    () =>
      filterTransactions(
        data.transactions,
        { monthKey: selectedMonth },
        data.categories
      ).slice(0, 5),
    [data.transactions, selectedMonth, data.categories]
  );

  const categoryMap = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories]
  );

  const hasIncome = data.transactions.some((t) => t.type === 'income');
  const hasExpense = data.transactions.some((t) => t.type === 'expense');
  const hasEmiOrLock = data.emis.length > 0 || data.settings.lockEnabled;
  const showQuickStart = !hasIncome || !hasExpense;

  const overallBudget = data.settings.overallMonthlyBudget;
  const budgetRatio = overallBudget > 0 ? summary.expense / overallBudget : 0;
  const budgetFill = `${Math.min(100, Math.round(budgetRatio * 100))}%` as `${number}%`;
  const budgetColor =
    budgetRatio >= 1 ? theme.expense : budgetRatio >= 0.8 ? theme.warning : theme.primary;

  const handleDelete = (tx: Transaction) => {
    confirmAction(
      'Delete Entry',
      `Remove "${tx.title}" (${formatCurrency(tx.amount, currency)})?`,
      () => deleteTransaction(tx.id)
    );
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <MonthSelector />

      {/* Obsidian & Gold Hero Card */}
      <View
        style={[
          styles.heroCard,
          { backgroundColor: theme.heroBg, borderColor: theme.heroBorder },
        ]}
      >
        <View style={styles.heroTop}>
          <View>
            <Text style={[styles.heroLabel, { color: theme.heroSubtle }]}>
              LEFT THIS MONTH
            </Text>
            <Text style={[styles.heroBalance, { color: theme.heroText }]}>
              {formatCurrency(summary.net, currency, true)}
            </Text>
          </View>
          {salaryAnalysis.daysLeftInMonth > 0 && salaryAnalysis.income > 0 && (
            <View
              style={[
                styles.savingsPill,
                { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
              ]}
            >
              <MaterialCommunityIcons name="speedometer" size={14} color={theme.primaryBright} />
              <Text style={[styles.savingsText, { color: theme.primaryBright }]}>
                {formatCurrency(salaryAnalysis.safeDailySpend, currency)}/day
              </Text>
            </View>
          )}
        </View>

        <View
          style={[
            styles.cashflowRow,
            { backgroundColor: 'rgba(255,255,255,0.03)', borderColor: theme.border },
          ]}
        >
          <View style={styles.cashflowBox}>
            <View style={styles.cashflowHeader}>
              <View style={[styles.arrowDot, { backgroundColor: theme.incomeSoft }]}>
                <MaterialCommunityIcons name="arrow-bottom-left" size={14} color={theme.income} />
              </View>
              <Text style={[styles.cashflowCaption, { color: theme.textSecondary }]}>
                Salary & Income
              </Text>
            </View>
            <Text style={[styles.cashflowAmount, { color: theme.heroText }]}>
              {formatCurrency(summary.income, currency)}
            </Text>
          </View>

          <View style={[styles.dividerV, { backgroundColor: theme.borderGold }]} />

          <View style={styles.cashflowBox}>
            <View style={styles.cashflowHeader}>
              <View style={[styles.arrowDot, { backgroundColor: theme.expenseSoft }]}>
                <MaterialCommunityIcons name="arrow-top-right" size={14} color={theme.expense} />
              </View>
              <Text style={[styles.cashflowCaption, { color: theme.textSecondary }]}>
                Total Spent
              </Text>
            </View>
            <Text style={[styles.cashflowAmount, { color: theme.heroText }]}>
              {formatCurrency(summary.expense, currency)}
            </Text>
          </View>
        </View>

        {overallBudget > 0 && (
          <View style={styles.budgetBox}>
            <View style={styles.budgetHeader}>
              <Text style={[styles.budgetLabel, { color: theme.heroSubtle }]}>
                Monthly Limit
              </Text>
              <Text style={[styles.budgetLabel, { color: theme.heroSubtle }]}>
                {formatCurrency(summary.expense, currency)} / {formatCurrency(overallBudget, currency)}
              </Text>
            </View>
            <View style={[styles.budgetTrack, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
              <View
                style={[
                  styles.budgetFill,
                  { width: budgetFill, backgroundColor: budgetColor },
                ]}
              />
            </View>
          </View>
        )}
      </View>

      {/* Guided Getting Started Flow (shown until salary & first expense are logged) */}
      {showQuickStart && (
        <View
          style={[
            styles.flowCard,
            { backgroundColor: theme.surface, borderColor: theme.borderGold },
          ]}
        >
          <View style={styles.flowHeader}>
            <View style={styles.flowTitleRow}>
              <MaterialCommunityIcons name="compass-outline" size={18} color={theme.primaryBright} />
              <Text style={[styles.flowTitle, { color: theme.textPrimary }]}>
                Getting Started Flow
              </Text>
            </View>
            <Pressable onPress={onOpenGuide}>
              <Text style={[styles.flowLink, { color: theme.primaryBright }]}>
                Full Guide
              </Text>
            </Pressable>
          </View>

          <Pressable
            onPress={onOpenAddSalary}
            style={[
              styles.flowStep,
              {
                backgroundColor: theme.background,
                borderColor: hasIncome ? theme.income : theme.borderGold,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={hasIncome ? 'check-circle' : 'briefcase-outline'}
              size={20}
              color={hasIncome ? theme.income : theme.primaryBright}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.flowStepTitle, { color: theme.textPrimary }]}>
                1. Add Monthly Salary
              </Text>
              <Text style={[styles.flowStepSub, { color: theme.textMuted }]}>
                {hasIncome ? 'Salary logged — daily limit unlocked' : 'Sets your safe daily spend & 50/30/20 baseline'}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={18} color={theme.textMuted} />
          </Pressable>

          <Pressable
            onPress={onOpenAdd}
            style={[
              styles.flowStep,
              {
                backgroundColor: theme.background,
                borderColor: hasExpense ? theme.income : theme.border,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={hasExpense ? 'check-circle' : 'cash-multiple'}
              size={20}
              color={hasExpense ? theme.income : theme.primary}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.flowStepTitle, { color: theme.textPrimary }]}>
                2. Log Daily Expenses
              </Text>
              <Text style={[styles.flowStepSub, { color: theme.textMuted }]}>
                {hasExpense ? 'Expense logged' : 'Track food, bills, shopping, or rent'}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={18} color={theme.textMuted} />
          </Pressable>

          <View style={styles.flowSplitBtns}>
            <Pressable
              onPress={() => onNavigateTab('emis')}
              style={[
                styles.miniFlowBtn,
                { backgroundColor: theme.background, borderColor: theme.border },
              ]}
            >
              <MaterialCommunityIcons name="calendar-clock" size={16} color={theme.primaryBright} />
              <Text style={[styles.miniFlowText, { color: theme.textPrimary }]}>
                Track EMIs
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onNavigateTab('settings')}
              style={[
                styles.miniFlowBtn,
                {
                  backgroundColor: theme.background,
                  borderColor: hasEmiOrLock ? theme.income : theme.border,
                },
              ]}
            >
              <MaterialCommunityIcons name="shield-lock" size={16} color={theme.primaryBright} />
              <Text style={[styles.miniFlowText, { color: theme.textPrimary }]}>
                Lock Vault
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Personalized Salary & Spend Advice */}
      <View style={styles.section}>
        <SalaryCoachCard analysis={salaryAnalysis} compact />
        <Pressable
          onPress={() => onNavigateTab('analytics')}
          style={[
            styles.moreInsightsBtn,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.moreInsightsText, { color: theme.primaryBright }]}>
            Full salary analysis & charts
          </Text>
          <MaterialCommunityIcons name="arrow-right" size={16} color={theme.primaryBright} />
        </Pressable>
      </View>

      {/* Recent Transactions */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Recent Activity
          </Text>
          {recentTransactions.length > 0 && (
            <Pressable onPress={() => onNavigateTab('transactions')}>
              <Text style={[styles.sectionAction, { color: theme.primaryBright }]}>
                See All
              </Text>
            </Pressable>
          )}
        </View>

        {recentTransactions.length === 0 ? (
          <Pressable
            onPress={onOpenAdd}
            style={[
              styles.emptyCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={[styles.emptyIconCircle, { backgroundColor: theme.primarySoft }]}>
              <MaterialCommunityIcons name="plus" size={24} color={theme.primaryBright} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              No entries for this month yet
            </Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              Your latest income and expense entries will appear here.
            </Text>
          </Pressable>
        ) : (
          <View style={styles.txList}>
            {recentTransactions.map((tx) => (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                category={categoryMap.get(tx.categoryId)}
                onPress={onEditTransaction}
                onDelete={handleDelete}
                showDate
              />
            ))}
          </View>
        )}
      </View>

      {Platform.OS === 'web' && (
        <Pressable
          onPress={() => void Linking.openURL(ANDROID_APK_URL)}
          style={[
            styles.apkCard,
            { backgroundColor: theme.surface, borderColor: theme.borderGold },
          ]}
        >
          <View style={[styles.apkIcon, { backgroundColor: theme.primarySoft }]}>
            <MaterialCommunityIcons name="cellphone" size={22} color={theme.primaryBright} />
          </View>
          <View style={styles.apkBody}>
            <Text style={[styles.apkTitle, { color: theme.textPrimary }]}>
              Get Xtrack Android App ({ANDROID_APK_VERSION})
            </Text>
            <Text style={[styles.apkSub, { color: theme.textSecondary }]}>
              Offline APK with Fingerprint Lock · {ANDROID_APK_SIZE}
            </Text>
          </View>
          <View style={[styles.apkBtn, { backgroundColor: theme.primary }]}>
            <MaterialCommunityIcons
              name="download-outline"
              size={16}
              color={theme.primaryTextOnGold}
            />
            <Text style={[styles.apkBtnText, { color: theme.primaryTextOnGold }]}>APK</Text>
          </View>
        </Pressable>
      )}
    </ScrollView>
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
  heroBalance: {
    fontSize: 32,
    fontWeight: '800',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  savingsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  savingsText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  cashflowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
  },
  cashflowBox: {
    flex: 1,
    gap: 6,
  },
  cashflowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  arrowDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashflowCaption: {
    fontSize: 12,
    fontWeight: '600',
  },
  cashflowAmount: {
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dividerV: {
    width: 1,
    height: 36,
    opacity: 0.5,
    marginHorizontal: 12,
  },
  budgetBox: {
    gap: 6,
  },
  budgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  budgetLabel: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  budgetTrack: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  budgetFill: {
    height: '100%',
    borderRadius: 4,
  },
  flowCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  flowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  flowTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  flowTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  flowLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  flowStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  flowStepTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  flowStepSub: {
    fontSize: 12,
    marginTop: 2,
  },
  flowSplitBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  miniFlowBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  miniFlowText: {
    fontSize: 13,
    fontWeight: '700',
  },
  section: {
    gap: 10,
  },
  moreInsightsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  moreInsightsText: {
    fontSize: 13,
    fontWeight: '700',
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
  sectionAction: {
    fontSize: 14,
    fontWeight: '700',
  },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
  },
  txList: {
    gap: 10,
  },
  apkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  apkIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  apkBody: {
    flex: 1,
    gap: 2,
  },
  apkTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  apkSub: {
    fontSize: 12,
  },
  apkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  apkBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
