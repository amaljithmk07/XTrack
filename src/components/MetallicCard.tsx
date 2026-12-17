import React, { useId } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useExpenses } from '../context/ExpenseContext';

interface MetallicCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  borderRadius?: number;
}

/**
 * Stitch Precision Ledger Deep Cobalt hero surface with subtle tonal sheen
 * and crisp hairline border.
 */
export const MetallicCard: React.FC<MetallicCardProps> = ({
  children,
  style,
  borderRadius = 14,
}) => {
  const { theme } = useExpenses();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const baseGradId = `cobalt-base-${uid}`;
  const glowGradId = `cobalt-glow-${uid}`;

  const gradStart = theme.isDark ? '#122B72' : '#0037B0';
  const gradEnd = theme.isDark ? '#1D4ED8' : '#0D43C7';

  return (
    <View
      style={[
        styles.shell,
        {
          borderRadius,
          borderColor: theme.heroBorder,
          backgroundColor: theme.heroBg,
        },
        style,
      ]}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id={baseGradId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={gradStart} stopOpacity="1" />
              <Stop offset="1" stopColor={gradEnd} stopOpacity="1" />
            </LinearGradient>
            <RadialGradient id={glowGradId} cx="0.9" cy="0.1" r="0.68">
              <Stop offset="0" stopColor="#CAD3FF" stopOpacity="0.16" />
              <Stop offset="1" stopColor="#0037B0" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill={`url(#${baseGradId})`} />
          <Rect x="0" y="0" width="100" height="100" fill={`url(#${glowGradId})`} />
        </Svg>
      </View>

      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  shell: {
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
});
