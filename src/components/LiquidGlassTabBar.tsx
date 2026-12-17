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
          backdropFilter: 'blur(22px) saturate(170%)',
          WebkitBackdropFilter: 'blur(22px) saturate(170%)',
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
      {/* Stitch Floating Pill Navigation Dock */}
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
            intensity={55}
            tint={theme.isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
            blurMethod="dimezisBlurViewSdk31Plus"
            blurTarget={blurTargetRef}
            style={StyleSheet.absoluteFill}
          />
        )}

        <View style={styles.tabsRow}>
          {items.map((item) => {
            const active = item.key === activeKey;
            return (
              <Pressable
                key={item.key}
                onPress={() => onSelect(item.key)}
                style={({ pressed }) => [
                  styles.tabBtn,
                  active && {
                    backgroundColor: theme.glassActivePill,
                    borderColor: theme.glassActiveBorder,
                  },
                  pressed && { transform: [{ scale: 0.95 }] },
                ]}
              >
                <MaterialCommunityIcons
                  name={active ? item.activeIcon : item.icon}
                  size={19}
                  color={active ? '#FFFFFF' : theme.textSecondary}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    {
                      color: active ? '#FFFFFF' : theme.textSecondary,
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

      {/* Detached Quick-Add Cobalt Orb */}
      <Pressable
        accessibilityLabel="Add transaction"
        onPress={onPressAdd}
        style={({ pressed }) => [
          styles.orbWrap,
          {
            borderColor: theme.heroBorder,
            backgroundColor: theme.primary,
            transform: [{ scale: pressed ? 0.92 : 1 }],
          },
        ]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="orb-cobalt-grad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#2563EB" stopOpacity="1" />
                <Stop offset="1" stopColor="#0037B0" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill="url(#orb-cobalt-grad)" />
          </Svg>
        </View>
        <MaterialCommunityIcons
          name="plus"
          size={24}
          color="#FFFFFF"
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
    gap: 8,
    zIndex: 30,
  },
  pillShell: {
    flex: 1,
    height: 58,
    borderRadius: 999,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'center',
    shadowColor: '#0B162C',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    gap: 3,
  },
  tabBtn: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
  },
  tabLabel: {
    fontSize: 10.5,
    letterSpacing: 0.1,
  },
  orbWrap: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#0037B0',
    shadowOpacity: 0.30,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 10,
  },
});
