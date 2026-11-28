import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/context/AppContext';
import { UI_FONTS } from '@/constants/theme';

export function ToastBanner() {
  const { toast, dismissToast, palette } = useApp();
  const insets = useSafeAreaInsets();

  if (!toast) return null;

  const isError = toast.type === 'error';
  const isSuccess = toast.type === 'success';

  const iconName = isError
    ? 'alert-circle'
    : isSuccess
      ? 'checkmark-circle'
      : 'information-circle';

  const iconColor = isError
    ? palette.danger
    : isSuccess
      ? palette.success
      : palette.accent;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { top: Math.max(insets.top + 8, 16) }]}
    >
      <Pressable
        onPress={dismissToast}
        style={[
          styles.banner,
          {
            backgroundColor: palette.surface,
            borderColor: isError ? palette.danger : palette.borderStrong,
          },
        ]}
      >
        <Ionicons name={iconName} size={20} color={iconColor} />
        <Text
          numberOfLines={3}
          style={[styles.text, { color: palette.text }]}
        >
          {toast.text}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 999,
    alignItems: 'center',
  },
  banner: {
    width: '100%',
    maxWidth: 480,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  text: {
    flex: 1,
    fontFamily: UI_FONTS.medium,
    fontSize: 13,
    lineHeight: 18,
  },
});
