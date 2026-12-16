import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import React, { ComponentRef, RefObject } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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

      {/* Detached iOS Liquid Glass Quick-Add Orb */}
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
        <View
          pointerEvents="none"
          style={[styles.orbHighlight, { backgroundColor: 'rgba(255,255,255,0.34)' }]}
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
    height: 62,
    borderRadius: 31,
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
    left: 18,
    right: 18,
    height: 1,
    opacity: 0.65,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    gap: 2,
  },
  tabBtn: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
  },
  tabBtnActive: {
    shadowColor: '#D4AF37',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  tabLabel: {
    fontSize: 10,
    letterSpacing: 0.1,
  },
  orbWrap: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#D4AF37',
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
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
