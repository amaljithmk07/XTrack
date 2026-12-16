import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ThemeColors } from '../theme/colors';

interface SheetHandleProps {
  theme: ThemeColors;
}

/**
 * Reusable iPhone-style bottom-sheet drag indicator and top specular glass rim.
 */
export const SheetHandle: React.FC<SheetHandleProps> = ({ theme }) => (
  <View style={styles.wrap}>
    <View style={[styles.topRim, { backgroundColor: theme.glassTopHighlight }]} />
    <View style={[styles.pill, { backgroundColor: theme.glassBorder }]} />
  </View>
);

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
    position: 'relative',
  },
  topRim: {
    position: 'absolute',
    top: 0,
    left: 28,
    right: 28,
    height: 1,
  },
  pill: {
    width: 38,
    height: 4.5,
    borderRadius: 3,
    opacity: 0.9,
  },
});
