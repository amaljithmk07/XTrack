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
 * Brushed obsidian & champagne-gold metallic surface with soft radial sheen
 * and top glass specular highlight for flagship FinTech hero cards.
 */
export const MetallicCard: React.FC<MetallicCardProps> = ({
  children,
  style,
  borderRadius = 26,
}) => {
  const { theme } = useExpenses();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const baseGradId = `metal-base-${uid}`;
  const glowGradId = `metal-glow-${uid}`;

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
              <Stop offset="0" stopColor="#1B1811" stopOpacity="1" />
              <Stop offset="0.48" stopColor="#0E0D11" stopOpacity="1" />
              <Stop offset="1" stopColor="#16130C" stopOpacity="1" />
            </LinearGradient>
            <RadialGradient id={glowGradId} cx="0.86" cy="0.14" r="0.72">
              <Stop offset="0" stopColor="#E6C365" stopOpacity="0.24" />
              <Stop offset="0.55" stopColor="#C8A03B" stopOpacity="0.06" />
              <Stop offset="1" stopColor="#000000" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill={`url(#${baseGradId})`} />
          <Rect x="0" y="0" width="100" height="100" fill={`url(#${glowGradId})`} />
        </Svg>
      </View>

      {/* Top specular metallic hairline */}
      <View pointerEvents="none" style={styles.topSpecular} />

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
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.42,
    shadowRadius: 24,
    elevation: 8,
  },
  topSpecular: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1,
    backgroundColor: 'rgba(247, 221, 141, 0.36)',
  },
});
