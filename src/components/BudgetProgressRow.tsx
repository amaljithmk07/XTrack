
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useExpenses } from '../context/ExpenseContext';
import { BudgetProgress } from '../types/expense';
import { formatCurrency } from '../utils/format';

interface BudgetProgressRowProps {
  item: BudgetProgress;
  onEdit: (categoryId: string, currentLimit: number) => void;
}

export const BudgetProgressRow: React.FC<BudgetProgressRowProps> = ({
  item,
  onEdit,
}) => {
  const { theme, data } = useExpenses();
  const barColor =
    item.status === 'over'
      ? theme.expense
      : item.status === 'warning'
      ? theme.warning
      : theme.primary;

  const fillWidth = `${Math.min(100, Math.round(item.ratio * 100))}%` as `${number}%`;

  return (
    <Pressable
      onPress={() => onEdit(item.category.id, item.limit)}
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.titleWrap}>
          <View
            style={[
              styles.iconBox,
              {
                backgroundColor: `${item.category.color}1A`,
                borderColor: `${item.category.color}40`,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={item.category.icon as keyof typeof MaterialCommunityIcons.glyphMap}
              size={16}
              color={item.category.color}
            />
          </View>
          <Text style={[styles.catName, { color: theme.textPrimary }]}>
            {item.category.name}
          </Text>
        </View>
        <Text style={[styles.spentLabel, { color: theme.textSecondary }]}>
          <Text style={{ color: barColor, fontWeight: '700' }}>
            {formatCurrency(item.spent, data.settings.currency)}
          </Text>
          {' / '}
          {formatCurrency(item.limit, data.settings.currency)}
        </Text>
      </View>

      <View style={[styles.track, { backgroundColor: theme.surfaceElevated }]}>
        <View style={[styles.fill, { width: fillWidth, backgroundColor: barColor }]} />
      </View>

      <View style={styles.bottomRow}>
        <Text style={[styles.pctText, { color: barColor }]}>
          {Math.round(item.ratio * 100)}% used
        </Text>
        <Text style={[styles.remText, { color: theme.textMuted }]}>
          {item.remaining >= 0
            ? `${formatCurrency(item.remaining, data.settings.currency)} left`
            : `${formatCurrency(Math.abs(item.remaining), data.settings.currency)} over`}
        </Text>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: {
    fontSize: 14,
    fontWeight: '600',
  },
  spentLabel: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  pctText: {
    fontSize: 12,
    fontWeight: '600',
  },
  remText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
