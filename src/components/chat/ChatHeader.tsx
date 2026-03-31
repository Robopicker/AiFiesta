import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACCENT } from '../../types/chat';

type Props = {
  isDark: boolean;
};

const ChatHeader = memo(({ isDark }: Props) => {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.header,
        isDark ? styles.headerDark : styles.headerLight,
        { paddingTop: insets.top + 8 },
      ]}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>AI</Text>
      </View>
      <View>
        <Text style={[styles.name, isDark && styles.nameDark]}>
          AiFiesta Assistant
        </Text>
        <Text style={styles.status}>Online</Text>
      </View>
    </View>
  );
});

export default ChatHeader;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerLight: { backgroundColor: '#fff' },
  headerDark: { backgroundColor: '#1E1E1E' },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  name: { fontSize: 16, fontWeight: '700', color: '#111' },
  nameDark: { color: '#F0F0F0' },
  status: { fontSize: 12, color: '#4CAF50', marginTop: 1 },
});
