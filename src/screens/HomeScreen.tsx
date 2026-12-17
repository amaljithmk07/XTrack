import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MetallicCard } from '../components/MetallicCard';
import { MonthSelector } from '../components/MonthSelector';
import { AnimatedProgressBar, FadeSlideView, ScalePressable } from '../components/Motion';
import { SalaryCoachCard } from '../components/SalaryCoachCard';
import { TransactionRow } from '../components/TransactionRow';
import { ANDROID_APK_SIZE, ANDROID_APK_URL, ANDROID_APK_VERSION } from '../constants/links';
import { useExpenses } from '../context/ExpenseContext';
import { Transaction } from '../types/expense';
import { analyzeSalaryAndSpend } from '../utils/advisor';
import { confirmAction } from '../utils/dialogs';
import { buildSmartEmiPlan } from '../utils/emi';
import { calculateMonthlySummary, filterTransactions } from '../utils/finance';
import { formatCurrency } from '../utils/format';

interface HomeScreenProps {
  onOpenAdd: () => void;
  onOpenAddSalary: () => void;
  onOpenGuide: () => void;
  onOpenAi: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onNavigateTab: (tab: 'transactions' | 'analytics' | 'emis' | 'settings') => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onOpenAdd,
  onOpenAddSalary,
  onOpenGuide,
  onOpenAi,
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

  const monthTransactions = useMemo(
    () =>
      filterTransactions(
        data.transactions,
        { monthKey: selectedMonth },
        data.categories
      ),
    [data.transactions, selectedMonth, data.categories]
  );

  const recentTransactions = useMemo(
    () => monthTransactions.slice(0, 5),
    [monthTransactions]
  );

  const smartEmiPlan = useMemo(
    () => buildSmartEmiPlan(data.emis, summary.income, currency),
    [data.emis, summary.income, currency]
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
  const spentPct = summary.income > 0 ? Math.round((summary.expense / summary.income) * 100) : 0;
  const heroProgressRatio =
    overallBudget > 0
      ? Math.max(0, Math.min(1, 1 - summary.expense / overallBudget))
      : summary.income > 0
      ? Math.max(0, Math.min(1, summary.net / summary.income))
      : 0;

  const handleDelete = (tx: Transaction) => {
    confirmAction(
      'Delete Entry',
      `Remove "${tx.title}" (${formatCurrency(tx.amount, currency)})?`,
      () => deleteTransaction(tx.id)
    );
  };

  const surplusValue = summary.income > 0 ? Math.max(0, summary.net) : 0;
  const coachStatusText =
    salaryAnalysis.income <= 0
      ? 'Add salary'
      : salaryAnalysis.savingsPct >= 20
      ? 'On track'
      : salaryAnalysis.savingsPct >= 10
      ? 'Steady'
      : 'Tight';

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Month Switcher + Days Left Badge */}
      <MonthSelector
        rightBadgeText={
          salaryAnalysis.daysLeftInMonth > 0 ? `${salaryAnalysis.daysLeftInMonth}d left` : undefined
        }
      />

      {/* Cobalt Hero Balance Card */}
      <FadeSlideView delay={20}>
        <MetallicCard style={styles.heroCard} borderRadius={12}>
          <View style={styles.heroTop}>
            <Text style={[styles.heroLabel, { color: theme.heroSubtle }]}>
              LEFT THIS MONTH
            </Text>
            {salaryAnalysis.daysLeftInMonth > 0 && salaryAnalysis.income > 0 && (
              <View style={[styles.safePill, { backgroundColor: theme.incomeSoft }]}>
                <Text style={[styles.safePillText, { color: theme.incomeBadgeText }]}>
                  Safe: {formatCurrency(salaryAnalysis.safeDailySpend, currency)}/day
                </Text>
              </View>
            )}
          </View>

          <View style={styles.balanceGroup}>
            <Text style={[styles.heroBalance, { color: theme.heroText }]}>
              {formatCurrency(summary.net, currency, true)}
            </Text>
            <AnimatedProgressBar
              progress={heroProgressRatio}
              trackColor={theme.heroContainer}
              fillColor="#97F5CC"
              height={6}
              delay={100}
            />
          </View>

