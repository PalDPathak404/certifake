import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/context/AppContext';
import { SignaturePad } from '@/components/SignaturePad';
import { UI_FONTS } from '@/constants/theme';
import { DrawnSignatureData } from '@/types/certificate';

export default function ModalScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string; slotId?: string }>();
  const { palette, draft, updateSignatureSlot, showToast } = useApp();

  const isSignatureMode = params.type === 'signature' && Boolean(params.slotId);
  const slot = isSignatureMode
    ? draft.signatures.find((s) => s.id === params.slotId)
    : null;

  const handleSaveSignature = (data: DrawnSignatureData) => {
    if (!params.slotId) return;
    updateSignatureSlot(params.slotId, (prev) => ({
      ...prev,
      drawn: data,
      imageUri: null,
    }));
    showToast('Signature applied to certificate.', 'success');
    router.back();
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safe, { backgroundColor: palette.bg }]}
    >
      {/* Modal Header */}
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <View style={styles.headerTextWrap}>
          <Text style={[styles.headerKicker, { color: palette.accentText }]}>
            {isSignatureMode ? 'SIGNATURE STUDIO' : 'MOBILE GUIDE'}
          </Text>
          <Text style={[styles.headerTitle, { color: palette.text }]}>
            {isSignatureMode
              ? slot?.label || 'Draw Signature'
              : 'Using CertiCrafter Mobile'}
          </Text>
        </View>
        <Pressable
          onPress={() => router.back()}
          accessibilityLabel="Close modal"
          style={[
            styles.closeBtn,
            { backgroundColor: palette.surfaceMuted },
          ]}
        >
          <Ionicons name="close" size={20} color={palette.text} />
        </Pressable>
      </View>

      {isSignatureMode ? (
        <View style={styles.signatureBody}>
          <SignaturePad
            palette={palette}
            initialData={slot?.drawn ?? null}
            onSave={handleSaveSignature}
            onCancel={() => router.back()}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.guideScroll}
          showsVerticalScrollIndicator={false}
        >
          {[
            {
              icon: 'scan-outline' as const,
              title: '1. Import or Scan a Template',
              body: 'Pick any PNG/JPG template from your photo library, snap a physical certificate with your camera, or start instantly with a built-in Heritage, Obsidian, or Royal design.',
            },
            {
              icon: 'sparkles-outline' as const,
              title: '2. AI Coordinate Detection',
              body: 'Tap Detect Layout in Studio to analyze your template with Gemini AI and position the recipient name automatically. Drag directly on the preview or tap the precision nudge pad to fine-tune.',
            },
            {
              icon: 'pencil-outline' as const,
              title: '3. Native Signatures',
              body: 'Add as many authority signatures as needed. Draw right on your screen with dark charcoal, navy, gold, or white ink, or import a transparent PNG signature from Photos.',
            },
            {
              icon: 'cloud-upload-outline' as const,
              title: '4. Export & Google Drive Sync',
              body: 'Save batches to Workspace to export individual PNGs to Photos, generate print-ready PDFs, bundle bulk ZIP archives, or upload the full batch directly into a named Google Drive folder.',
            },
          ].map((item) => (
            <View
              key={item.title}
              style={[
                styles.guideCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <View
                style={[
                  styles.guideIcon,
                  { backgroundColor: palette.accentSoft },
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={20}
                  color={palette.accentText}
                />
              </View>
              <View style={styles.guideContent}>
                <Text style={[styles.guideTitle, { color: palette.text }]}>
                  {item.title}
                </Text>
                <Text
                  style={[styles.guideBody, { color: palette.textSecondary }]}
                >
                  {item.body}
                </Text>
              </View>
            </View>
          ))}

          <Pressable
            onPress={() => router.back()}
            style={[styles.doneBtn, { backgroundColor: palette.primaryBg }]}
          >
            <Text style={[styles.doneText, { color: palette.primaryText }]}>
              Got it
            </Text>
          </Pressable>
        </ScrollView>
      )}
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
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTextWrap: {
    flex: 1,
    gap: 2,
  },
  headerKicker: {
    fontFamily: UI_FONTS.bold,
    fontSize: 10,
    letterSpacing: 1.5,
  },
  headerTitle: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 21,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signatureBody: {
    flex: 1,
    padding: 16,
  },
  guideScroll: {
    padding: 18,
    gap: 12,
    paddingBottom: 32,
  },
  guideCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
  },
  guideIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideContent: {
    flex: 1,
    gap: 4,
  },
  guideTitle: {
    fontFamily: UI_FONTS.bold,
    fontSize: 15,
  },
  guideBody: {
    fontFamily: UI_FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  doneBtn: {
    marginTop: 8,
    minHeight: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 15,
  },
});
