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
  Keyboard,
} from 'react-native';
import ChatHeader from '../components/chat/ChatHeader';
import MessageBubble, { MessageBubbleHandle } from '../components/chat/MessageBubble';
import ChatInput from '../components/chat/ChatInput';
import { connectSSE, SSEConnection, CancelStream } from '../services/chatService';
import { Message } from '../types/chat';

let idCounter = 0;
const nextId = () => String(++idCounter);

const DRAIN_MS = 30;

export default function ChatScreen() {
  const isDark = useColorScheme() === 'dark';
  const listRef = useRef<FlatList<Message>>(null);

  // Ref to the currently streaming MessageBubble — drain writes here directly
  const activeBubbleRef = useRef<MessageBubbleHandle | null>(null);

  const sseRef = useRef<SSEConnection | null>(null);
  const cancelStreamRef = useRef<CancelStream | null>(null);
  const tokenQueueRef = useRef<string[]>([]);
  const drainRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sseFinishedRef = useRef(false);
  const activeBotIdRef = useRef<string | null>(null);

  const isAtBottomRef = useRef(true);

  const [keyboardSpace, setKeyboardSpace] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      e => setKeyboardSpace(e.endCoordinates.height),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardSpace(0),
    );
    return () => { show.remove(); hide.remove(); };
  }, []);

  const [messages, setMessages] = useState<Message[]>([
    { id: nextId(), text: 'Hello! How can I help you today?', sender: 'bot', timestamp: Date.now() },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    sseRef.current = connectSSE();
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

    // Flush remaining queue directly into the bubble
    const queued = tokenQueueRef.current.join('');
    if (queued) activeBubbleRef.current?.appendToken(queued);
    tokenQueueRef.current = [];
    sseFinishedRef.current = false;

    return {
      finalText: activeBubbleRef.current?.getText() ?? '',
      botId: activeBotIdRef.current,
    };
  }, []);

  const stopTyping = useCallback(() => {
    const { finalText, botId } = _cancelActive();
    activeBotIdRef.current = null;
    activeBubbleRef.current = null;

    // Finalize the streaming bubble in-place — same component, no remount
    setMessages(prev =>
      prev.map(m =>
        m.id === botId ? { ...m, text: finalText, streaming: false } : m,
      ),
    );
    setIsTyping(false);
  }, [_cancelActive]);

  const sendMessage = useCallback(() => {
    const text = input.trim();
    if (!text) return;

    // Cancel any active stream and finalize its bubble
    if (activeBotIdRef.current) {
      const { finalText, botId } = _cancelActive();
      activeBotIdRef.current = null;
      activeBubbleRef.current = null;
      setMessages(prev =>
        prev.map(m =>
          m.id === botId ? { ...m, text: finalText, streaming: false } : m,
        ),
      );
    }

    setInput('');

    const botId = nextId();
    activeBotIdRef.current = botId;
    sseFinishedRef.current = false;

    // Both user msg and empty bot placeholder added at once
    setMessages(prev => [
      ...prev,
      { id: nextId(), text, sender: 'user', timestamp: Date.now() },
      { id: botId, text: '', sender: 'bot', timestamp: Date.now(), streaming: true },
    ]);
    setIsTyping(true);

    isAtBottomRef.current = true;
    setTimeout(() => scrollToBottom(true), 150);

    // Drain — writes tokens directly into the bubble ref, zero setMessages calls
    drainRef.current = setInterval(() => {
      const token = tokenQueueRef.current.shift();

      if (token !== undefined) {
        activeBubbleRef.current?.appendToken(token);
        return;
      }

      if (sseFinishedRef.current) {
        clearInterval(drainRef.current!);
        drainRef.current = null;
        cancelStreamRef.current = null;

        const finalText = activeBubbleRef.current?.getText() ?? '';
        activeBotIdRef.current = null;
        activeBubbleRef.current = null;

        // One setMessages call when stream is done — updates streaming flag
        // Same component stays mounted → zero flicker
        setMessages(prev =>
          prev.map(m =>
            m.id === botId ? { ...m, text: finalText, streaming: false } : m,
          ),
        );
        setIsTyping(false);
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
      <MessageBubble
        ref={item.streaming ? activeBubbleRef : null}
        message={item}
        isDark={isDark}
      />
    ),
    [isDark],
  );

  const keyExtractor = useCallback((item: Message) => item.id, []);

  return (
    <KeyboardAvoidingView
      style={[
        styles.container,
        isDark && styles.containerDark,
        { paddingBottom: Platform.OS === 'ios' ? keyboardSpace : 0 },
      ]}
      behavior={undefined}>
      <ChatHeader isDark={isDark} />

      <FlatList
        ref={listRef}
        data={messages}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={100}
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
