import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  useEffect,
  memo,
} from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { ACCENT } from '../../types/chat';

export type StreamingBubbleHandle = {
  appendToken: (token: string) => void;
  getText: () => string;
};

type Props = { isDark: boolean };

const BlinkingCursor = memo(({ isDark }: { isDark: boolean }) => {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);

  return (
    <Animated.Text style={[styles.cursor, { color: isDark ? '#F0F0F0' : '#333', opacity }]}>
      {' |'}
    </Animated.Text>
  );
});

const StreamingBubble = forwardRef<StreamingBubbleHandle, Props>(
  ({ isDark }, ref) => {
    const [text, setText] = useState('');
    const textRef = useRef('');

    useImperativeHandle(ref, () => ({
      appendToken(token: string) {
        textRef.current += token;
        setText(textRef.current);
      },
      getText() {
        return textRef.current;
      },
    }));

    return (
      <View style={styles.row}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>AI</Text>
        </View>
        <View style={[styles.bubble, isDark ? styles.bubbleDark : styles.bubbleLight]}>
          <Text style={[styles.bubbleText, isDark ? styles.textDark : styles.textLight]}>
            {text}
            <BlinkingCursor isDark={isDark} />
          </Text>
        </View>
      </View>
    );
  },
);

export default StreamingBubble;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 12, paddingBottom: 8 },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 10 },
  bubble: {
    maxWidth: '75%',
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleLight: {
    backgroundColor: '#fff',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
  },
  bubbleDark: { backgroundColor: '#2A2A2A' },
  bubbleText: { fontSize: 15, lineHeight: 21 },
  textLight: { color: '#111' },
  textDark: { color: '#F0F0F0' },
  cursor: { fontSize: 15, lineHeight: 21 },
});
