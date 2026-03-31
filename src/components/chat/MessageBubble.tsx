import React, {
  memo,
  useMemo,
  useEffect,
  useRef,
  useState,
  useImperativeHandle,
  forwardRef,
} from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { Message, ACCENT } from '../../types/chat';

// ─── Streaming cursor ─────────────────────────────────────────────────────────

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

// ─── Public handle (for streaming text updates via ref) ───────────────────────

export type MessageBubbleHandle = {
  appendToken: (token: string) => void;
  getText: () => string;
};

// ─── Bubble ───────────────────────────────────────────────────────────────────

type Props = { message: Message; isDark: boolean };

const MessageBubble = memo(
  forwardRef<MessageBubbleHandle, Props>(({ message, isDark }, ref) => {
    const isUser = message.sender === 'user';

    // Internal streaming text — only used when message.streaming === true
    const streamTextRef = useRef('');
    const [streamText, setStreamText] = useState('');

    useImperativeHandle(ref, () => ({
      appendToken(token: string) {
        streamTextRef.current += token;
        setStreamText(streamTextRef.current);
      },
      getText() {
        return streamTextRef.current;
      },
    }), []);

    // While streaming: show internally accumulated text
    // When done:       show message.text (finalized by parent, same content → no visual jump)
    const displayText = message.streaming ? streamText : message.text;

    const time = useMemo(
      () =>
        new Date(message.timestamp).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      [message.timestamp],
    );

    return (
      <View style={[styles.row, isUser ? styles.rowRight : styles.rowLeft]}>
        {!isUser && (
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>AI</Text>
          </View>
        )}
        <View
          style={[
            styles.bubble,
            isUser
              ? styles.bubbleUser
              : isDark
                ? styles.bubbleBotDark
                : styles.bubbleBot,
          ]}>
          <Text
            style={[
              styles.bubbleText,
              !isUser && (isDark ? styles.botTextDark : styles.botTextLight),
            ]}>
            {displayText}
            {message.streaming && <BlinkingCursor isDark={isDark} />}
          </Text>
          {!message.streaming && (
            <Text
              style={[
                styles.timestamp,
                !isUser && (isDark ? styles.timestampBotDark : styles.timestampBotLight),
              ]}>
              {time}
            </Text>
          )}
        </View>
      </View>
    );
  }),
);

export default MessageBubble;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  rowRight: { justifyContent: 'flex-end' },
  rowLeft: { justifyContent: 'flex-start' },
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
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleUser: { backgroundColor: ACCENT, borderBottomRightRadius: 4 },
  bubbleBot: {
    backgroundColor: '#fff',
    borderBottomLeftRadius: 4,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
  },
  bubbleBotDark: { backgroundColor: '#2A2A2A', borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 15, color: '#fff', lineHeight: 21 },
  botTextLight: { color: '#111' },
  botTextDark: { color: '#F0F0F0' },
  timestamp: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.65)',
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  timestampBotLight: { color: 'rgba(0,0,0,0.4)' },
  timestampBotDark: { color: 'rgba(255,255,255,0.4)' },
  cursor: { fontSize: 15, lineHeight: 21 },
});
