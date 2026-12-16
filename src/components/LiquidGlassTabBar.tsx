import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import React, { ComponentRef, RefObject } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useExpenses } from '../context/ExpenseContext';

export interface GlassTabItem<K extends string> {
  key: K;
  label: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  activeIcon: keyof typeof MaterialCommunityIcons.glyphMap;
}

interface LiquidGlassTabBarProps<K extends string> {
  items: GlassTabItem<K>[];
  activeKey: K;
  bottomInset: number;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onSelect: (key: K) => void;
  onPressAdd: () => void;
}

export function LiquidGlassTabBar<K extends string>({
  items,
  activeKey,
  bottomInset,
  blurTargetRef,
  onSelect,
  onPressAdd,
}: LiquidGlassTabBarProps<K>) {
  const { theme } = useExpenses();

  const webGlassStyle =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(28px) saturate(190%)',
          WebkitBackdropFilter: 'blur(28px) saturate(190%)',
        } as Record<string, string>)
      : undefined;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.dockWrap,
        { bottom: Math.max(bottomInset, 12) },
      ]}
    >
      {/* Floating Liquid Glass Capsule */}
      <View
        style={[
          styles.pillShell,
          {
            borderColor: theme.glassBorder,
            backgroundColor: theme.glassBg,
          },
          webGlassStyle,
        ]}
      >
        {Platform.OS !== 'web' && (
          <BlurView
            intensity={65}
            tint={theme.isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
            blurMethod="dimezisBlurViewSdk31Plus"
            blurTarget={blurTargetRef}
            style={StyleSheet.absoluteFill}
          />
        )}

        {/* Specular Top Rim Highlight */}
        <View
          pointerEvents="none"
          style={[styles.topRim, { backgroundColor: theme.glassTopHighlight }]}
        />

        <View style={styles.tabsRow}>
          {items.map((item) => {
            const active = item.key === activeKey;
            return (
              <Pressable
                key={item.key}
                onPress={() => onSelect(item.key)}
                style={({ pressed }) => [
                  styles.tabBtn,
                  active && [
                    styles.tabBtnActive,
                    {
                      backgroundColor: theme.glassActivePill,
                      borderColor: theme.glassActiveBorder,
                    },
                  ],
                  pressed && { transform: [{ scale: 0.94 }] },
                ]}
              >
                <MaterialCommunityIcons
                  name={active ? item.activeIcon : item.icon}
                  size={20}
                  color={active ? theme.primaryBright : theme.textMuted}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    {
                      color: active ? theme.primaryBright : theme.textMuted,
                      fontWeight: active ? '700' : '600',
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Detached iOS Liquid Glass Brushed-Gold Quick-Add Orb */}
      <Pressable
        accessibilityLabel="Add transaction"
        onPress={onPressAdd}
        style={({ pressed }) => [
          styles.orbWrap,
          {
            borderColor: theme.primaryBright,
            backgroundColor: theme.primary,
            transform: [{ scale: pressed ? 0.92 : 1 }],
          },
        ]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="orb-gold-grad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#FCE9A6" stopOpacity="1" />
                <Stop offset="0.52" stopColor="#DFB94C" stopOpacity="1" />
                <Stop offset="1" stopColor="#B4881F" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill="url(#orb-gold-grad)" />
          </Svg>
        </View>
        <View
          pointerEvents="none"
          style={[styles.orbHighlight, { backgroundColor: 'rgba(255,255,255,0.42)' }]}
        />
        <MaterialCommunityIcons
          name="plus"
          size={26}
          color={theme.primaryTextOnGold}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  dockWrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    zIndex: 30,
  },
  pillShell: {
    flex: 1,
    height: 60,
    borderRadius: 30,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  topRim: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1,
    opacity: 0.7,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    gap: 2,
  },
  tabBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
  },
  tabBtnActive: {
    shadowColor: '#DFB94C',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  tabLabel: {
    fontSize: 10,
    letterSpacing: 0.1,
  },
  orbWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#DFB94C',
    shadowOpacity: 0.42,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
  orbHighlight: {
    position: 'absolute',
    top: 2,
    left: 12,
    right: 12,
    height: 12,
    borderRadius: 10,
    opacity: 0.55,
  },
});