          <View style={[styles.cashflowGrid, { backgroundColor: theme.heroContainer }]}>
            <View style={styles.cashflowCol}>
              <Text style={[styles.cashflowCaption, { color: theme.heroSubtle }]}>
                Income
              </Text>
              <Text style={[styles.cashflowAmount, { color: theme.heroText }]}>
                {formatCurrency(summary.income, currency)}
              </Text>
            </View>

            <View style={styles.cashflowCol}>
              <Text style={[styles.cashflowCaption, { color: theme.heroSubtle }]}>
                {summary.income > 0 ? `Spent (${spentPct}%)` : 'Spent'}
              </Text>
              <Text style={[styles.cashflowAmount, { color: theme.heroText }]}>
                {formatCurrency(summary.expense, currency)}
              </Text>
            </View>
          </View>

          {overallBudget > 0 && (
            <View style={styles.budgetRow}>
              <Text style={[styles.budgetSubText, { color: theme.heroSubtle }]}>
                Monthly limit: {formatCurrency(summary.expense, currency)} /{' '}
                {formatCurrency(overallBudget, currency)}
              </Text>
            </View>
          )}
        </MetallicCard>
      </FadeSlideView>

      {/* 3-Button Quick Action Strip */}
      <FadeSlideView delay={70} style={styles.quickStrip}>
        <ScalePressable
          containerStyle={{ flex: 1 }}
          onPress={onOpenAdd}
          style={[
            styles.quickBtn,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <MaterialCommunityIcons
            name="plus-circle-outline"
            size={20}
            color={theme.isDark ? theme.primaryBright : theme.primary}
          />
          <Text style={[styles.quickLabel, { color: theme.textPrimary }]}>Log Expense</Text>
        </ScalePressable>

        <ScalePressable
          containerStyle={{ flex: 1 }}
          onPress={onOpenAddSalary}
          style={[
            styles.quickBtn,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <MaterialCommunityIcons name="wallet-plus-outline" size={20} color={theme.income} />
          <Text style={[styles.quickLabel, { color: theme.textPrimary }]}>Add Salary</Text>
        </ScalePressable>

        <ScalePressable
          containerStyle={{ flex: 1 }}
          onPress={() => onNavigateTab('emis')}
          style={[
            styles.quickBtn,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <MaterialCommunityIcons name="lightning-bolt" size={20} color={theme.warning} />
          <Text style={[styles.quickLabel, { color: theme.textPrimary }]}>Smart EMI</Text>
        </ScalePressable>
      </FadeSlideView>

      {/* 2-Column Bento: 50/30/20 Baseline + AI Coach */}
      <FadeSlideView delay={120} style={styles.bentoRow}>
        <ScalePressable
          containerStyle={{ flex: 1 }}
          onPress={() => onNavigateTab('analytics')}
          style={[
            styles.bentoCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.bentoTop}>
            <Text style={[styles.bentoTag, { color: theme.textSecondary }]}>50/30/20</Text>
            <MaterialCommunityIcons name="chart-donut" size={18} color={theme.income} />
          </View>
          <View style={styles.bentoBottom}>
            <Text
              style={[
                styles.bentoTitle,
                { color: salaryAnalysis.income > 0 ? theme.income : theme.textPrimary },
              ]}
            >
              {coachStatusText}
            </Text>
            <Text numberOfLines={1} style={[styles.bentoSub, { color: theme.textSecondary }]}>
              {salaryAnalysis.income > 0
                ? `${formatCurrency(surplusValue, currency)} surplus`
                : 'Log salary to analyze'}
            </Text>
          </View>
        </ScalePressable>

        <ScalePressable
          containerStyle={{ flex: 1 }}
          accessibilityLabel="Chat with XTrack AI Coach"
          onPress={onOpenAi}
          style={[
            styles.bentoCard,
            {
              backgroundColor: theme.surfaceVariant,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.bentoTop}>
            <Text
              style={[
                styles.bentoTag,
                { color: theme.isDark ? theme.primaryBright : theme.primary },
              ]}
            >
              AI Coach
            </Text>
            <MaterialCommunityIcons
              name="creation"
              size={18}
              color={theme.isDark ? theme.primaryBright : theme.primary}
            />
          </View>
          <View style={styles.bentoBottom}>
            <Text style={[styles.bentoTitle, { color: theme.textPrimary }]}>
              {smartEmiPlan.targetInterestSaved > 0 ? 'Smart EMI move' : 'Ask Gemini AI'}
            </Text>
            <Text numberOfLines={1} style={[styles.bentoSub, { color: theme.textSecondary }]}>
              {smartEmiPlan.targetInterestSaved > 0
                ? `Save ${formatCurrency(smartEmiPlan.targetInterestSaved, currency)} interest`
                : 'Live spend & EMI coach'}
            </Text>
          </View>
        </ScalePressable>
      </FadeSlideView>

      {/* Conditional Quick Setup Checklist (hidden once user logs salary + expense) */}
      {showQuickStart && (
        <View
          style={[
            styles.flowCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.flowHeader}>
            <View style={styles.flowTitleRow}>
              <MaterialCommunityIcons
                name="compass-outline"
                size={17}
                color={theme.isDark ? theme.primaryBright : theme.primary}
              />
              <Text style={[styles.flowTitle, { color: theme.textPrimary }]}>
                Quick setup
              </Text>
            </View>
            <Pressable onPress={onOpenGuide}>
              <Text
                style={[
                  styles.flowLink,
                  { color: theme.isDark ? theme.primaryBright : theme.primary },
                ]}
              >
                App Flow
              </Text>
            </Pressable>
          </View>

          <Pressable
            onPress={onOpenAddSalary}
            style={[styles.flowStep, { backgroundColor: theme.surfaceLow }]}
          >
            <MaterialCommunityIcons
              name={hasIncome ? 'check-circle' : 'briefcase-outline'}
              size={19}
              color={hasIncome ? theme.income : theme.primary}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.flowStepTitle, { color: theme.textPrimary }]}>
                1. Add Monthly Salary
              </Text>
              <Text style={[styles.flowStepSub, { color: theme.textSecondary }]}>
                {hasIncome
                  ? 'Salary logged — daily guardrail unlocked'
                  : 'Sets your safe daily spend & 50/30/20 baseline'}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={18} color={theme.textMuted} />
          </Pressable>

          <Pressable
            onPress={onOpenAdd}
            style={[styles.flowStep, { backgroundColor: theme.surfaceLow }]}
          >
            <MaterialCommunityIcons
              name={hasExpense ? 'check-circle' : 'cash-multiple'}
              size={19}
              color={hasExpense ? theme.income : theme.primary}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.flowStepTitle, { color: theme.textPrimary }]}>
                2. Log Daily Expenses
              </Text>
              <Text style={[styles.flowStepSub, { color: theme.textSecondary }]}>
                {hasExpense ? 'Expense logged' : 'Track food, bills, shopping, or rent'}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={18} color={theme.textMuted} />
          </Pressable>

          <View style={styles.flowSplitBtns}>
            <Pressable
              onPress={() => onNavigateTab('emis')}
              style={[styles.miniFlowBtn, { backgroundColor: theme.surfaceLow }]}
            >
              <MaterialCommunityIcons
                name="calendar-month"
                size={15}
                color={theme.isDark ? theme.primaryBright : theme.primary}
              />
              <Text style={[styles.miniFlowText, { color: theme.textPrimary }]}>
                Track EMIs
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onNavigateTab('settings')}
              style={[styles.miniFlowBtn, { backgroundColor: theme.surfaceLow }]}
            >
              <MaterialCommunityIcons
                name="shield-lock"
                size={15}
                color={hasEmiOrLock ? theme.income : theme.primary}
              />
              <Text style={[styles.miniFlowText, { color: theme.textPrimary }]}>
                Lock Vault
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Personalized Salary & Spend Advice */}
      <FadeSlideView delay={165}>
        <SalaryCoachCard analysis={salaryAnalysis} compact />
      </FadeSlideView>

      {/* Recent Activity */}
      <FadeSlideView delay={210} style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Recent activity
          </Text>
          {monthTransactions.length > 0 && (
            <Pressable onPress={() => onNavigateTab('transactions')}>
              <Text
                style={[
                  styles.sectionAction,
                  { color: theme.isDark ? theme.primaryBright : theme.primary },
                ]}
              >
                View all {monthTransactions.length}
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
              <MaterialCommunityIcons
                name="plus"
                size={22}
                color={theme.isDark ? theme.primaryBright : theme.primary}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              No entries for this month yet
            </Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              Your latest income and expense entries will appear here.
            </Text>
          </Pressable>
        ) : (
          <View
            style={[
              styles.groupedList,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {recentTransactions.map((tx, idx) => (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                category={categoryMap.get(tx.categoryId)}
                onPress={onEditTransaction}
                onDelete={handleDelete}
                showDate
                grouped
                showDivider={idx < recentTransactions.length - 1}
              />
            ))}
          </View>
        )}
      </FadeSlideView>

      {Platform.OS === 'web' && (
        <Pressable
          onPress={() => void Linking.openURL(ANDROID_APK_URL)}
          style={[
            styles.apkCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={[styles.apkIcon, { backgroundColor: theme.surfaceVariant }]}>
            <MaterialCommunityIcons
              name="cellphone"
              size={20}
              color={theme.isDark ? theme.primaryBright : theme.primary}
            />
          </View>
          <View style={styles.apkBody}>
            <Text style={[styles.apkTitle, { color: theme.textPrimary }]}>
              Get XTrack Android App ({ANDROID_APK_VERSION})
            </Text>
            <Text style={[styles.apkSub, { color: theme.textSecondary }]}>
              Offline APK with Biometric Lock · {ANDROID_APK_SIZE}
            </Text>
          </View>
          <View style={[styles.apkBtn, { backgroundColor: theme.primary }]}>
            <MaterialCommunityIcons name="download-outline" size={15} color="#FFFFFF" />
            <Text style={styles.apkBtnText}>APK</Text>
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
    paddingBottom: 112,
    gap: 18,
  },
  heroCard: {
    padding: 20,
    gap: 14,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  safePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  safePillText: {
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  balanceGroup: {
    gap: 10,
  },
  heroBalance: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  heroTrack: {
    width: '100%',
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  heroTrackFill: {
    height: '100%',
    borderRadius: 999,
  },
  cashflowGrid: {
    flexDirection: 'row',
    borderRadius: 8,
    padding: 12,
    gap: 12,
  },
  cashflowCol: {
    flex: 1,
    gap: 2,
  },
  cashflowCaption: {
    fontSize: 12,
    fontWeight: '500',
  },
  cashflowAmount: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  budgetRow: {
    marginTop: -4,
  },
  budgetSubText: {
    fontSize: 11.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  quickStrip: {
    flexDirection: 'row',
    gap: 8,
  },
  quickBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  quickLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  bentoCard: {
    flex: 1,
    minHeight: 108,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 14,
    justifyContent: 'space-between',
    gap: 10,
  },
  bentoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bentoTag: {
    fontSize: 12,
    fontWeight: '600',
  },
  bentoBottom: {
    gap: 2,
  },
  bentoTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  bentoSub: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  flowCard: {
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  flowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  flowTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  flowTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  flowLink: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  flowStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 8,
  },
  flowStepTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  flowStepSub: {
    fontSize: 12,
    marginTop: 1,
  },
  flowSplitBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  miniFlowBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
  },
  miniFlowText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  sectionAction: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  groupedList: {
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
  },
  emptyCard: {
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  apkCard: {
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  apkIcon: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  apkBody: {
    flex: 1,
    gap: 2,
  },
  apkTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  apkSub: {
    fontSize: 11.5,
  },
  apkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  apkBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
