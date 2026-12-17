import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const ENTER_EASING = Easing.bezier(0.2, 0, 0, 1);

interface FadeSlideViewProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  offset?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Crisp Stitch Precision Ledger entrance transition (opacity + subtle vertical glide).
 */
export const FadeSlideView: React.FC<FadeSlideViewProps> = ({
  children,
  delay = 0,
  duration = 240,
  offset = 12,
  style,
}) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offset)).current;

  useEffect(() => {
    opacity.setValue(0);
    translateY.setValue(offset);

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: ENTER_EASING,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: ENTER_EASING,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]);

    anim.start();
    return () => anim.stop();
  }, [delay, duration, offset, opacity, translateY]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};

interface ScalePressableProps extends Omit<PressableProps, 'style'> {
  children: React.ReactNode;
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Tactile 100ms spring press feedback matching Stitch state-change micro-interactions.
 */
export const ScalePressable: React.FC<ScalePressableProps> = ({
  children,
  scaleTo = 0.96,
  style,
  containerStyle,
  onPressIn,
  onPressOut,
  ...rest
}) => {
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (toValue: number) => {
    Animated.timing(scale, {
      toValue,
      duration: 100,
      easing: Easing.out(Easing.quad),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  };

  return (
    <Animated.View style={[containerStyle, { transform: [{ scale }] }]}>
      <Pressable
        {...rest}
        onPressIn={(e) => {
          animateTo(scaleTo);
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          animateTo(1);
          onPressOut?.(e);
        }}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
};

interface AnimatedProgressBarProps {
  /** Progress fraction in [0, 1]. */
  progress: number;
  trackColor: string;
  fillColor: string;
  height?: number;
  borderRadius?: number;
  delay?: number;
}

/**
 * Smoothly animated progress fill for budgets, hero cashflow, 50/30/20 splits, and EMIs.
 */
export const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  progress,
  trackColor,
  fillColor,
  height = 7,
  borderRadius = 999,
  delay = 80,
}) => {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timing = Animated.timing(anim, {
      toValue: clamped,
      duration: 420,
      delay,
      easing: ENTER_EASING,
      useNativeDriver: false,
    });
    timing.start();
    return () => timing.stop();
  }, [anim, clamped, delay]);

  const width = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      style={[
        styles.track,
        {
          height,
          borderRadius,
          backgroundColor: trackColor,
        },
      ]}
    >
      <Animated.View
        style={{
          height: '100%',
          borderRadius,
          backgroundColor: fillColor,
          width,
        }}
      />
    </View>
  );
};

interface PulseDotProps {
  color: string;
  size?: number;
}

/**
 * Subtle live-status pulse dot for active Gemini AI and real-time indicators.
 */
export const PulseDot: React.FC<PulseDotProps> = ({ color, size = 7 }) => {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 950,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 950,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity: pulse,
      }}
    />
  );
};

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
});
