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
    theme,
    setCategoryBudget,
    removeCategoryBudget,
  } = useExpenses();

  const [chartType, setChartType] = useState<TransactionType>('expense');
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetCatId, setBudgetCatId] = useState('exp-food');
  const [budgetAmountText, setBudgetAmountText] = useState('');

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
        data.settings.currency,
        new Date(),
        data.emis
      ),
    [data.transactions, data.categories, selectedMonth, data.settings.currency, data.emis]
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
  const currencySymbol = CURRENCIES[data.settings.currency]?.symbol ?? '$';

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <MonthSelector />

      {/* Full Salary & Spend Analysis + Advice */}
      <SalaryCoachCard analysis={salaryAnalysis} />

      {/* Category Breakdown Donut */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Where It Went
          </Text>
          <View style={[styles.toggleWrap, { backgroundColor: theme.background }]}>
            {(['expense', 'income'] as const).map((t) => {
              const active = chartType === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setChartType(t)}
                  style={[
                    styles.toggleBtn,
                    active && {
                      backgroundColor: t === 'expense' ? theme.expense : theme.income,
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
            <MaterialCommunityIcons name="chart-donut" size={34} color={theme.primary} />
            <Text style={[styles.emptyText, { color: theme.textMuted }]}>
              Add {chartType === 'expense' ? 'expenses' : 'salary or income'} to unlock your category chart.
            </Text>
            <Pressable
              onPress={chartType === 'expense' ? onOpenAddExpense : onOpenAddSalary}
              style={[styles.emptyActionBtn, { backgroundColor: theme.primarySoft, borderColor: theme.borderGold }]}
            >
              <Text style={[styles.emptyActionText, { color: theme.primaryBright }]}>
                {chartType === 'expense' ? '+ Add Expense' : '+ Add Salary'}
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
      </View>

      {/* 6-Month Cashflow Trend */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
          6-Month Cashflow Trend
        </Text>
        <MonthlyBarChart points={trendPoints} />
      </View>

      {/* Category Budgets */}
      <View style={styles.budgetSection}>
        <View style={styles.cardHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Category Limits
          </Text>
          <Pressable
            onPress={() => openBudgetEditor()}
            style={[
              styles.addBudgetBtn,
              { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
            ]}
          >
            <MaterialCommunityIcons name="plus" size={16} color={theme.primaryBright} />
            <Text style={[styles.addBudgetText, { color: theme.primaryBright }]}>
              Set Limit
            </Text>
          </Pressable>
        </View>

        {budgetProgress.length === 0 ? (
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.emptyText, { color: theme.textMuted }]}>
              No category limits set yet. Tap "Set Limit" to cap any category.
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
      </View>

      {/* Budget Editor Modal */}
      <Modal
        visible={budgetModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setBudgetModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface }]}>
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
                        backgroundColor: active ? `${cat.color}20` : theme.background,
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
                { backgroundColor: theme.background, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.currencySign, { color: theme.textMuted }]}>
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
                <Text style={[styles.modalPrimaryText, { color: theme.primaryTextOnGold }]}>
                  Save Limit
                </Text>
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
    paddingBottom: 116,
    gap: 16,
  },
  card: {
    borderRadius: 22,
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
  },
  toggleWrap: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    gap: 3,
  },
  toggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyChart: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
  },
  emptyActionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 4,
  },
  emptyActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  budgetSection: {
    gap: 10,
  },
  addBudgetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  addBudgetText: {
    fontSize: 13,
    fontWeight: '600',
  },
  budgetList: {
    gap: 10,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 22,
    padding: 20,
    gap: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  catPickStrip: {
    gap: 8,
  },
  catPickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  catPickText: {
    fontSize: 13,
    fontWeight: '600',
  },
  budgetInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  currencySign: {
    fontSize: 20,
    fontWeight: '700',
  },
  budgetInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalSecondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  modalSecondaryText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalPrimaryBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
