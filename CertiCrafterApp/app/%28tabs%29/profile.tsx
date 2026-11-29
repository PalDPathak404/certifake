import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/context/AppContext';
import { UI_FONTS } from '@/constants/theme';
import { authenticateGoogleDrive } from '@/services/driveService';

export default function ProfileScreen() {
  const router = useRouter();
  const {
    theme,
    setThemeMode,
    palette,
    projects,
    settings,
    driveUser,
    setDriveSession,
    clearDriveSession,
    showToast,
  } = useApp();

  const [connecting, setConnecting] = useState(false);

  const handleDriveAuth = async (action: 'connect' | 'switch') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setConnecting(true);
    try {
      const session = await authenticateGoogleDrive(
        action,
        settings.apiBaseUrl
      );
      if (session) {
        await setDriveSession(session.token, session.user);
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});
        showToast(
          action === 'switch'
            ? `Switched to ${session.user.email}`
            : `Connected to ${session.user.email}`,
          'success'
        );
      }
    } catch (err: any) {
      showToast(
        err?.message || 'Could not connect Google Drive. Please try again.',
        'error'
      );
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnectDrive = async () => {
    Haptics.selectionAsync().catch(() => {});
    await clearDriveSession();
    showToast('Disconnected from Google Drive.', 'info');
  };

  const totalCertificates = projects.reduce(
    (sum, p) => sum + p.recipients.length,
    0
  );

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: palette.bg }]}
    >
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <Text style={[styles.pageTitle, { color: palette.text }]}>Account</Text>
        <Pressable
          onPress={() =>
            router.push({ pathname: '/modal', params: { type: 'guide' } })
          }
          style={[
            styles.guideChip,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Ionicons
            name="book-outline"
            size={16}
            color={palette.accentText}
          />
          <Text style={[styles.guideChipText, { color: palette.text }]}>
            Guide
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Google Drive Cloud Integration */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.kicker, { color: palette.accentText }]}>
            GOOGLE DRIVE SYNC
          </Text>

          {driveUser ? (
            <View style={styles.connectedWrap}>
              <View style={styles.userRow}>
                {driveUser.picture ? (
                  <Image
                    source={{ uri: driveUser.picture }}
                    style={styles.avatar}
                  />
                ) : (
                  <View
                    style={[
                      styles.avatarFallback,
                      { backgroundColor: palette.accentSoft },
                    ]}
                  >
                    <Ionicons
                      name="person"
                      size={22}
                      color={palette.accentText}
                    />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.userName, { color: palette.text }]}>
                    {driveUser.name}
                  </Text>
                  <Text
                    style={[styles.userEmail, { color: palette.textSecondary }]}
                  >
                    {driveUser.email}
                  </Text>
                  <Text
                    style={[styles.scopeMeta, { color: palette.success }]}
                  >
                    Connected · Ready for direct folder uploads
                  </Text>
                </View>
              </View>

              <View style={styles.rowGap}>
                <Pressable
                  onPress={() => handleDriveAuth('switch')}
                  disabled={connecting}
                  style={[
                    styles.secondaryBtn,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.borderStrong,
                    },
                  ]}
                >
                  {connecting ? (
                    <ActivityIndicator size="small" color={palette.text} />
                  ) : (
                    <Ionicons
                      name="swap-horizontal-outline"
                      size={17}
                      color={palette.text}
                    />
                  )}
                  <Text
                    style={[styles.secondaryBtnText, { color: palette.text }]}
                  >
                    {connecting ? 'Opening...' : 'Change Account'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleDisconnectDrive}
                  disabled={connecting}
                  style={[
                    styles.disconnectBtn,
                    {
                      backgroundColor: palette.dangerSoft,
                      borderColor: palette.danger,
                    },
                  ]}
                >
                  <Text
                    style={[styles.disconnectText, { color: palette.danger }]}
                  >
                    Disconnect
                  </Text>
                </Pressable>
              </View>

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  router.push('/(tabs)/workspace');
                }}
                style={[
                  styles.uploadShortcutBtn,
                  {
                    backgroundColor: palette.accentSoft,
                    borderColor: palette.accent,
                  },
                ]}
              >
                <Ionicons
                  name="cloud-upload-outline"
                  size={18}
                  color={palette.accentText}
                />
                <Text
                  style={[
                    styles.uploadShortcutText,
                    { color: palette.accentText },
                  ]}
                >
                  Upload a Batch to Google Drive
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={16}
                  color={palette.accentText}
                />
              </Pressable>
            </View>
          ) : (
            <View style={styles.disconnectedWrap}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>
                Connect Google Drive
              </Text>
              <Text
                style={[styles.cardBody, { color: palette.textSecondary }]}
              >
                Create folders automatically and upload entire rendered PNG
                batches directly to your Google Drive. Uses scoped{' '}
                <Text style={{ fontFamily: UI_FONTS.semibold }}>
                  drive.file
                </Text>{' '}
                access only.
              </Text>

              <Pressable
                onPress={() => handleDriveAuth('connect')}
                disabled={connecting}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: palette.primaryBg },
                ]}
              >
                {connecting ? (
                  <ActivityIndicator size="small" color={palette.primaryText} />
                ) : (
                  <Ionicons
                    name="logo-google"
                    size={18}
                    color={palette.primaryText}
                  />
                )}
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: palette.primaryText },
                  ]}
                >
                  {connecting ? 'Connecting...' : 'Connect Google Account'}
                </Text>
              </Pressable>
            </View>
          )}

          {/* Clean Drive Guarantees (matching website clarity, zero technical inputs) */}
          <View
            style={[
              styles.benefitsList,
              { borderTopColor: palette.border },
            ]}
          >
            {[
              {
                icon: 'shield-checkmark-outline' as const,
                title: 'Scoped File-Level Privacy',
                desc: 'CertiCrafter only accesses folders and certificates it creates.',
              },
              {
                icon: 'folder-open-outline' as const,
                title: 'Smart Folder Organization',
                desc: 'Name any event or team folder and we create or reuse it automatically.',
              },
              {
                icon: 'images-outline' as const,
                title: 'Direct High-Res PNG Uploads',
                desc: 'Renders and uploads every recipient in a batch without manual zipping.',
              },
            ].map((item) => (
              <View key={item.title} style={styles.benefitRow}>
                <View
                  style={[
                    styles.benefitIcon,
                    { backgroundColor: palette.surfaceElevated },
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={17}
                    color={palette.accentText}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.benefitTitle, { color: palette.text }]}>
                    {item.title}
                  </Text>
                  <Text
                    style={[
                      styles.benefitDesc,
                      { color: palette.textMuted },
                    ]}
                  >
                    {item.desc}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Appearance Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.kicker, { color: palette.accentText }]}>
            APPEARANCE
          </Text>
          <View style={styles.rowGap}>
            {(
              [
                { id: 'light', label: 'Ivory Light', icon: 'sunny-outline' },
                { id: 'dark', label: 'Obsidian Dark', icon: 'moon-outline' },
              ] as const
            ).map((opt) => {
              const active = theme === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setThemeMode(opt.id);
                  }}
                  style={[
                    styles.themeChoice,
                    {
                      backgroundColor: active
                        ? palette.primaryBg
                        : palette.surfaceElevated,
                      borderColor: active ? palette.primaryBg : palette.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={opt.icon}
                    size={18}
                    color={active ? palette.primaryText : palette.textSecondary}
                  />
                  <Text
                    style={[
                      styles.themeChoiceText,
                      {
                        color: active ? palette.primaryText : palette.text,
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Local Storage Summary */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.kicker, { color: palette.accentText }]}>
            DEVICE WORKSPACE
          </Text>
          <View style={styles.statRow}>
            <View style={styles.statBox}>
              <Text style={[styles.statNumber, { color: palette.text }]}>
                {projects.length}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                Saved Batches
              </Text>
            </View>
            <View
              style={[styles.statDivider, { backgroundColor: palette.border }]}
            />
            <View style={styles.statBox}>
              <Text style={[styles.statNumber, { color: palette.text }]}>
                {totalCertificates}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                Total Recipients
              </Text>
            </View>
          </View>
        </View>

        {/* Developer Contact */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.kicker, { color: palette.accentText }]}>
            DEVELOPER CONTACT
          </Text>
          <Text style={[styles.devName, { color: palette.text }]}>
            Pal Pathak
          </Text>
          <Text style={[styles.cardBody, { color: palette.textSecondary }]}>
            Questions, custom templates, or enterprise certificate workflows?
            Reach out directly.
          </Text>

          <View style={styles.contactList}>
            <Pressable
              onPress={() => Linking.openURL('tel:+919909950612')}
              style={[
                styles.contactRow,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              <Ionicons
                name="call-outline"
                size={19}
                color={palette.accentText}
              />
              <Text style={[styles.contactText, { color: palette.text }]}>
                +91 9909950612
              </Text>
              <Ionicons
                name="open-outline"
                size={16}
                color={palette.textMuted}
              />
            </Pressable>

            <Pressable
              onPress={() =>
                Linking.openURL('https://www.linkedin.com/in/paldpathak')
              }
              style={[
                styles.contactRow,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              <Ionicons
                name="logo-linkedin"
                size={19}
                color={palette.accentText}
              />
              <Text style={[styles.contactText, { color: palette.text }]}>
                linkedin.com/in/paldpathak
              </Text>
              <Ionicons
                name="open-outline"
                size={16}
                color={palette.textMuted}
              />
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  pageTitle: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 24,
  },
  guideChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  guideChipText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 13,
  },
  scroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 36,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  kicker: {
    fontFamily: UI_FONTS.bold,
    fontSize: 11,
    letterSpacing: 1.3,
  },
  cardTitle: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 20,
  },
  cardBody: {
    fontFamily: UI_FONTS.regular,
    fontSize: 13,
    lineHeight: 20,
  },
  connectedWrap: {
    gap: 12,
  },
  disconnectedWrap: {
    gap: 10,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    fontFamily: UI_FONTS.bold,
    fontSize: 16,
  },
  userEmail: {
    fontFamily: UI_FONTS.medium,
    fontSize: 13,
  },
  scopeMeta: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 11,
    marginTop: 2,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 15,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 13,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 13,
  },
  disconnectBtn: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disconnectText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 13,
  },
  uploadShortcutBtn: {
    minHeight: 48,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  uploadShortcutText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 13,
  },
  benefitsList: {
    borderTopWidth: 1,
    paddingTop: 14,
    marginTop: 2,
    gap: 12,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  benefitIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitTitle: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 13,
    marginBottom: 1,
  },
  benefitDesc: {
    fontFamily: UI_FONTS.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  themeChoice: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  themeChoiceText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 14,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
  },
  statNumber: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 28,
  },
  statLabel: {
    fontFamily: UI_FONTS.medium,
    fontSize: 12,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 40,
  },
  devName: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 20,
  },
  contactList: {
    gap: 8,
  },
  contactRow: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  contactText: {
    flex: 1,
    fontFamily: UI_FONTS.semibold,
    fontSize: 14,
  },
});
