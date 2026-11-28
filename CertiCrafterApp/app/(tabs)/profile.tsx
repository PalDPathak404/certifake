import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/context/AppContext';
import { DEFAULT_API_BASE_URL, UI_FONTS } from '@/constants/theme';
import { fetchGoogleUserProfile } from '@/services/driveService';

WebBrowser.maybeCompleteAuthSession();

export default function ProfileScreen() {
  const router = useRouter();
  const {
    theme,
    setThemeMode,
    palette,
    projects,
    settings,
    updateSettings,
    driveUser,
    setDriveSession,
    clearDriveSession,
    showToast,
  } = useApp();

  const [apiUrlInput, setApiUrlInput] = useState(settings.apiBaseUrl);
  const [webClientIdInput, setWebClientIdInput] = useState(
    settings.googleWebClientId
  );
  const [androidClientIdInput, setAndroidClientIdInput] = useState(
    settings.googleAndroidClientId
  );
  const [iosClientIdInput, setIosClientIdInput] = useState(
    settings.googleIosClientId
  );
  const [showConfig, setShowConfig] = useState(false);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    setApiUrlInput(settings.apiBaseUrl);
    setWebClientIdInput(settings.googleWebClientId);
    setAndroidClientIdInput(settings.googleAndroidClientId);
    setIosClientIdInput(settings.googleIosClientId);
  }, [settings]);

  const hasClientId = Boolean(
    settings.googleWebClientId ||
      settings.googleAndroidClientId ||
      settings.googleIosClientId
  );

  // Google OAuth request via expo-auth-session with select_account prompt
  // so users can always switch Google accounts after disconnecting.
  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: settings.googleWebClientId || 'UNCONFIGURED_WEB_CLIENT_ID',
    androidClientId:
      settings.googleAndroidClientId ||
      settings.googleWebClientId ||
      'UNCONFIGURED_ANDROID_CLIENT_ID',
    iosClientId:
      settings.googleIosClientId ||
      settings.googleWebClientId ||
      'UNCONFIGURED_IOS_CLIENT_ID',
    scopes: [
      'openid',
      'profile',
      'email',
      'https://www.googleapis.com/auth/drive.file',
    ],
    extraParams: {
      prompt: 'select_account',
    },
  });

  useEffect(() => {
    if (!response) return;

    if (response.type === 'success') {
      const token = response.authentication?.accessToken;
      if (!token) {
        setConnecting(false);
        showToast('Google did not return an access token.', 'error');
        return;
      }

      (async () => {
        try {
          const user = await fetchGoogleUserProfile(token);
          await setDriveSession(token, user);
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success
          ).catch(() => {});
          showToast(`Connected to ${user.email}`, 'success');
        } catch (err: any) {
          showToast(
            err?.message || 'Failed to read Google account details.',
            'error'
          );
        } finally {
          setConnecting(false);
        }
      })();
    } else if (response.type === 'error') {
      setConnecting(false);
      showToast(
        response.error?.message || 'Google sign-in failed.',
        'error'
      );
    } else {
      setConnecting(false);
    }
  }, [response, setDriveSession, showToast]);

  const handleConnectDrive = async () => {
    if (!hasClientId) {
      setShowConfig(true);
      showToast(
        'Paste your Google OAuth Client ID from the certicrafter project below first.',
        'info'
      );
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setConnecting(true);
    try {
      await promptAsync();
    } catch {
      setConnecting(false);
      showToast('Could not open Google sign-in browser.', 'error');
    }
  };

  const handleDisconnectDrive = async () => {
    Haptics.selectionAsync().catch(() => {});
    await clearDriveSession();
    showToast('Disconnected from Google Drive.', 'info');
  };

  const handleSaveConfig = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    await updateSettings({
      apiBaseUrl: apiUrlInput.trim() || DEFAULT_API_BASE_URL,
      googleWebClientId: webClientIdInput.trim(),
      googleAndroidClientId: androidClientIdInput.trim(),
      googleIosClientId: iosClientIdInput.trim(),
    });
    showToast('Cloud & API settings saved.', 'success');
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
                    Drive file-level access active
                  </Text>
                </View>
              </View>

              <View style={styles.rowGap}>
                <Pressable
                  onPress={handleConnectDrive}
                  disabled={connecting || !request}
                  style={[
                    styles.secondaryBtn,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.borderStrong,
                    },
                  ]}
                >
                  <Ionicons
                    name="swap-horizontal-outline"
                    size={17}
                    color={palette.text}
                  />
                  <Text
                    style={[styles.secondaryBtnText, { color: palette.text }]}
                  >
                    Switch Account
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleDisconnectDrive}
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
                onPress={handleConnectDrive}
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
                  {connecting ? 'Opening Google...' : 'Connect Google Account'}
                </Text>
              </Pressable>
            </View>
          )}

          {/* Expandable OAuth & API Configuration */}
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setShowConfig((v) => !v);
            }}
            style={[
              styles.configToggle,
              { borderTopColor: palette.border },
            ]}
          >
            <Text style={[styles.configToggleText, { color: palette.text }]}>
              API & Google OAuth Configuration
            </Text>
            <Ionicons
              name={showConfig ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={palette.textMuted}
            />
          </Pressable>

          {showConfig ? (
            <View style={styles.configBody}>
              <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                CertiCrafter AI Backend URL
              </Text>
              <TextInput
                value={apiUrlInput}
                onChangeText={setApiUrlInput}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="https://certifake.vercel.app"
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

              <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                Google OAuth Web Client ID (Expo Go)
              </Text>
              <TextInput
                value={webClientIdInput}
                onChangeText={setWebClientIdInput}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="xxxx.apps.googleusercontent.com"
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

              <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                Android Client ID (Optional native build)
              </Text>
              <TextInput
                value={androidClientIdInput}
                onChangeText={setAndroidClientIdInput}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="Optional Android OAuth Client ID"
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

              <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                iOS Client ID (Optional native build)
              </Text>
              <TextInput
                value={iosClientIdInput}
                onChangeText={setIosClientIdInput}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="Optional iOS OAuth Client ID"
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

              <Pressable
                onPress={handleSaveConfig}
                style={[
                  styles.saveConfigBtn,
                  { backgroundColor: palette.accentSoft, borderColor: palette.accent },
                ]}
              >
                <Text
                  style={[styles.saveConfigText, { color: palette.accentText }]}
                >
                  Save Configuration
                </Text>
              </Pressable>
            </View>
          ) : null}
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
    gap: 14,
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
  configToggle: {
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 38,
  },
  configToggleText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 13,
  },
  configBody: {
    gap: 8,
  },
  inputLabel: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 12,
    marginTop: 4,
  },
  input: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: UI_FONTS.medium,
    fontSize: 13,
  },
  saveConfigBtn: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  saveConfigText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 14,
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
