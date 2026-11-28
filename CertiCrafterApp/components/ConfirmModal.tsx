import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ColorPalette, UI_FONTS } from '@/constants/theme';

interface ConfirmModalProps {
  visible: boolean;
  palette: ColorPalette;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  visible,
  palette,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable
        style={[styles.backdrop, { backgroundColor: palette.overlay }]}
        onPress={onCancel}
      >
        <Pressable
          onPress={() => {}}
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View
            style={[
              styles.iconCircle,
              {
                backgroundColor: destructive
                  ? palette.dangerSoft
                  : palette.accentSoft,
              },
            ]}
          >
            <Ionicons
              name={destructive ? 'trash-outline' : 'alert-circle-outline'}
              size={24}
              color={destructive ? palette.danger : palette.accentText}
            />
          </View>

          <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
          <Text style={[styles.message, { color: palette.textSecondary }]}>
            {message}
          </Text>

          <View style={styles.actions}>
            <Pressable
              onPress={onCancel}
              style={[
                styles.btn,
                {
                  backgroundColor: palette.surfaceMuted,
                  borderColor: palette.border,
                  borderWidth: 1,
                },
              ]}
            >
              <Text style={[styles.btnText, { color: palette.text }]}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              onPress={onConfirm}
              style={[
                styles.btn,
                {
                  backgroundColor: destructive
                    ? palette.danger
                    : palette.primaryBg,
                },
              ]}
            >
              <Text
                style={[
                  styles.btnText,
                  { color: destructive ? '#FFFFFF' : palette.primaryText },
                ]}
              >
                {confirmLabel}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 22,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontFamily: UI_FONTS.bold,
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    fontFamily: UI_FONTS.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 22,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  btn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 14,
  },
});
