import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ColorPalette, UI_FONTS } from '@/constants/theme';

interface DriveUploadModalProps {
  visible: boolean;
  palette: ColorPalette;
  defaultFolderName: string;
  recipientCount: number;
  connectedEmail: string | null;
  connectingAuth?: boolean;
  uploading: boolean;
  progressCurrent: number;
  progressTotal: number;
  statusText: string;
  onStartUpload: (folderName: string) => void;
  onConnectAccount: () => void;
  onSwitchAccount: () => void;
  onClose: () => void;
}

export function DriveUploadModal({
  visible,
  palette,
  defaultFolderName,
  recipientCount,
  connectedEmail,
  connectingAuth = false,
  uploading,
  progressCurrent,
  progressTotal,
  statusText,
  onStartUpload,
  onConnectAccount,
  onSwitchAccount,
  onClose,
}: DriveUploadModalProps) {
  const [folderName, setFolderName] = useState(defaultFolderName);

  useEffect(() => {
    if (visible) {
      setFolderName(defaultFolderName);
    }
  }, [visible, defaultFolderName]);

  const progressPct =
    progressTotal > 0
      ? Math.min(100, Math.round((progressCurrent / progressTotal) * 100))
      : 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!uploading) onClose();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.backdrop, { backgroundColor: palette.overlay }]}
      >
        <View
          style={[
            styles.sheet,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View
            style={[styles.handle, { backgroundColor: palette.borderStrong }]}
          />

          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons
                name="cloud-upload-outline"
                size={22}
                color={palette.accentText}
              />
              <Text style={[styles.title, { color: palette.text }]}>
                Upload to Google Drive
              </Text>
            </View>
            {!uploading ? (
              <Pressable
                onPress={onClose}
                hitSlop={12}
                style={styles.closeHit}
              >
                <Ionicons name="close" size={22} color={palette.textMuted} />
              </Pressable>
            ) : null}
          </View>

          {!connectedEmail ? (
            <View style={styles.connectBox}>
              <Text style={[styles.connectText, { color: palette.textSecondary }]}>
                Connect your Google account to create folders and upload all{' '}
                {recipientCount} rendered PNG{' '}
                {recipientCount === 1 ? 'certificate' : 'certificates'} directly
                to Google Drive.
              </Text>
              <Pressable
                onPress={onConnectAccount}
                disabled={connectingAuth}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: palette.primaryBg },
                ]}
              >
                {connectingAuth ? (
                  <ActivityIndicator size="small" color={palette.primaryText} />
                ) : (
                  <Ionicons
                    name="logo-google"
                    size={18}
                    color={palette.primaryText}
                  />
                )}
                <Text
                  style={[styles.primaryText, { color: palette.primaryText }]}
                >
                  {connectingAuth
                    ? 'Connecting...'
                    : 'Connect Google Account'}
                </Text>
              </Pressable>
            </View>
          ) : uploading ? (
            <View style={styles.progressSection}>
              <ActivityIndicator size="small" color={palette.accent} />
              <Text style={[styles.statusLabel, { color: palette.text }]}>
                {statusText || `Uploading ${progressCurrent} of ${progressTotal}`}
              </Text>
              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: palette.surfaceMuted },
                ]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: palette.accent,
                      width: `${progressPct}%`,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.progressMeta, { color: palette.textMuted }]}>
                {progressCurrent} / {progressTotal} certificates · {progressPct}%
              </Text>
            </View>
          ) : (
            <View style={styles.formSection}>
              <View style={styles.accountRow}>
                <Text
                  numberOfLines={1}
                  style={[styles.accountMeta, { color: palette.textMuted }]}
                >
                  Account · {connectedEmail}
                </Text>
                <Pressable
                  onPress={onSwitchAccount}
                  disabled={connectingAuth}
                  hitSlop={10}
                >
                  <Text
                    style={[
                      styles.switchLink,
                      { color: palette.accentText },
                    ]}
                  >
                    {connectingAuth ? 'Switching...' : 'Change'}
                  </Text>
                </Pressable>
              </View>

              <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                Google Drive Folder Name
              </Text>
              <TextInput
                value={folderName}
                onChangeText={setFolderName}
                placeholder="e.g. Annual Tech Summit 2026"
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.borderStrong,
                    color: palette.text,
                  },
                ]}
              />

              <Text style={[styles.helperText, { color: palette.textMuted }]}>
                Creates the folder automatically if it does not exist, then
                uploads all {recipientCount} high-resolution PNG{' '}
                {recipientCount === 1 ? 'certificate' : 'certificates'}.
              </Text>

              <Pressable
                onPress={() => onStartUpload(folderName.trim() || defaultFolderName)}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: palette.primaryBg },
                ]}
              >
                <Ionicons
                  name="cloud-upload"
                  size={18}
                  color={palette.primaryText}
                />
                <Text
                  style={[styles.primaryText, { color: palette.primaryText }]}
                >
                  Upload {recipientCount}{' '}
                  {recipientCount === 1 ? 'Certificate' : 'Certificates'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
    gap: 16,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontFamily: UI_FONTS.bold,
    fontSize: 18,
  },
  closeHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectBox: {
    gap: 16,
  },
  connectText: {
    fontFamily: UI_FONTS.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  formSection: {
    gap: 10,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  accountMeta: {
    flex: 1,
    fontFamily: UI_FONTS.medium,
    fontSize: 12,
  },
  switchLink: {
    fontFamily: UI_FONTS.bold,
    fontSize: 12,
  },
  inputLabel: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 13,
    marginTop: 4,
  },
  input: {
    minHeight: 48,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: UI_FONTS.medium,
    fontSize: 15,
  },
  helperText: {
    fontFamily: UI_FONTS.regular,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 8,
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 15,
  },
  progressSection: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  statusLabel: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 15,
    textAlign: 'center',
  },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressMeta: {
    fontFamily: UI_FONTS.medium,
    fontSize: 12,
  },
});
