import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BudgetProgressRow } from '../components/BudgetProgressRow';
import { DonutChart } from '../components/DonutChart';
import { MonthlyBarChart } from '../components/MonthlyBarChart';
import { MonthSelector } from '../components/MonthSelector';
import { FadeSlideView } from '../components/Motion';
import { SalaryCoachCard } from '../components/SalaryCoachCard';
import { CURRENCIES } from '../constants/categories';
import { useExpenses } from '../context/ExpenseContext';
import { TransactionType } from '../types/expense';
import { analyzeSalaryAndSpend } from '../utils/advisor';
import {
  calculateBudgetProgress,
  calculateCategoryBreakdown,
  calculateLastNMonthsTrend,
  calculateMonthlySummary,
} from '../utils/finance';
import { formatCurrency, getCurrentMonthKey, shiftMonthKey } from '../utils/format';

interface AnalyticsScreenProps {
  onOpenAddSalary: () => void;
  onOpenAddExpense: () => void;
}

export const AnalyticsScreen: React.FC<AnalyticsScreenProps> = ({
  onOpenAddSalary,
  onOpenAddExpense,
}) => {
  const {
    data,
    selectedMonth,
    setSelectedMonth,
    theme,
    setCategoryBudget,
    removeCategoryBudget,
  } = useExpenses();

  const [chartType, setChartType] = useState<TransactionType>('expense');
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetCatId, setBudgetCatId] = useState('exp-food');
  const [budgetAmountText, setBudgetAmountText] = useState('');

  const currency = data.settings.currency;
  const primaryTone = theme.isDark ? theme.primaryBright : theme.primary;
  const currentMonth = getCurrentMonthKey();
  const lastMonth = shiftMonthKey(currentMonth, -1);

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

  const slices = useMemo(
    () =>
      calculateCategoryBreakdown(
        data.transactions,
        data.categories,
        selectedMonth,
        chartType
      ),
    [data.transactions, data.categories, selectedMonth, chartType]
  );

  const trendPoints = useMemo(
    () => calculateLastNMonthsTrend(data.transactions, selectedMonth, 6),
    [data.transactions, selectedMonth]
  );

  const budgetProgress = useMemo(
    () =>
      calculateBudgetProgress(
        data.transactions,
        data.categories,
        data.budgets,
        selectedMonth
      ),
    [data.transactions, data.categories, data.budgets, selectedMonth]
  );

  const expenseCategories = useMemo(
    () => data.categories.filter((c) => c.type === 'expense'),
    [data.categories]
  );

  const openBudgetEditor = (categoryId?: string, currentLimit?: number) => {
    const targetId = categoryId ?? expenseCategories[0]?.id ?? 'exp-food';
    const existing =
      currentLimit ??
      data.budgets.find((b) => b.categoryId === targetId)?.monthlyLimit ??
      0;
    setBudgetCatId(targetId);
    setBudgetAmountText(existing > 0 ? String(existing) : '');
    setBudgetModalOpen(true);
  };

  const handleSaveBudget = () => {
    const val = Number.parseFloat(budgetAmountText.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(val) || val <= 0) {
      removeCategoryBudget(budgetCatId);
    } else {
      setCategoryBudget(budgetCatId, Math.round(val * 100) / 100);
    }
    setBudgetModalOpen(false);
  };

  const totalForChart = chartType === 'expense' ? summary.expense : summary.income;
  const currencySymbol = CURRENCIES[currency]?.symbol ?? '₹';

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Page Heading */}
      <View>
        <Text style={[styles.pageTitle, { color: theme.textPrimary }]}>
          Insights & budgets
        </Text>
        <Text style={[styles.pageSub, { color: theme.textSecondary }]}>
          {salaryAnalysis.income > 0
            ? `50/30/20 allocation on ${formatCurrency(salaryAnalysis.income, currency)} income`
            : 'Add salary & spends to unlock 50/30/20 guidance'}
        </Text>
      </View>

      {/* Period Quick Segmented Pill (This Month / Last Month) */}
      <View
        style={[
          styles.periodTabs,
          { backgroundColor: theme.surfaceLow, borderColor: theme.border },
        ]}
      >
        <Pressable
          onPress={() => setSelectedMonth(currentMonth)}
          style={[
            styles.periodTab,
            selectedMonth === currentMonth && { backgroundColor: theme.primary },
          ]}
        >
          <Text
            style={[
              styles.periodTabText,
              {
                color:
                  selectedMonth === currentMonth ? '#FFFFFF' : theme.textSecondary,
              },
            ]}
          >
            This Month
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSelectedMonth(lastMonth)}
          style={[
            styles.periodTab,
            selectedMonth === lastMonth && { backgroundColor: theme.primary },
          ]}
        >
          <Text
            style={[
              styles.periodTabText,
              {
                color:
                  selectedMonth === lastMonth ? '#FFFFFF' : theme.textSecondary,
              },
            ]}
          >
            Last Month
          </Text>
        </Pressable>
      </View>

      <MonthSelector />

      {/* Category Breakdown Donut */}
      <FadeSlideView
        delay={40}
        style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Category breakdown
          </Text>
          <View
            style={[
              styles.toggleWrap,
              { backgroundColor: theme.surfaceLow, borderColor: theme.border },
            ]}
          >
            {(['expense', 'income'] as const).map((t) => {
              const active = chartType === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setChartType(t)}
                  style={[
                    styles.toggleBtn,
                    active && {
                      backgroundColor: t === 'expense' ? theme.primary : theme.income,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.toggleText,
                      { color: active ? '#FFFFFF' : theme.textSecondary },
                    ]}
                  >
                    {t === 'expense' ? 'Expense' : 'Income'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {slices.length === 0 ? (
          <View style={styles.emptyChart}>
            <MaterialCommunityIcons name="chart-donut" size={32} color={primaryTone} />
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              Add {chartType === 'expense' ? 'expenses' : 'salary or income'} to unlock your category chart.
            </Text>
            <Pressable
              onPress={chartType === 'expense' ? onOpenAddExpense : onOpenAddSalary}
              style={[
                styles.emptyActionBtn,
                { backgroundColor: theme.surfaceVariant, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.emptyActionText, { color: primaryTone }]}>
                {chartType === 'expense' ? '+ Log Expense' : '+ Add Salary'}
              </Text>
            </Pressable>
          </View>
        ) : (
          <DonutChart
            slices={slices}
            totalAmount={totalForChart}
            centerLabel={chartType === 'expense' ? 'Total Spent' : 'Total Earned'}
          />
        )}
      </FadeSlideView>

      {/* Full 50/30/20 Salary & Spend Analysis + Advice */}
      <FadeSlideView delay={90}>
        <SalaryCoachCard analysis={salaryAnalysis} />
      </FadeSlideView>

      {/* 6-Month Cashflow Trend */}
      <FadeSlideView
        delay={140}
        style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
          6-month cashflow trend
        </Text>
        <MonthlyBarChart points={trendPoints} />
      </FadeSlideView>

      {/* Category Budgets */}
      <FadeSlideView delay={180} style={styles.budgetSection}>
        <View style={styles.cardHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Category budgets
          </Text>
          <Pressable onPress={() => openBudgetEditor()}>
            <Text style={[styles.addBudgetLink, { color: primaryTone }]}>
              + Add limit
            </Text>
          </Pressable>
        </View>

        {budgetProgress.length === 0 ? (
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              No category limits set yet. Tap "+ Add limit" to cap any category.
            </Text>
          </View>
        ) : (
          <View style={styles.budgetList}>
            {budgetProgress.map((item) => (
              <BudgetProgressRow
                key={item.category.id}
                item={item}
                onEdit={(catId, limit) => openBudgetEditor(catId, limit)}
              />
            ))}
          </View>
        )}
      </FadeSlideView>

      {/* Budget Editor Modal */}
      <Modal
        visible={budgetModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setBudgetModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                Set Category Limit
              </Text>
              <Pressable onPress={() => setBudgetModalOpen(false)}>
                <MaterialCommunityIcons name="close" size={22} color={theme.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catPickStrip}
            >
              {expenseCategories.map((cat) => {
                const active = cat.id === budgetCatId;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => {
                      setBudgetCatId(cat.id);
                      const existing = data.budgets.find((b) => b.categoryId === cat.id);
                      setBudgetAmountText(existing ? String(existing.monthlyLimit) : '');
                    }}
                    style={[
                      styles.catPickChip,
                      {
                        backgroundColor: active ? `${cat.color}20` : theme.surfaceLow,
                        borderColor: active ? cat.color : theme.border,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={cat.icon as keyof typeof MaterialCommunityIcons.glyphMap}
                      size={15}
                      color={cat.color}
                    />
                    <Text style={[styles.catPickText, { color: theme.textPrimary }]}>
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View
              style={[
                styles.budgetInputBox,
                { backgroundColor: theme.surfaceLow, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.currencySign, { color: theme.textSecondary }]}>
                {currencySymbol}
              </Text>
              <TextInput
                value={budgetAmountText}
                onChangeText={setBudgetAmountText}
                placeholder="Monthly limit (0 to remove)"
                placeholderTextColor={theme.textMuted}
                keyboardType="decimal-pad"
                style={[styles.budgetInput, { color: theme.textPrimary }]}
              />
            </View>

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => {
                  removeCategoryBudget(budgetCatId);
                  setBudgetModalOpen(false);
                }}
                style={[styles.modalSecondaryBtn, { borderColor: theme.border }]}
              >
                <Text style={[styles.modalSecondaryText, { color: theme.expense }]}>
                  Remove
                </Text>
              </Pressable>
              <Pressable
                onPress={handleSaveBudget}
                style={[styles.modalPrimaryBtn, { backgroundColor: theme.primary }]}
              >
                <Text style={styles.modalPrimaryText}>Save Limit</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
    gap: 16,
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
  periodTabs: {
    flexDirection: 'row',
    borderRadius: 999,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  periodTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodTabText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  card: {
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  addBudgetLink: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  toggleWrap: {
    flexDirection: 'row',
    borderRadius: 999,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  toggleBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  toggleText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  emptyChart: {
    paddingVertical: 22,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyActionBtn: {
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  emptyActionText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  budgetSection: {
    gap: 10,
  },
  budgetList: {
    gap: 10,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  catPickStrip: {
    gap: 8,
  },
  catPickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  catPickText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  budgetInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 46,
    gap: 6,
  },
  currencySign: {
    fontSize: 16,
    fontWeight: '700',
  },
  budgetInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalSecondaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSecondaryText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  modalPrimaryBtn: {
    flex: 1.4,
    height: 42,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
