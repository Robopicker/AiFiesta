import React, {
  useState,
  useCallback,
  useRef,
  useEffect,
} from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  useColorScheme,
  ListRenderItemInfo,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ChatHeader from '../components/chat/ChatHeader';
import MessageBubble from '../components/chat/MessageBubble';
import StreamingBubble, { StreamingBubbleHandle } from '../components/chat/StreamingBubble';
import ChatInput from '../components/chat/ChatInput';
import { connectSSE, SSEConnection, CancelStream } from '../services/chatService';
import { Message } from '../types/chat';

let idCounter = 0;
const nextId = () => String(++idCounter);

const DRAIN_MS = 30;

export default function ChatScreen() {
  const isDark = useColorScheme() === 'dark';
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<Message>>(null);
  const streamingBubbleRef = useRef<StreamingBubbleHandle>(null);

  const sseRef = useRef<SSEConnection | null>(null);
  const cancelStreamRef = useRef<CancelStream | null>(null);
  const tokenQueueRef = useRef<string[]>([]);
  const drainRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sseFinishedRef = useRef(false);
  const activeBotIdRef = useRef<string | null>(null);
  const botTimestampRef = useRef(0);

  const isAtBottomRef = useRef(true);

  const [messages, setMessages] = useState<Message[]>([
    { id: nextId(), text: 'Hello! How can I help you today?', sender: 'bot', timestamp: Date.now() },
  ]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    sseRef.current = connectSSE(/* 'https://your-api.com' */);
    return () => sseRef.current?.disconnect();
  }, []);

  const scrollToBottom = useCallback((force = false) => {
    if (force || isAtBottomRef.current) {
      listRef.current?.scrollToEnd({ animated: true });
    }
  }, []);

  const handleScroll = useCallback(
    ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
      const distanceFromBottom =
        contentSize.height - layoutMeasurement.height - contentOffset.y;
      isAtBottomRef.current = distanceFromBottom < 60;
    },
    [],
  );

  const _cancelActive = useCallback(() => {
    cancelStreamRef.current?.();
    cancelStreamRef.current = null;

    if (drainRef.current) {
      clearInterval(drainRef.current);
      drainRef.current = null;
    }

    // Flush remaining queued tokens into the bubble ref so getText() is accurate
    const queued = tokenQueueRef.current.join('');
    if (queued) streamingBubbleRef.current?.appendToken(queued);
    tokenQueueRef.current = [];
    sseFinishedRef.current = false;

    return { finalText: streamingBubbleRef.current?.getText() ?? '', botId: activeBotIdRef.current };
  }, []);

  const stopTyping = useCallback(() => {
    const { finalText, botId } = _cancelActive();
    activeBotIdRef.current = null;

    setIsStreaming(false);
    if (botId) {
      setMessages(prev => [
        ...prev,
        { id: botId, text: finalText, sender: 'bot', timestamp: botTimestampRef.current },
      ]);
    }
    setIsTyping(false);
  }, [_cancelActive]);

  const sendMessage = useCallback(() => {
    const text = input.trim();
    if (!text) return;

    // Cancel current stream and commit partial bubble to list
    if (activeBotIdRef.current) {
      const { finalText, botId } = _cancelActive();
      setIsStreaming(false);
      if (botId) {
        setMessages(prev => [
          ...prev,
          { id: botId, text: finalText, sender: 'bot', timestamp: botTimestampRef.current },
        ]);
      }
    }

    setInput('');

    const botId = nextId();
    activeBotIdRef.current = botId;
    botTimestampRef.current = Date.now();
    sseFinishedRef.current = false;

    // Add only the user message to FlatList — bot message is handled by StreamingBubble
    setMessages(prev => [
      ...prev,
      { id: nextId(), text, sender: 'user', timestamp: Date.now() },
    ]);
    setIsStreaming(true);
    setIsTyping(true);

    isAtBottomRef.current = true;
    setTimeout(() => scrollToBottom(true), 150);

    // Drain loop — calls ref directly, NO setMessages, NO ChatScreen re-render
    drainRef.current = setInterval(() => {
      const token = tokenQueueRef.current.shift();

      if (token !== undefined) {
        streamingBubbleRef.current?.appendToken(token);
        return;
      }

      if (sseFinishedRef.current) {
        clearInterval(drainRef.current!);
        drainRef.current = null;
        cancelStreamRef.current = null;
        activeBotIdRef.current = null;

        const finalText = streamingBubbleRef.current?.getText() ?? '';

        // Atomically: hide streaming bubble + add finalized message to FlatList
        setIsStreaming(false);
        setMessages(prev => [
          ...prev,
          { id: botId, text: finalText, sender: 'bot', timestamp: botTimestampRef.current },
        ]);
        setIsTyping(false);

        // Scroll once — when the full response is done
        setTimeout(() => scrollToBottom(true), 50);
      }
    }, DRAIN_MS);

    cancelStreamRef.current = sseRef.current!.sendMessage(
      text,
      token => tokenQueueRef.current.push(token),
      () => { sseFinishedRef.current = true; },
    );
  }, [input, _cancelActive, scrollToBottom]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Message>) => (
      <MessageBubble message={item} isDark={isDark} />
    ),
    [isDark],
  );

  const keyExtractor = useCallback((item: Message) => item.id, []);

  // Stable ref so FlatList never sees a new prop reference for the footer
  const listFooter = isStreaming
    ? <StreamingBubble ref={streamingBubbleRef} isDark={isDark} />
    : null;

  return (
    <KeyboardAvoidingView
      style={[styles.container, isDark && styles.containerDark]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={insets.top}>
      <ChatHeader isDark={isDark} />

      {/*
        FlatList: finalized messages only.
        Never re-renders during streaming — zero flicker.
      */}
      <FlatList
        ref={listRef}
        data={messages}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={100}
        ListFooterComponent={listFooter}
        removeClippedSubviews
        maxToRenderPerBatch={15}
        windowSize={10}
      />

      <ChatInput
        value={input}
        isDark={isDark}
        isTyping={isTyping}
        onChangeText={setInput}
        onSend={sendMessage}
        onStop={stopTyping}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  containerDark: { backgroundColor: '#121212' },
  listContent: { paddingHorizontal: 12, paddingTop: 16, paddingBottom: 24, gap: 10 },
});
