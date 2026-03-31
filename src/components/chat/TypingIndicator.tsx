import React, { memo, useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { ACCENT } from '../../types/chat';

const DOT_SIZE = 8;
const ANIMATION_DELAY = 200;

const Dot = memo(({ delay }: { delay: number }) => {
  const translateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const bounce = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(translateY, {
          toValue: -6,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.delay(ANIMATION_DELAY * 3),
      ]),
    );
    bounce.start();
    return () => bounce.stop();
  }, [delay, translateY]);

  return (
    <Animated.View
      style={[styles.dot, { transform: [{ translateY }] }]}
    />
  );
});

const TypingIndicator = memo(() => (
  <View style={styles.row}>
    <View style={styles.avatar}>
      <View style={styles.avatarInner} />
    </View>
    <View style={styles.bubble}>
      <Dot delay={0} />
      <Dot delay={ANIMATION_DELAY} />
      <Dot delay={ANIMATION_DELAY * 2} />
    </View>
  </View>
));

export default TypingIndicator;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 4,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInner: {
    width: 14,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#fff',
  },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#fff',
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    backgroundColor: '#999',
  },
});
