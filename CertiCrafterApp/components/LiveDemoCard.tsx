import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ColorPalette, SAMPLE_RECIPIENTS, UI_FONTS } from '@/constants/theme';

type DemoStyle = 'classic' | 'obsidian' | 'royal';

interface LiveDemoCardProps {
  palette: ColorPalette;
  onUseTemplate: (templateId: string, name: string) => void;
}

const DEMO_STYLES: Record<
  DemoStyle,
  {
    label: string;
    templateId: string;
    bg: string;
    border: string;
    title: string;
    muted: string;
    accent: string;
  }
> = {
  classic: {
    label: 'Heritage',
    templateId: 'builtin:classic',
    bg: '#FCF9F2',
    border: '#C59B4E',
    title: '#1B1814',
    muted: '#6C6458',
    accent: '#9C7029',
  },
  obsidian: {
    label: 'Obsidian',
    templateId: 'builtin:obsidian',
    bg: '#151513',
    border: '#D6AE68',
    title: '#F7F3EA',
    muted: '#B3AA9B',
    accent: '#D6AE68',
  },
  royal: {
    label: 'Royal',
    templateId: 'builtin:royal',
    bg: '#101D33',
    border: '#D4AC63',
    title: '#F8F2E4',
    muted: '#B4C3D8',
    accent: '#E2C07E',
  },
};

export function LiveDemoCard({ palette, onUseTemplate }: LiveDemoCardProps) {
  const [styleKey, setStyleKey] = useState<DemoStyle>('classic');
  const [name, setName] = useState<string>(SAMPLE_RECIPIENTS[0]);
  const [showSeal, setShowSeal] = useState<boolean>(true);

  const spec = DEMO_STYLES[styleKey];

  return (
    <View
      style={[
        styles.wrapper,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}
    >
      <View style={styles.topHeader}>
        <View>
          <Text style={[styles.sectionKicker, { color: palette.accentText }]}>
            INTERACTIVE PREVIEW
          </Text>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Tap name to test live rendering
          </Text>
        </View>
      </View>

      {/* Live Certificate Surface */}
      <View
        style={[
          styles.certFrame,
          { backgroundColor: spec.bg, borderColor: spec.border },
        ]}
      >
        <View
          style={[
            styles.certInnerBorder,
            { borderColor: `${spec.border}55` },
          ]}
        >
          <Text style={[styles.certKicker, { color: spec.accent }]}>
            CERTIFICATE OF EXCELLENCE
          </Text>

          <Text style={[styles.certSub, { color: spec.muted }]}>
            Proudly presented to
          </Text>

          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Recipient Name"
            placeholderTextColor={spec.muted}
            style={[
              styles.certNameInput,
              {
                color: spec.title,
                borderBottomColor: `${spec.border}66`,
              },
            ]}
            textAlign="center"
            returnKeyType="done"
          />

          <Text style={[styles.certBody, { color: spec.muted }]}>
            For demonstrating exceptional design leadership and technical rigor.
          </Text>

          <View style={styles.certFooter}>
            <View style={styles.sigBlock}>
              <Text style={[styles.sigScript, { color: spec.title }]}>
                E. Vance
              </Text>
              <View
                style={[
                  styles.sigRule,
                  { backgroundColor: `${spec.border}66` },
                ]}
              />
              <Text style={[styles.sigCaption, { color: spec.muted }]}>
                DIRECTOR
              </Text>
            </View>

            {showSeal ? (
              <View
                style={[
                  styles.sealRing,
                  {
                    borderColor: spec.border,
                    backgroundColor: `${spec.border}18`,
                  },
                ]}
              >
                <Ionicons name="ribbon-outline" size={20} color={spec.accent} />
              </View>
            ) : (
              <View style={{ width: 42, height: 42 }} />
            )}
          </View>
        </View>
      </View>

      {/* Controls Bar */}
      <View style={styles.controlsBar}>
        <View style={styles.themeTabs}>
          {(['classic', 'obsidian', 'royal'] as DemoStyle[]).map((key) => {
            const active = styleKey === key;
            return (
              <Pressable
                key={key}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setStyleKey(key);
                }}
                style={[
                  styles.themeTab,
                  {
                    backgroundColor: active
                      ? palette.primaryBg
                      : palette.surfaceMuted,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.themeTabText,
                    {
                      color: active ? palette.primaryText : palette.textSecondary,
                    },
                  ]}
                >
                  {DEMO_STYLES[key].label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setShowSeal((v) => !v);
          }}
          style={[
            styles.sealToggle,
            {
              backgroundColor: showSeal
                ? palette.accentSoft
                : palette.surfaceMuted,
              borderColor: showSeal ? palette.accent : palette.border,
            },
          ]}
        >
          <Ionicons
            name={showSeal ? 'shield-checkmark' : 'shield-outline'}
            size={16}
            color={showSeal ? palette.accentText : palette.textSecondary}
          />
          <Text
            style={[
              styles.sealToggleText,
              { color: showSeal ? palette.accentText : palette.textSecondary },
            ]}
          >
            Seal
          </Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onUseTemplate(spec.templateId, name.trim() || SAMPLE_RECIPIENTS[0]);
        }}
        style={[styles.openStudioBtn, { backgroundColor: palette.primaryBg }]}
      >
        <Text style={[styles.openStudioText, { color: palette.primaryText }]}>
          Customize in Studio
        </Text>
        <Ionicons
          name="arrow-forward"
          size={17}
          color={palette.primaryText}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionKicker: {
    fontFamily: UI_FONTS.bold,
    fontSize: 11,
    letterSpacing: 1.4,
    marginBottom: 2,
  },
  sectionTitle: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 15,
  },
  certFrame: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 10,
  },
  certInnerBorder: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 18,
    alignItems: 'center',
  },
  certKicker: {
    fontFamily: UI_FONTS.bold,
    fontSize: 9,
    letterSpacing: 2.2,
    marginBottom: 8,
  },
  certSub: {
    fontFamily: UI_FONTS.regular,
    fontSize: 11,
    marginBottom: 4,
  },
  certNameInput: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 24,
    width: '100%',
    paddingVertical: 6,
    borderBottomWidth: 1,
    marginBottom: 10,
  },
  certBody: {
    fontFamily: UI_FONTS.regular,
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
    maxWidth: 260,
    marginBottom: 14,
  },
  certFooter: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  sigBlock: {
    alignItems: 'center',
    minWidth: 100,
  },
  sigScript: {
    fontFamily: 'GreatVibes_400Regular',
    fontSize: 22,
    marginBottom: 2,
  },
  sigRule: {
    width: 96,
    height: 1,
    marginBottom: 4,
  },
  sigCaption: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 8,
    letterSpacing: 1.4,
  },
  sealRing: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  themeTabs: {
    flexDirection: 'row',
    gap: 6,
    flex: 1,
  },
  themeTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  themeTabText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 12,
  },
  sealToggle: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sealToggleText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 12,
  },
  openStudioBtn: {
    minHeight: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  openStudioText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 14,
  },
});
