import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { useExpenses } from '../context/ExpenseContext';
import { MonthlyTrendPoint } from '../types/expense';
import { formatCompactCurrency } from '../utils/format';

interface MonthlyBarChartProps {
  points: MonthlyTrendPoint[];
}

export const MonthlyBarChart: React.FC<MonthlyBarChartProps> = ({ points }) => {
  const { theme, data } = useExpenses();

  const width = 320;
  const height = 164;
  const padTop = 14;
  const padBottom = 26;
  const padLeft = 42;
  const padRight = 8;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxVal = Math.max(
    100,
    ...points.flatMap((p) => [p.income, p.expense])
  );

  const groupW = chartW / Math.max(1, points.length);
  const barW = Math.min(13, groupW * 0.28);
  const gap = 4;

  const gridLevels = [0, 0.5, 1];

  return (
    <View style={styles.container}>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: theme.income }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>Income</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: theme.expense }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>Expense</Text>
        </View>
      </View>

      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {gridLevels.map((lvl) => {
          const y = padTop + chartH * (1 - lvl);
          return (
            <React.Fragment key={lvl}>
              <Line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={theme.border}
                strokeDasharray={lvl === 0 ? undefined : '3 3'}
                strokeWidth={1}
              />
              <SvgText
                x={padLeft - 6}
                y={y + 4}
                fontSize={10}
                fill={theme.textMuted}
                textAnchor="end"
              >
                {formatCompactCurrency(maxVal * lvl, data.settings.currency)}
              </SvgText>
            </React.Fragment>
          );
        })}

        {points.map((pt, idx) => {
          const groupCenter = padLeft + groupW * idx + groupW / 2;
          const incH = (pt.income / maxVal) * chartH;
          const expH = (pt.expense / maxVal) * chartH;
          const baseY = padTop + chartH;

          return (
            <React.Fragment key={pt.monthKey}>
              <Rect
                x={groupCenter - barW - gap / 2}
                y={baseY - incH}
                width={barW}
                height={Math.max(2, incH)}
                rx={4}
                fill={theme.income}
              />
              <Rect
                x={groupCenter + gap / 2}
                y={baseY - expH}
                width={barW}
                height={Math.max(2, expH)}
                rx={4}
                fill={theme.expense}
              />
              <SvgText
                x={groupCenter}
                y={height - 6}
                fontSize={11}
                fontWeight="600"
                fill={theme.textSecondary}
                textAnchor="middle"
              >
                {pt.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
