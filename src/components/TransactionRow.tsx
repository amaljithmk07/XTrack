import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PAYMENT_METHODS } from '../constants/categories';
import { useExpenses } from '../context/ExpenseContext';
import { Category, Transaction } from '../types/expense';
import { formatCurrency } from '../utils/format';

export interface TransactionRowProps {
  transaction: Transaction;
  category?: Category;
  onPress: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
  showDate?: boolean;
  grouped?: boolean;
  showDivider?: boolean;
}

export const TransactionRow: React.FC<TransactionRowProps> = ({
  transaction,
  category,
  onPress,
  onDelete,
  showDate = false,
  grouped = false,
  showDivider = false,
}) => {
  const { theme, data } = useExpenses();
  const isIncome = transaction.type === 'income';
  const color = category?.color ?? '#0037B0';
  const iconName = (category?.icon ?? 'apps') as keyof typeof MaterialCommunityIcons.glyphMap;
  const methodLabel =
    PAYMENT_METHODS.find((m) => m.id === transaction.paymentMethod)?.label ?? 'Other';

  const subtitleParts = [category?.name ?? 'Other', methodLabel];
  if (showDate) {
    subtitleParts.unshift(transaction.dateISO);
  }

  return (
    <View>
      <Pressable
        onPress={() => onPress(transaction)}
        style={({ pressed }) => [
          styles.row,
          grouped
            ? {
                backgroundColor: pressed ? theme.surfaceElevated : 'transparent',
                borderWidth: 0,
                borderRadius: 0,
                paddingHorizontal: 14,
                paddingVertical: 13,
              }
            : {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: pressed ? 0.85 : 1,
              },
        ]}
      >
        <View
          style={[
            styles.iconBadge,
            { backgroundColor: `${color}18`, borderColor: `${color}38` },
          ]}
        >
          <MaterialCommunityIcons name={iconName} size={19} color={color} />
        </View>

        <View style={styles.body}>
          <View style={styles.titleLine}>
            <Text numberOfLines={1} style={[styles.title, { color: theme.textPrimary }]}>
              {transaction.title}
            </Text>
            {transaction.recurrence !== 'none' && (
              <View style={[styles.recBadge, { backgroundColor: theme.primarySoft }]}>
                <MaterialCommunityIcons name="sync" size={11} color={theme.primaryBright} />
                <Text style={[styles.recText, { color: theme.primaryBright }]}>
                  {transaction.recurrence}
                </Text>
              </View>
            )}
          </View>
          <Text numberOfLines={1} style={[styles.subtitle, { color: theme.textMuted }]}>
            {subtitleParts.join(' · ')}
            {transaction.note ? ` — ${transaction.note}` : ''}
          </Text>
        </View>

        <View style={styles.right}>
          <Text
            style={[
              styles.amount,
              { color: isIncome ? theme.income : theme.textPrimary },
            ]}
          >
            {formatCurrency(isIncome ? transaction.amount : -transaction.amount, data.settings.currency, true)}
          </Text>
          {onDelete && (
            <Pressable
              hitSlop={8}
              accessibilityLabel={`Delete ${transaction.title}`}
              onPress={() => onDelete(transaction)}
              style={styles.deleteBtn}
            >
              <MaterialCommunityIcons name="trash-can-outline" size={15} color={theme.textMuted} />
            </Pressable>
          )}
        </View>
      </Pressable>
      {grouped && showDivider && (
        <View style={[styles.groupedDivider, { backgroundColor: theme.border }]} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    gap: 12,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 13,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupedDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 66,
    marginRight: 14,
  },
  body: {
    flex: 1,
    gap: 3,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    flexShrink: 1,
  },
  recBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  recText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  subtitle: {
    fontSize: 12,
  },
  right: {
    alignItems: 'flex-end',
    gap: 4,
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  deleteBtn: {
    padding: 2,
  },
});
