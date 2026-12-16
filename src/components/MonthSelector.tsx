import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useExpenses } from '../context/ExpenseContext';
import { formatMonthLabel, getCurrentMonthKey, shiftMonthKey } from '../utils/format';

export const MonthSelector: React.FC = () => {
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
          <MaterialCommunityIcons name="chevron-left" size={20} color={theme.primaryBright} />
        </Pressable>

        <Pressable
          onPress={() => setSelectedMonth(currentMonth)}
          style={styles.labelWrap}
        >
          <MaterialCommunityIcons name="calendar-month-outline" size={16} color={theme.primary} />
          <Text style={[styles.label, { color: theme.textPrimary }]}>
            {formatMonthLabel(selectedMonth, true)}
          </Text>
        </Pressable>

        <Pressable
          accessibilityLabel="Next month"
          onPress={() => setSelectedMonth(shiftMonthKey(selectedMonth, 1))}
          style={({ pressed }) => [styles.arrowBtn, pressed && { opacity: 0.6 }]}
        >
          <MaterialCommunityIcons name="chevron-right" size={20} color={theme.primaryBright} />
        </Pressable>
      </View>

      {!isCurrent && (
        <Pressable
          onPress={() => setSelectedMonth(currentMonth)}
          style={[
            styles.todayChip,
            { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
          ]}
        >
          <Text style={[styles.todayText, { color: theme.primaryBright }]}>Today</Text>
        </Pressable>
      )}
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
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 22,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: 6,
  },
  arrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  label: {
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  todayChip: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
