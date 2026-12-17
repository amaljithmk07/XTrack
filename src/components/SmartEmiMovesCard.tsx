import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CURRENCIES } from '../constants/categories';
import { useExpenses } from '../context/ExpenseContext';
import { EmiLoan } from '../types/expense';
import {
  buildSmartEmiPlan,
  calculateEmiSummary,
  simulateSmartEmiPayoff,
  simulateStepUpEmiPayoff,
} from '../utils/emi';
import { formatCurrency } from '../utils/format';

interface SmartEmiMovesCardProps {
  emis: EmiLoan[];
  monthlyIncome: number;
  onAskAi?: (prompt: string) => void;
}

type MovePreset =
  | 'step10'
  | 'double2x'
  | 'stepUp5'
  | 'oneExtraYear'
  | 'lump5k'
  | 'lump25k'
  | 'custom';

/**
 * Interactive Black & Gold card showing how to pay EMIs smarter
 * (Avalanche/Snowball priority, 2x Double-Up, +5%/yr Step-Up, and prepayment simulator).
 */
export const SmartEmiMovesCard: React.FC<SmartEmiMovesCardProps> = ({
  emis,
  monthlyIncome,
  onAskAi,
}) => {
  const { data, theme } = useExpenses();
  const currency = data.settings.currency;
  const symbol = CURRENCIES[currency].symbol;

  const activeEmis = useMemo(
    () => emis.filter((e) => !calculateEmiSummary(e).isCompleted),
    [emis]
  );

  const plan = useMemo(
    () => buildSmartEmiPlan(emis, monthlyIncome, currency),
    [emis, monthlyIncome, currency]
  );

  const defaultLoanId = plan.avalancheTarget?.id ?? activeEmis[0]?.id ?? '';
  const [selectedLoanId, setSelectedLoanId] = useState<string>(defaultLoanId);
  const [preset, setPreset] = useState<MovePreset>('step10');
  const [customMonthly, setCustomMonthly] = useState('2000');
  const [customLump, setCustomLump] = useState('0');
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    if (!activeEmis.some((e) => e.id === selectedLoanId)) {
      setSelectedLoanId(defaultLoanId);
    }
  }, [activeEmis, selectedLoanId, defaultLoanId]);

  const selectedLoan = useMemo(
    () => activeEmis.find((e) => e.id === selectedLoanId) ?? activeEmis[0] ?? null,
    [activeEmis, selectedLoanId]
  );

  const selectedSummary = useMemo(
    () => (selectedLoan ? calculateEmiSummary(selectedLoan) : null),
    [selectedLoan]
  );

  const { extraMonthly, lumpSum } = useMemo(() => {
    if (!selectedSummary) return { extraMonthly: 0, lumpSum: 0 };
    if (preset === 'step10') {
      return {
        extraMonthly: Math.max(500, Math.round(selectedSummary.monthlyEmi * 0.1)),
        lumpSum: 0,
      };
    }
    if (preset === 'double2x') {
      return {
        extraMonthly: Math.round(selectedSummary.monthlyEmi),
        lumpSum: 0,
      };
    }
    if (preset === 'stepUp5') {
      return { extraMonthly: 0, lumpSum: 0 };
    }
    if (preset === 'oneExtraYear') {
      return {
        extraMonthly: Math.max(200, Math.round(selectedSummary.monthlyEmi / 12)),
        lumpSum: 0,
      };
    }
    if (preset === 'lump5k') {
      return { extraMonthly: 0, lumpSum: 5000 };
    }
    if (preset === 'lump25k') {
      return { extraMonthly: 0, lumpSum: 25000 };
    }
    const m = Number.parseFloat(customMonthly.replace(/[^0-9.]/g, ''));
    const l = Number.parseFloat(customLump.replace(/[^0-9.]/g, ''));
    return {
      extraMonthly: Number.isFinite(m) && m > 0 ? m : 0,
      lumpSum: Number.isFinite(l) && l > 0 ? l : 0,
    };
  }, [preset, selectedSummary, customMonthly, customLump]);

  const simulation = useMemo(() => {
    if (!selectedLoan) return null;
    if (preset === 'stepUp5') {
      return simulateStepUpEmiPayoff(selectedLoan, 5);
    }
    return simulateSmartEmiPayoff(selectedLoan, extraMonthly, lumpSum);
  }, [selectedLoan, preset, extraMonthly, lumpSum]);

  const toneColor = (tone: 'gold' | 'green' | 'amber') => {
    if (tone === 'green') return { fg: theme.income, bg: theme.incomeSoft };
    if (tone === 'amber') return { fg: theme.warning, bg: theme.warningSoft };
    return { fg: theme.primaryBright, bg: theme.primarySoft };
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surfaceVariant, borderColor: theme.border },
      ]}
    >
      <Pressable
        onPress={() => setExpanded((prev) => !prev)}
        style={styles.headerRow}
      >
        <View style={styles.headerLeft}>
          <View style={[styles.iconCircle, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <MaterialCommunityIcons name="lightning-bolt" size={18} color={theme.isDark ? theme.primaryBright : theme.primary} />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Smart EMI payoff lab
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {selectedLoan
                ? 'Cut interest & finish loans sooner with smart prepayments'
                : 'Proven rules to pay off loans faster & save interest'}
            </Text>
          </View>
        </View>
        <MaterialCommunityIcons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={theme.textSecondary}
        />
      </Pressable>

      {expanded && (
        <>
          {/* Interactive What-If Simulator when user has active EMIs */}
          {selectedLoan && simulation && (
            <View
              style={[
                styles.simBox,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.simTopRow}>
                <View style={styles.simTitleRow}>
                  <MaterialCommunityIcons
                    name="calculator-variant-outline"
                    size={15}
                    color={theme.isDark ? theme.primaryBright : theme.primary}
                  />
                  <Text style={[styles.simTitle, { color: theme.isDark ? theme.primaryBright : theme.primary }]}>
                    PAYOFF SIMULATOR
                  </Text>
                </View>
                <Text style={[styles.simRateTag, { color: theme.textSecondary }]}>
                  {selectedLoan.annualInterestRate}% p.a.
                </Text>
              </View>

              {activeEmis.length > 1 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  {activeEmis.map((loan) => {
                    const active = loan.id === selectedLoan.id;
                    return (
                      <Pressable
                        key={loan.id}
                        onPress={() => setSelectedLoanId(loan.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? theme.primarySoft : theme.background,
                            borderColor: active ? theme.primary : theme.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? theme.primaryBright : theme.textSecondary },
                          ]}
                        >
                          {loan.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {(
                  [
                    { id: 'step10', label: '+10% / mo' },
                    { id: 'double2x', label: '2x Double EMI' },
                    { id: 'stepUp5', label: '+5%/yr Step-Up' },
                    { id: 'oneExtraYear', label: '+1 EMI / yr' },
                    { id: 'lump5k', label: `+${symbol}5,000 Now` },
                    { id: 'lump25k', label: `+${symbol}25,000 Now` },
                    { id: 'custom', label: 'Custom' },
                  ] as { id: MovePreset; label: string }[]
                ).map((item) => {
                  const active = preset === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setPreset(item.id)}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: active ? theme.primary : theme.surfaceElevated,
                          borderColor: active ? theme.primaryBright : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetText,
                          { color: active ? theme.primaryTextOnGold : theme.textSecondary },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {preset === 'custom' && (
                <View style={styles.customRow}>
                  <View style={styles.customCol}>
                    <Text style={[styles.customLabel, { color: theme.textMuted }]}>
                      Extra / month ({symbol})
                    </Text>
                    <TextInput
                      value={customMonthly}
                      onChangeText={setCustomMonthly}
                      keyboardType="decimal-pad"
                      placeholder="2000"
                      placeholderTextColor={theme.textMuted}
                      style={[
                        styles.customInput,
                        {
                          backgroundColor: theme.background,
                          borderColor: theme.border,
                          color: theme.textPrimary,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.customCol}>
                    <Text style={[styles.customLabel, { color: theme.textMuted }]}>
                      One-time prepay ({symbol})
                    </Text>
                    <TextInput
                      value={customLump}
                      onChangeText={setCustomLump}
                      keyboardType="decimal-pad"
                      placeholder="0"
                      placeholderTextColor={theme.textMuted}
                      style={[
                        styles.customInput,
                        {
                          backgroundColor: theme.background,
                          borderColor: theme.border,
                          color: theme.textPrimary,
                        },
                      ]}
                    />
                  </View>
                </View>
              )}

              <View
                style={[
                  styles.simStatsRow,
                  { backgroundColor: theme.surfaceLow, borderColor: theme.border },
                ]}
              >
                <View style={styles.simStat}>
                  <Text style={[styles.simStatLabel, { color: theme.textSecondary }]}>
                    Interest Saved
                  </Text>
                  <Text style={[styles.simStatVal, { color: theme.income }]}>
                    {formatCurrency(simulation.interestSaved, currency)}
                  </Text>
                </View>
                <View style={[styles.simDivider, { backgroundColor: theme.border }]} />
                <View style={styles.simStat}>
                  <Text style={[styles.simStatLabel, { color: theme.textSecondary }]}>
                    Time Cut
                  </Text>
                  <Text style={[styles.simStatVal, { color: theme.isDark ? theme.primaryBright : theme.primary }]}>
                    {simulation.monthsSaved} mo
                  </Text>
                </View>
                <View style={[styles.simDivider, { backgroundColor: theme.border }]} />
                <View style={styles.simStat}>
                  <Text style={[styles.simStatLabel, { color: theme.textSecondary }]}>
                    New Tenure
                  </Text>
                  <Text style={[styles.simStatVal, { color: theme.textPrimary }]}>
                    {simulation.newRemainingMonths}/{simulation.originalRemainingMonths} mo
                  </Text>
                </View>
              </View>

              <Text style={[styles.simFootNote, { color: theme.textSecondary }]}>
                {selectedLoan.annualInterestRate === 0
                  ? `No interest saved on 0% EMI—prepaying early just shortens tenure by ${simulation.monthsSaved} month(s).`
                  : preset === 'stepUp5'
                  ? `Stepping up your ${selectedLoan.name} payment by +5% every year cuts ${simulation.monthsSaved} months and saves ${formatCurrency(simulation.interestSaved, currency)} in interest.`
                  : preset === 'double2x'
                  ? `Paying 2x EMI (${formatCurrency((selectedSummary?.monthlyEmi ?? 0) * 2, currency)}/mo) on ${selectedLoan.name} saves ${formatCurrency(simulation.interestSaved, currency)} and finishes ${simulation.monthsSaved} mo faster.`
                  : `Paying +${formatCurrency(extraMonthly, currency)}/mo${lumpSum > 0 ? ` and ${formatCurrency(lumpSum, currency)} now` : ''} on ${selectedLoan.name} cuts ${formatCurrency(simulation.interestSaved, currency)} of future interest.`}
              </Text>
            </View>
          )}

          {/* Personalized Smart Moves Playbook */}
          <View style={styles.movesList}>
            {plan.moves.map((move) => {
              const palette = toneColor(move.tone);
              return (
                <View
                  key={move.id}
                  style={[
                    styles.moveRow,
                    { backgroundColor: theme.surfaceElevated },
                  ]}
                >
                  <View style={[styles.moveIconBox, { backgroundColor: palette.bg }]}>
                    <MaterialCommunityIcons name={move.icon} size={17} color={palette.fg} />
                  </View>
                  <View style={styles.moveBody}>
                    <View style={styles.moveTitleRow}>
                      <Text style={[styles.moveTitle, { color: theme.textPrimary }]}>
                        {move.title}
                      </Text>
                      <View style={[styles.moveBadge, { backgroundColor: palette.bg }]}>
                        <Text style={[styles.moveBadgeText, { color: palette.fg }]}>
                          {move.badge}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.moveDetail, { color: theme.textSecondary }]}>
                      {move.detail}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          {onAskAi && (
            <Pressable
              onPress={() =>
                onAskAi('Should I hold one EMI and pay double on another EMI?')
              }
              style={[
                styles.aiCta,
                { backgroundColor: theme.primarySoft, borderColor: theme.borderGold },
              ]}
            >
              <MaterialCommunityIcons
                name="chat-processing-outline"
                size={16}
                color={theme.primaryBright}
              />
              <Text style={[styles.aiCtaText, { color: theme.primaryBright }]}>
                Ask XTrack AI about Hold & Double EMI strategies
              </Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 16,
    gap: 14,
    position: 'relative',
    overflow: 'hidden',
  },
  topRim: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 11.5,
  },
  simBox: {
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  simTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  simTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  simTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  simRateTag: {
    fontSize: 11,
    fontWeight: '700',
  },
  chipRow: {
    gap: 7,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  customRow: {
    flexDirection: 'row',
    gap: 10,
  },
  customCol: {
    flex: 1,
    gap: 4,
  },
  customLabel: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  customInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  simStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  simStat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  simStatLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  simStatVal: {
    fontSize: 13.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  simDivider: {
    width: 1,
    height: 24,
  },
  simFootNote: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  movesList: {
    gap: 9,
  },
  moveRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    borderCurve: 'continuous',
  },
  moveIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  moveBody: {
    flex: 1,
    gap: 3,
  },
  moveTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  moveTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  moveBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  moveBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  moveDetail: {
    fontSize: 12,
    lineHeight: 17,
  },
  aiCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  aiCtaText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
