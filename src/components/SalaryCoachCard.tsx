import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useExpenses } from '../context/ExpenseContext';
import { AdviceTone, SalaryAllocation } from '../utils/advisor';
import { formatCurrency } from '../utils/format';

interface SalaryCoachCardProps {
  analysis: SalaryAllocation;
  compact?: boolean;
}

export const SalaryCoachCard: React.FC<SalaryCoachCardProps> = ({
  analysis,
  compact = false,
}) => {
  const { theme, data } = useExpenses();
  const currency = data.settings.currency;

  const tonePalette = (tone: AdviceTone) => {
    switch (tone) {
      case 'good':
        return {
          color: theme.income,
          bg: theme.incomeSoft,
          icon: 'check-circle-outline' as const,
        };
      case 'warning':
        return {
          color: theme.warning,
          bg: theme.warningSoft,
          icon: 'alert-circle-outline' as const,
        };
      case 'alert':
        return {
          color: theme.expense,
          bg: theme.expenseSoft,
          icon: 'shield-alert-outline' as const,
        };
      default:
        return {
          color: theme.primaryBright,
          bg: theme.primarySoft,
          icon: 'lightbulb-on-outline' as const,
        };
    }
  };

  const items = compact ? analysis.advice.slice(0, 2) : analysis.advice;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.borderGold },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <MaterialCommunityIcons name="crown-outline" size={18} color={theme.primaryBright} />
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Salary & Spend Advisor
          </Text>
        </View>
        {analysis.income > 0 && (
          <Text style={[styles.benchmarkText, { color: theme.primary }]}>
            50 / 30 / 20 Guide
          </Text>
        )}
      </View>

      {analysis.income > 0 && (
        <View style={[styles.splitBarWrap, { backgroundColor: theme.surfaceElevated }]}>
          <View style={styles.splitPills}>
            <View style={styles.splitStat}>
              <View style={[styles.dot, { backgroundColor: theme.primary }]} />
              <Text style={[styles.splitLabel, { color: theme.textSecondary }]}>
                Needs {analysis.needsPct.toFixed(0)}%
              </Text>
            </View>
            <View style={styles.splitStat}>
              <View style={[styles.dot, { backgroundColor: theme.warning }]} />
              <Text style={[styles.splitLabel, { color: theme.textSecondary }]}>
                Wants {analysis.wantsPct.toFixed(0)}%
              </Text>
            </View>
            <View style={styles.splitStat}>
              <View style={[styles.dot, { backgroundColor: theme.income }]} />
              <Text style={[styles.splitLabel, { color: theme.textSecondary }]}>
                Saved {analysis.savingsPct.toFixed(0)}%
              </Text>
            </View>
          </View>

          <View style={[styles.barTrack, { backgroundColor: theme.border }]}>
            {analysis.needsPct > 0 && (
              <View
                style={[
                  styles.barSeg,
                  {
                    width: `${Math.min(100, analysis.needsPct)}%` as `${number}%`,
                    backgroundColor: theme.primary,
                  },
                ]}
              />
            )}
            {analysis.wantsPct > 0 && (
              <View
                style={[
                  styles.barSeg,
                  {
                    width: `${Math.min(100, analysis.wantsPct)}%` as `${number}%`,
                    backgroundColor: theme.warning,
                  },
                ]}
              />
            )}
            {analysis.savingsPct > 0 && (
              <View
                style={[
                  styles.barSeg,
                  {
                    width: `${Math.min(100, analysis.savingsPct)}%` as `${number}%`,
                    backgroundColor: theme.income,
                  },
                ]}
              />
            )}
          </View>

          {!compact && (
            <View style={styles.targetHintRow}>
              <Text style={[styles.targetHint, { color: theme.textMuted }]}>
                Target: {formatCurrency(analysis.income * 0.5, currency)} Needs ·{' '}
                {formatCurrency(analysis.income * 0.3, currency)} Wants ·{' '}
                {formatCurrency(analysis.targetSavingsAmount, currency)} Save
              </Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.adviceList}>
        {items.map((item) => {
          const pal = tonePalette(item.tone);
          return (
            <View
              key={item.id}
              style={[
                styles.adviceRow,
                { backgroundColor: theme.background, borderColor: theme.border },
              ]}
            >
              <View style={[styles.adviceIcon, { backgroundColor: pal.bg }]}>
                <MaterialCommunityIcons name={pal.icon} size={18} color={pal.color} />
              </View>
              <View style={styles.adviceBody}>
                <View style={styles.adviceTop}>
                  <Text style={[styles.adviceTitle, { color: theme.textPrimary }]}>
                    {item.title}
                  </Text>
                  {item.badge && (
                    <View style={[styles.badge, { backgroundColor: pal.bg }]}>
                      <Text style={[styles.badgeText, { color: pal.color }]}>
                        {item.badge}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.adviceMessage, { color: theme.textSecondary }]}>
                  {item.message}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  benchmarkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  splitBarWrap: {
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  splitPills: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  splitStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  splitLabel: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    height: 8,
    borderRadius: 4,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  barSeg: {
    height: '100%',
  },
  targetHintRow: {
    marginTop: 2,
  },
  targetHint: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  adviceList: {
    gap: 8,
  },
  adviceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  adviceIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  adviceBody: {
    flex: 1,
    gap: 4,
  },
  adviceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  adviceTitle: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  adviceMessage: {
    fontSize: 13,
    lineHeight: 18,
  },
});
