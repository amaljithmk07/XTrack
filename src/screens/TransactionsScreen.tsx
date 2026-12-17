import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MonthSelector } from '../components/MonthSelector';
import { FadeSlideView, ScalePressable } from '../components/Motion';
import { TransactionRow } from '../components/TransactionRow';
import { useExpenses } from '../context/ExpenseContext';
import { Transaction, TransactionType } from '../types/expense';
import { confirmAction } from '../utils/dialogs';
import { exportTransactionsCsvFile } from '../utils/exportCsv';
import {
  calculateMonthlySummary,
  filterTransactions,
  groupTransactionsByDate,
} from '../utils/finance';
import { formatCurrency, formatDateHeading, formatMonthLabel } from '../utils/format';

interface TransactionsScreenProps {
  onOpenAdd: () => void;
  onEditTransaction: (tx: Transaction) => void;
}

type FilterMode = 'all' | 'expense' | 'income' | 'emi';

export const TransactionsScreen: React.FC<TransactionsScreenProps> = ({
  onOpenAdd,
  onEditTransaction,
}) => {
  const { data, selectedMonth, theme, deleteTransaction } = useExpenses();
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showCategories, setShowCategories] = useState(false);

  const currency = data.settings.currency;

  const categoryMap = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories]
  );

  const monthAll = useMemo(
    () =>
      filterTransactions(
        data.transactions,
        { monthKey: selectedMonth },
        data.categories
      ),
    [data.transactions, selectedMonth, data.categories]
  );

  const monthSummary = useMemo(
    () => calculateMonthlySummary(data.transactions, selectedMonth),
    [data.transactions, selectedMonth]
  );

  const counts = useMemo(() => {
    let expense = 0;
    let income = 0;
    let emi = 0;
    for (const tx of monthAll) {
      if (tx.type === 'income') income += 1;
      else expense += 1;
      if (tx.categoryId === 'exp-emi') emi += 1;
    }
    return { all: monthAll.length, expense, income, emi };
  }, [monthAll]);

  const effectiveType: TransactionType | 'all' =
    filterMode === 'emi' ? 'expense' : filterMode;
  const effectiveCategoryId =
    filterMode === 'emi' ? 'exp-emi' : categoryFilter;

  const visibleCategories = useMemo(() => {
    if (effectiveType === 'all') return data.categories;
    return data.categories.filter((c) => c.type === effectiveType);
  }, [data.categories, effectiveType]);

  const filtered = useMemo(
    () =>
      filterTransactions(
        data.transactions,
        {
          monthKey: selectedMonth,
          type: effectiveType,
          categoryId: effectiveCategoryId,
          search,
        },
        data.categories
      ),
    [
      data.transactions,
      selectedMonth,
      effectiveType,
      effectiveCategoryId,
      search,
      data.categories,
    ]
  );

  const sections = useMemo(
    () =>
      groupTransactionsByDate(filtered).map((group) => ({
        dateISO: group.dateISO,
        netTotal: group.netTotal,
        data: group.items,
      })),
    [filtered]
  );

  const handleDelete = (tx: Transaction) => {
    confirmAction(
      'Delete Entry',
      `Remove "${tx.title}" (${formatCurrency(tx.amount, currency)})?`,
      () => deleteTransaction(tx.id)
    );
  };

  const handleExport = () => {
    const source = filtered.length > 0 ? filtered : data.transactions;
    void exportTransactionsCsvFile(source, data.categories, `xtrack-${selectedMonth}`);
  };

  const primaryTone = theme.isDark ? theme.primaryBright : theme.primary;

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <View style={styles.topControls}>
        {/* Statement Heading + Export CSV */}
        <View style={styles.statementHeader}>
          <View>
            <Text style={[styles.statementEyebrow, { color: primaryTone }]}>
              {formatMonthLabel(selectedMonth, true).toUpperCase()} · STATEMENT
            </Text>
            <Text style={[styles.headingTitle, { color: theme.textPrimary }]}>
              Activity ledger
            </Text>
          </View>
          <ScalePressable
            onPress={handleExport}
            style={[
              styles.exportBtn,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <MaterialCommunityIcons name="download-outline" size={15} color={theme.textPrimary} />
            <Text style={[styles.exportBtnText, { color: theme.textPrimary }]}>Export CSV</Text>
          </ScalePressable>
        </View>

        <MonthSelector />

        {/* 3-Column Precision Ledger Cashflow Strip */}
        <FadeSlideView
          delay={50}
          style={[
            styles.cashflowStrip,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={[styles.stripCell, { borderRightColor: theme.border, borderRightWidth: 1 }]}>
            <Text style={[styles.stripLabel, { color: theme.textSecondary }]}>INFLOW</Text>
            <Text numberOfLines={1} style={[styles.stripVal, { color: theme.income }]}>
              +{formatCurrency(monthSummary.income, currency)}
            </Text>
          </View>
          <View style={[styles.stripCell, { borderRightColor: theme.border, borderRightWidth: 1 }]}>
            <Text style={[styles.stripLabel, { color: theme.textSecondary }]}>OUTFLOW</Text>
            <Text numberOfLines={1} style={[styles.stripVal, { color: theme.warning }]}>
              -{formatCurrency(monthSummary.expense, currency)}
            </Text>
          </View>
          <View style={[styles.stripCell, { backgroundColor: theme.surfaceLow }]}>
            <Text style={[styles.stripLabel, { color: theme.textSecondary }]}>NET</Text>
            <Text numberOfLines={1} style={[styles.stripVal, { color: primaryTone }]}>
              {formatCurrency(monthSummary.net, currency, true)}
            </Text>
          </View>
        </FadeSlideView>

        {/* Search + Category Tune Button */}
        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <MaterialCommunityIcons name="magnify" size={18} color={theme.textSecondary} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search merchant, UPI, or category..."
              placeholderTextColor={theme.textMuted}
              style={[styles.searchInput, { color: theme.textPrimary }]}
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch('')} hitSlop={8}>
                <MaterialCommunityIcons name="close-circle" size={17} color={theme.textMuted} />
              </Pressable>
            )}
          </View>
          <Pressable
            accessibilityLabel="Toggle category filters"
            onPress={() => setShowCategories((prev) => !prev)}
            style={[
              styles.filterIconBtn,
              {
                backgroundColor:
                  showCategories || categoryFilter !== 'all'
                    ? theme.surfaceVariant
                    : theme.surface,
                borderColor:
                  showCategories || categoryFilter !== 'all'
                    ? theme.borderGold
                    : theme.border,
              },
            ]}
          >
            <MaterialCommunityIcons
              name="tune-variant"
              size={18}
              color={
                showCategories || categoryFilter !== 'all'
                  ? primaryTone
                  : theme.textSecondary
              }
            />
          </Pressable>
        </View>

        {/* Filter Chips with Counts */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.typeRow}
        >
          {(
            [
              { id: 'all', label: 'All', count: counts.all },
              { id: 'expense', label: 'Expenses', count: counts.expense },
              { id: 'income', label: 'Income', count: counts.income },
              { id: 'emi', label: 'EMIs', count: counts.emi },
            ] as const
          ).map((opt) => {
            const active = filterMode === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => {
                  setFilterMode(opt.id);
                  setCategoryFilter('all');
                }}
                style={[
                  styles.typeChip,
                  {
                    backgroundColor: active ? theme.primary : theme.surface,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.typeChipText,
                    { color: active ? '#FFFFFF' : theme.textSecondary },
                  ]}
                >
                  {opt.label}
                </Text>
                <Text
                  style={[
                    styles.typeChipCount,
                    { color: active ? 'rgba(255,255,255,0.82)' : theme.textMuted },
                  ]}
                >
                  {opt.count}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {(showCategories || categoryFilter !== 'all') && filterMode !== 'emi' && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catStrip}
          >
            <Pressable
              onPress={() => setCategoryFilter('all')}
              style={[
                styles.catFilterChip,
                {
                  backgroundColor:
                    categoryFilter === 'all' ? theme.surfaceVariant : theme.surface,
                  borderColor:
                    categoryFilter === 'all' ? theme.borderGold : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.catFilterText,
                  { color: categoryFilter === 'all' ? primaryTone : theme.textSecondary },
                ]}
              >
                All Categories
              </Text>
            </Pressable>
            {visibleCategories.map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategoryFilter(active ? 'all' : cat.id)}
                  style={[
                    styles.catFilterChip,
                    {
                      backgroundColor: active ? `${cat.color}22` : theme.surface,
                      borderColor: active ? cat.color : theme.border,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={cat.icon as keyof typeof MaterialCommunityIcons.glyphMap}
                    size={14}
                    color={cat.color}
                  />
                  <Text
                    style={[
                      styles.catFilterText,
                      { color: active ? theme.textPrimary : theme.textSecondary },
                    ]}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        renderSectionHeader={({ section }) => (
          <View
            style={[
              styles.sectionHeader,
              { backgroundColor: theme.surfaceLow, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.sectionDate, { color: theme.textSecondary }]}>
              {formatDateHeading(section.dateISO).toUpperCase()}
            </Text>
            <Text
              style={[
                styles.sectionNet,
                { color: section.netTotal >= 0 ? theme.income : theme.textSecondary },
              ]}
            >
              {formatCurrency(section.netTotal, currency, true)}
            </Text>
          </View>
        )}
        renderItem={({ item, index, section }) => {
          const isLast = index === section.data.length - 1;
          return (
            <View
              style={[
                styles.groupedItemWrap,
                {
                  backgroundColor: theme.surface,
                  borderLeftColor: theme.border,
                  borderRightColor: theme.border,
                  borderBottomColor: theme.border,
                  borderBottomWidth: isLast ? 1 : 0,
                  borderBottomLeftRadius: isLast ? 10 : 0,
                  borderBottomRightRadius: isLast ? 10 : 0,
                  marginBottom: isLast ? 10 : 0,
                },
              ]}
            >
              <TransactionRow
                transaction={item}
                category={categoryMap.get(item.categoryId)}
                onPress={onEditTransaction}
                onDelete={handleDelete}
                grouped
                showDivider={!isLast}
              />
            </View>
          );
        }}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyState,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <MaterialCommunityIcons name="receipt-text-outline" size={34} color={primaryTone} />
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              No transactions in this view
            </Text>
            <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
              Every salary, expense, or EMI payment you record appears here grouped by day.
            </Text>
            <ScalePressable
              onPress={onOpenAdd}
              style={[styles.emptyCta, { backgroundColor: theme.primary }]}
            >
              <MaterialCommunityIcons name="plus" size={16} color="#FFFFFF" />
              <Text style={styles.emptyCtaText}>Add Entry</Text>
            </ScalePressable>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topControls: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
    gap: 10,
  },
  statementHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  statementEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    fontVariant: ['tabular-nums'],
  },
  headingTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginTop: 1,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  exportBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  cashflowStrip: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  stripCell: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 2,
  },
  stripLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  stripVal: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    paddingVertical: 0,
  },
  filterIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeRow: {
    flexDirection: 'row',
    gap: 6,
    paddingRight: 8,
  },
  typeChip: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  typeChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  typeChipCount: {
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  catStrip: {
    gap: 6,
    paddingBottom: 2,
  },
  catFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  catFilterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 112,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 6,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderWidth: 1,
  },
  sectionDate: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  sectionNet: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  groupedItemWrap: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
  },
  emptyState: {
    marginTop: 18,
    borderRadius: 12,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 8,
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
  emptyCta: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
