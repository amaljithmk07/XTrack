import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { useExpenses } from '../context/ExpenseContext';
import { CategorySlice } from '../types/expense';
import { formatCurrency } from '../utils/format';

interface DonutChartProps {
  slices: CategorySlice[];
  totalAmount: number;
  centerLabel: string;
}

export const DonutChart: React.FC<DonutChartProps> = ({
  slices,
  totalAmount,
  centerLabel,
}) => {
  const { theme, data } = useExpenses();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const size = 190;
  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  const selectedSlice = slices.find((s) => s.category.id === selectedId) ?? null;

  let cumulativePercent = 0;

  return (
    <View style={styles.wrapper}>
      <View style={styles.chartBox}>
        <Svg width={size} height={size}>
          <G rotation="-90" origin={`${center}, ${center}`}>
            <Circle
              cx={center}
              cy={center}
              r={radius}
              stroke={theme.border}
              strokeWidth={strokeWidth}
              fill="transparent"
            />
            {slices.map((slice) => {
              const fraction = totalAmount > 0 ? slice.total / totalAmount : 0;
              const strokeLength = Math.max(0, fraction * circumference);
              const dashArray = `${strokeLength} ${circumference}`;
              const dashOffset = -cumulativePercent * circumference;
              cumulativePercent += fraction;
              const isSelected = selectedSlice?.category.id === slice.category.id;

              return (
                <Circle
                  key={slice.category.id}
                  cx={center}
                  cy={center}
                  r={radius}
                  stroke={slice.category.color}
                  strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                  fill="transparent"
                  opacity={selectedSlice && !isSelected ? 0.35 : 1}
                />
              );
            })}
          </G>
        </Svg>

        <View pointerEvents="none" style={styles.centerOverlay}>
          <Text numberOfLines={1} style={[styles.centerCaption, { color: theme.textMuted }]}>
            {selectedSlice ? selectedSlice.category.name : centerLabel}
          </Text>
          <Text numberOfLines={1} style={[styles.centerValue, { color: theme.textPrimary }]}>
            {formatCurrency(
              selectedSlice ? selectedSlice.total : totalAmount,
              data.settings.currency
            )}
          </Text>
          {selectedSlice && (
            <Text style={[styles.centerPct, { color: selectedSlice.category.color }]}>
              {selectedSlice.percentage.toFixed(1)}%
            </Text>
          )}
        </View>
      </View>

      <View style={styles.legend}>
        {slices.map((slice) => {
          const isSelected = selectedSlice?.category.id === slice.category.id;
          return (
            <Pressable
              key={slice.category.id}
              onPress={() =>
                setSelectedId((prev) =>
                  prev === slice.category.id ? null : slice.category.id
                )
              }
              style={[
                styles.legendRow,
                {
                  backgroundColor: isSelected ? theme.surfaceElevated : 'transparent',
                  borderColor: isSelected ? slice.category.color : 'transparent',
                },
              ]}
            >
              <View style={styles.legendLeft}>
                <View style={[styles.dot, { backgroundColor: slice.category.color }]} />
                <Text numberOfLines={1} style={[styles.legendName, { color: theme.textPrimary }]}>
                  {slice.category.name}
                </Text>
              </View>
              <View style={styles.legendRight}>
                <Text style={[styles.legendAmount, { color: theme.textPrimary }]}>
                  {formatCurrency(slice.total, data.settings.currency)}
                </Text>
                <Text style={[styles.legendPct, { color: theme.textMuted }]}>
                  {slice.percentage.toFixed(0)}%
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: 16,
  },
  chartBox: {
    width: 190,
    height: 190,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerOverlay: {
    position: 'absolute',
    width: 120,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  centerCaption: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  centerValue: {
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  centerPct: {
    fontSize: 12,
    fontWeight: '700',
  },
  legend: {
    width: '100%',
    gap: 6,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendName: {
    fontSize: 14,
    fontWeight: '500',
    flexShrink: 1,
  },
  legendRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  legendAmount: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  legendPct: {
    fontSize: 12,
    width: 34,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
