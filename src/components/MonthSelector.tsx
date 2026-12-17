import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useExpenses } from '../context/ExpenseContext';
import { formatMonthLabel, getCurrentMonthKey, shiftMonthKey } from '../utils/format';

interface MonthSelectorProps {
  rightBadgeText?: string;
}

export const MonthSelector: React.FC<MonthSelectorProps> = ({ rightBadgeText }) => {
  const { selectedMonth, setSelectedMonth, theme } = useExpenses();
  const currentMonth = getCurrentMonthKey();
  const isCurrent = selectedMonth === currentMonth;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.pill,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Pressable
          accessibilityLabel="Previous month"
          onPress={() => setSelectedMonth(shiftMonthKey(selectedMonth, -1))}
          style={({ pressed }) => [styles.arrowBtn, pressed && { opacity: 0.6 }]}
        >
          <MaterialCommunityIcons name="chevron-left" size={20} color={theme.textSecondary} />
        </Pressable>

        <Pressable
          onPress={() => setSelectedMonth(currentMonth)}
          style={styles.labelWrap}
        >
          <Text style={[styles.label, { color: theme.textPrimary }]}>
            {formatMonthLabel(selectedMonth, false)}
          </Text>
        </Pressable>

        <Pressable
          accessibilityLabel="Next month"
          onPress={() => setSelectedMonth(shiftMonthKey(selectedMonth, 1))}
          style={({ pressed }) => [styles.arrowBtn, pressed && { opacity: 0.6 }]}
        >
          <MaterialCommunityIcons name="chevron-right" size={20} color={theme.textSecondary} />
        </Pressable>
      </View>

      {!isCurrent ? (
        <Pressable
          onPress={() => setSelectedMonth(currentMonth)}
          style={[
            styles.todayChip,
            { backgroundColor: theme.surfaceVariant, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.todayText, { color: theme.primary }]}>Today</Text>
        </Pressable>
      ) : rightBadgeText ? (
        <View
          style={[
            styles.daysBadge,
            { backgroundColor: theme.incomeSoft },
          ]}
        >
          <Text style={[styles.daysText, { color: theme.incomeBadgeText }]}>
            {rightBadgeText}
          </Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pill: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 999,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: 6,
  },
  arrowBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  todayChip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayText: {
    fontSize: 12,
    fontWeight: '600',
  },
  daysBadge: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daysText: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
