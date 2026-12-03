import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/context/AppContext';
import { LiveDemoCard } from '@/components/LiveDemoCard';
import { BUILTIN_TEMPLATES, UI_FONTS } from '@/constants/theme';

const APP_ICON = require('../../assets/images/icon.png');

export default function HomeScreen() {
  const router = useRouter();
  const {
    theme,
    palette,
    toggleTheme,
    projects,
    driveUser,
    setActiveProjectId,
    updateDraft,
    resetDraft,
    showToast,
  } = useApp();

  const totalCertificates = projects.reduce(
    (sum, p) => sum + p.recipients.length,
    0
  );

  const handleStartNew = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    resetDraft();
    router.push('/(tabs)/studio');
  };

  const handleQuickCameraScan = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      showToast('Camera permission is needed to scan templates.', 'error');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.92,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const ratio =
        asset.width && asset.height ? asset.width / asset.height : 1.414;
      updateDraft((prev) => ({
        ...prev,
        editingProjectId: null,
        templateUri: asset.uri,
        templateBase64: asset.base64 ?? null,
        templateMimeType: asset.mimeType || 'image/jpeg',
        templateAspectRatio: ratio,
        aiDetected: false,
      }));
      router.push('/(tabs)/studio');
    }
  };

  const handleUseDemoTemplate = (templateId: string, name: string) => {
    const spec =
      BUILTIN_TEMPLATES.find((t) => t.id === templateId) ||
      BUILTIN_TEMPLATES[0];
    updateDraft((prev) => ({
      ...prev,
      editingProjectId: null,
      batchName: `${spec.name} Batch`,
      templateUri: spec.id,
      templateBase64: null,
      templateAspectRatio: spec.aspectRatio,
      mode: 'single',
      singleName: name,
      typography: {
        ...prev.typography,
        color: spec.defaultTextColor,
        x: 50,
        y: spec.defaultY,
      },
      aiDetected: true,
    }));
    router.push('/(tabs)/studio');
  };

  const handleOpenProject = (id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setActiveProjectId(id);
    router.push('/(tabs)/workspace');
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: palette.bg }]}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Top App Bar */}
        <View style={styles.topBar}>
          <View style={styles.brandGroup}>
            <Image source={APP_ICON} style={styles.brandIcon} />
            <View>
              <Text style={[styles.brandName, { color: palette.text }]}>
                CertiCrafter
              </Text>
              <Text style={[styles.brandSub, { color: palette.textMuted }]}>
                Mobile Credential Studio
              </Text>
            </View>
          </View>

          <View style={styles.topActions}>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                router.push({ pathname: '/modal', params: { type: 'guide' } });
              }}
              accessibilityLabel="Open mobile guide"
              style={[
                styles.iconBtn,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <Ionicons
                name="help-circle-outline"
                size={21}
                color={palette.text}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                toggleTheme();
              }}
              accessibilityLabel="Toggle light or dark mode"
              style={[
                styles.iconBtn,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <Ionicons
                name={theme === 'dark' ? 'sunny-outline' : 'moon-outline'}
                size={20}
                color={palette.text}
              />
            </Pressable>
          </View>
        </View>

        {/* Editorial Hero */}
        <View style={styles.hero}>
          <Text style={[styles.heroTitle, { color: palette.text }]}>
            Craft credentials at scale.
          </Text>
          <Text style={[styles.heroCopy, { color: palette.textSecondary }]}>
            Detect placeholders with AI, sign with touch, and deliver PNG, PDF,
            ZIP, or Google Drive folders right from your phone.
          </Text>

          {/* Primary Action Pair */}
          <View style={styles.ctaRow}>
            <Pressable
              onPress={handleStartNew}
              style={[styles.primaryCta, { backgroundColor: palette.primaryBg }]}
            >
              <Ionicons
                name="sparkles"
                size={18}
                color={palette.primaryText}
              />
              <Text
                style={[styles.primaryCtaText, { color: palette.primaryText }]}
              >
                Open Studio
              </Text>
            </Pressable>

            <Pressable
              onPress={handleQuickCameraScan}
              style={[
                styles.secondaryCta,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Ionicons
                name="camera-outline"
                size={19}
                color={palette.text}
              />
              <Text style={[styles.secondaryCtaText, { color: palette.text }]}>
                Scan Template
              </Text>
            </Pressable>
          </View>

          {/* Concise Workspace Summary Line */}
          <Text style={[styles.summaryMeta, { color: palette.textMuted }]}>
            {projects.length} {projects.length === 1 ? 'batch' : 'batches'}{' '}
            saved · {totalCertificates}{' '}
            {totalCertificates === 1 ? 'certificate' : 'certificates'} crafted
          </Text>
        </View>

        {/* Interactive Live Playground */}
        <LiveDemoCard
          palette={palette}
          onUseTemplate={handleUseDemoTemplate}
        />

        {/* Recent Batches Strip */}
        {projects.length > 0 ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionHeading, { color: palette.text }]}>
                Recent Batches
              </Text>
              <Pressable
                onPress={() => router.push('/(tabs)/workspace')}
                hitSlop={10}
                style={styles.seeAllHit}
              >
                <Text style={[styles.seeAllText, { color: palette.accentText }]}>
                  View all
                </Text>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.recentRow}
            >
              {projects.slice(0, 6).map((project) => (
                <Pressable
                  key={project.id}
                  onPress={() => handleOpenProject(project.id)}
                  style={[
                    styles.recentCard,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <View style={styles.recentTop}>
                    <View
                      style={[
                        styles.recentIcon,
                        { backgroundColor: palette.accentSoft },
                      ]}
                    >
                      <Ionicons
                        name="document-text-outline"
                        size={18}
                        color={palette.accentText}
                      />
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={palette.textMuted}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[styles.recentName, { color: palette.text }]}
                  >
                    {project.name}
                  </Text>
                  <Text
                    style={[styles.recentMeta, { color: palette.textMuted }]}
                  >
                    {project.recipients.length}{' '}
                    {project.recipients.length === 1
                      ? 'recipient'
                      : 'recipients'}{' '}
                    · {project.signatures.length}{' '}
                    {project.signatures.length === 1 ? 'sign' : 'signs'}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Core Capabilities Grid */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeading, { color: palette.text }]}>
            Built for Mobile Workflows
          </Text>

          <View style={styles.featureGrid}>
            {[
              {
                icon: 'scan-outline' as const,
                title: 'AI Alignment',
                desc: 'Detects name zones & font styling automatically.',
                onPress: () =>
                  router.push({
                    pathname: '/(tabs)/studio',
                    params: { tab: 'template', _t: String(Date.now()) },
                  }),
              },
              {
                icon: 'pencil-outline' as const,
                title: 'Touch Sign Pad',
                desc: 'Sign with charcoal, navy, gold, or white ink.',
                onPress: () =>
                  router.push({
                    pathname: '/(tabs)/studio',
                    params: { tab: 'sign', _t: String(Date.now()) },
                  }),
              },
              {
                icon: 'archive-outline' as const,
                title: 'PNG, PDF & ZIP',
                desc: 'Save to Photos or share full recipient archives.',
                onPress: () => router.push('/(tabs)/workspace'),
              },
              {
                icon: 'cloud-upload-outline' as const,
                title: 'Drive Folders',
                desc: 'Upload an entire batch directly to Google Drive.',
                onPress: () =>
                  router.push(
                    driveUser ? '/(tabs)/workspace' : '/(tabs)/profile'
                  ),
              },
            ].map((item) => (
              <Pressable
                key={item.title}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  item.onPress();
                }}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                style={({ pressed }) => [
                  styles.featureCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    opacity: pressed ? 0.78 : 1,
                    transform: [{ scale: pressed ? 0.985 : 1 }],
                  },
                ]}
              >
                <View style={styles.featureTop}>
                  <Ionicons
                    name={item.icon}
                    size={20}
                    color={palette.accentText}
                  />
                  <Ionicons
                    name="chevron-forward"
                    size={15}
                    color={palette.textMuted}
                  />
                </View>
                <Text style={[styles.featureTitle, { color: palette.text }]}>
                  {item.title}
                </Text>
                <Text
                  style={[styles.featureDesc, { color: palette.textSecondary }]}
                >
                  {item.desc}
                </Text>
              </Pressable>
            ))}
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
  scroll: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 34,
    gap: 22,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  brandIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
  },
  brandName: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 20,
    lineHeight: 24,
  },
  brandSub: {
    fontFamily: UI_FONTS.medium,
    fontSize: 11,
  },
  topActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    gap: 12,
  },
  heroTitle: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 33,
    lineHeight: 38,
    letterSpacing: -0.4,
  },
  heroCopy: {
    fontFamily: UI_FONTS.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  primaryCta: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryCtaText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 15,
  },
  secondaryCta: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryCtaText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 14,
  },
  summaryMeta: {
    fontFamily: UI_FONTS.medium,
    fontSize: 12,
    marginTop: 2,
  },
  sectionBlock: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeading: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 20,
  },
  seeAllHit: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  seeAllText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 13,
  },
  recentRow: {
    gap: 12,
    paddingRight: 8,
  },
  recentCard: {
    width: 210,
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  recentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recentIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentName: {
    fontFamily: UI_FONTS.bold,
    fontSize: 15,
  },
  recentMeta: {
    fontFamily: UI_FONTS.medium,
    fontSize: 12,
  },
  featureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  featureCard: {
    width: '48.3%',
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  featureTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  featureTitle: {
    fontFamily: UI_FONTS.bold,
    fontSize: 14,
    marginTop: 2,
  },
  featureDesc: {
    fontFamily: UI_FONTS.regular,
    fontSize: 12,
    lineHeight: 17,
  },
});
