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
import { TransactionRow } from '../components/TransactionRow';
import { useExpenses } from '../context/ExpenseContext';
import { Transaction, TransactionType } from '../types/expense';
import { confirmAction } from '../utils/dialogs';
import { filterTransactions, groupTransactionsByDate } from '../utils/finance';
import { formatCurrency, formatDateHeading } from '../utils/format';

interface TransactionsScreenProps {
  onOpenAdd: () => void;
  onEditTransaction: (tx: Transaction) => void;
}

export const TransactionsScreen: React.FC<TransactionsScreenProps> = ({
  onOpenAdd,
  onEditTransaction,
}) => {
  const { data, selectedMonth, theme, deleteTransaction } = useExpenses();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showCategories, setShowCategories] = useState(false);

  const categoryMap = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories]
  );

  const visibleCategories = useMemo(() => {
    if (typeFilter === 'all') return data.categories;
    return data.categories.filter((c) => c.type === typeFilter);
  }, [data.categories, typeFilter]);

  const filtered = useMemo(
    () =>
      filterTransactions(
        data.transactions,
        {
          monthKey: selectedMonth,
          type: typeFilter,
          categoryId: categoryFilter,
          search,
        },
        data.categories
      ),
    [data.transactions, selectedMonth, typeFilter, categoryFilter, search, data.categories]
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
      `Remove "${tx.title}" (${formatCurrency(tx.amount, data.settings.currency)})?`,
      () => deleteTransaction(tx.id)
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <View style={styles.topControls}>
        <MonthSelector />

        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <MaterialCommunityIcons name="magnify" size={19} color={theme.primary} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search expenses or salary..."
              placeholderTextColor={theme.textMuted}
              style={[styles.searchInput, { color: theme.textPrimary }]}
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch('')} hitSlop={8}>
                <MaterialCommunityIcons name="close-circle" size={18} color={theme.textMuted} />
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
                    ? theme.primarySoft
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
                  ? theme.primaryBright
                  : theme.textSecondary
              }
            />
          </Pressable>
        </View>

        <View style={styles.typeRow}>
          {(['all', 'expense', 'income'] as const).map((opt) => {
            const active = typeFilter === opt;
            return (
              <Pressable
                key={opt}
                onPress={() => {
                  setTypeFilter(opt);
                  setCategoryFilter('all');
                }}
                style={[
                  styles.typeChip,
                  {
                    backgroundColor: active ? theme.primary : theme.surface,
                    borderColor: active ? theme.primaryBright : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.typeChipText,
                    { color: active ? theme.primaryTextOnGold : theme.textSecondary },
                  ]}
                >
                  {opt === 'all' ? 'All' : opt === 'expense' ? 'Expenses' : 'Income'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {(showCategories || categoryFilter !== 'all') && (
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
                    categoryFilter === 'all' ? theme.primarySoft : theme.surface,
                  borderColor:
                    categoryFilter === 'all' ? theme.borderGold : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.catFilterText,
                  { color: categoryFilter === 'all' ? theme.primaryBright : theme.textSecondary },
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
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionDate, { color: theme.primary }]}>
              {formatDateHeading(section.dateISO)}
            </Text>
            <Text
              style={[
                styles.sectionNet,
                { color: section.netTotal >= 0 ? theme.income : theme.textMuted },
              ]}
            >
              {formatCurrency(section.netTotal, data.settings.currency, true)}
            </Text>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={styles.itemWrap}>
            <TransactionRow
              transaction={item}
              category={categoryMap.get(item.categoryId)}
              onPress={onEditTransaction}
              onDelete={handleDelete}
            />
          </View>
        )}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyState,
              { backgroundColor: theme.surface, borderColor: theme.borderGold },
            ]}
          >
            <MaterialCommunityIcons name="receipt-text-outline" size={34} color={theme.primary} />
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              No transactions in this view
            </Text>
            <Text style={[styles.emptySub, { color: theme.textMuted }]}>
              Every salary, expense, or EMI payment you record appears here grouped by day.
            </Text>
            <Pressable
              onPress={onOpenAdd}
              style={[styles.emptyCta, { backgroundColor: theme.primary }]}
            >
              <MaterialCommunityIcons name="plus" size={16} color={theme.primaryTextOnGold} />
              <Text style={[styles.emptyCtaText, { color: theme.primaryTextOnGold }]}>
                Add Entry
              </Text>
            </Pressable>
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
    paddingTop: 16,
    gap: 10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  filterIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  typeChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  typeChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  catStrip: {
    gap: 8,
    paddingBottom: 4,
  },
  catFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  catFilterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    paddingBottom: 104,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  sectionDate: {
    fontSize: 13,
    fontWeight: '700',
  },
  sectionNet: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  itemWrap: {
    marginBottom: 8,
  },
  emptyState: {
    marginTop: 24,
    borderRadius: 18,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    marginTop: 6,
  },
  emptyCtaText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
