import React, { memo } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { ACCENT } from '../../types/chat';

type Props = {
  value: string;
  isDark: boolean;
  isTyping: boolean;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onStop: () => void;
};

const ChatInput = memo(({ value, isDark, isTyping, onChangeText, onSend, onStop }: Props) => {
  const insets = useSafeAreaInsets();
  const canSend = value.trim().length > 0;

  const handleSend = () => {
    Keyboard.dismiss();
    onSend();
  };

  return (
    <View
      style={[
        styles.container,
        isDark ? styles.containerDark : styles.containerLight,
        { paddingBottom: Platform.OS === 'ios' ? insets.bottom + 8 : 8 },
      ]}>
      <TextInput
        style={[styles.input, isDark && styles.inputDark]}
        placeholder="Type a message…"
        placeholderTextColor={isDark ? '#888' : '#aaa'}
        value={value}
        onChangeText={onChangeText}
        multiline
        maxLength={1000}
        returnKeyType="send"
        onSubmitEditing={handleSend}
        editable
      />
      {isTyping ? (
        <TouchableOpacity style={styles.stopBtn} onPress={onStop} activeOpacity={0.8}>
          <View style={styles.stopIcon} />
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!canSend}
          activeOpacity={0.8}>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
            <Path
              d="M22 2L11 13"
              stroke="#fff"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M22 2L15 22L11 13L2 9L22 2Z"
              stroke="#fff"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </TouchableOpacity>
      )}
    </View>
  );
});

export default ChatInput;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.08)',
  },
  containerLight: { backgroundColor: '#fff' },
  containerDark: {
    backgroundColor: '#1E1E1E',
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: 20,
    backgroundColor: '#F0F0F0',
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: '#111',
  },
  inputDark: { backgroundColor: '#2A2A2A', color: '#F0F0F0' },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: '#C0BEF0' },
  sendBtnText: { color: '#fff', fontSize: 20, fontWeight: '700' },
  stopBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FF4D4D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopIcon: {
    width: 14,
    height: 14,
    borderRadius: 2,
    backgroundColor: '#fff',
  },
});
