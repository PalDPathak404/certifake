import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/context/AppContext';
import { CertificateCanvas } from '@/components/CertificateCanvas';
import {
  BUILTIN_TEMPLATES,
  FONT_OPTIONS,
  SAMPLE_RECIPIENTS,
  TEXT_COLOR_PRESETS,
  UI_FONTS,
} from '@/constants/theme';
import {
  detectNamePlaceholder,
  mapFontStyleToOption,
} from '@/services/aiService';
import { SignatureSlot } from '@/types/certificate';

type ToolTab = 'template' | 'names' | 'type' | 'sign';

export default function StudioScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string; _t?: string }>();
  const {
    palette,
    draft,
    updateDraft,
    resetDraft,
    saveDraftAsProject,
    settings,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ToolTab>('template');

  useEffect(() => {
    if (
      params.tab === 'template' ||
      params.tab === 'names' ||
      params.tab === 'type' ||
      params.tab === 'sign'
    ) {
      setActiveTab(params.tab);
    }
  }, [params.tab, params._t]);
  const [selectedTarget, setSelectedTarget] = useState<'name' | string>('name');
  const [isDraggingCanvas, setIsDraggingCanvas] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hexDraft, setHexDraft] = useState(draft.typography.color);

  const previewRecipient = useMemo(() => {
    if (draft.mode === 'single') {
      return draft.singleName.trim() || SAMPLE_RECIPIENTS[0];
    }
    const first = draft.bulkNamesText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean);
    return first || SAMPLE_RECIPIENTS[0];
  }, [draft.mode, draft.singleName, draft.bulkNamesText]);

  const recipientCount = useMemo(() => {
    if (draft.mode === 'single') {
      return draft.singleName.trim() ? 1 : 0;
    }
    return draft.bulkNamesText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean).length;
  }, [draft.mode, draft.singleName, draft.bulkNamesText]);

  const runAiDetection = async (
    uri: string,
    base64?: string | null,
    mimeType?: string
  ) => {
    setAnalyzing(true);
    try {
      const result = await detectNamePlaceholder({
        templateUri: uri,
        base64,
        mimeType,
        apiBaseUrl: settings.apiBaseUrl,
      });

      const mappedFont = mapFontStyleToOption(result.fontStyle);
      const scaledSize = Math.round(
        Math.max(22, Math.min(86, result.fontSize * 9.5))
      );

      updateDraft((prev) => ({
        ...prev,
        aiDetected: true,
        typography: {
          ...prev.typography,
          x: result.x,
          y: result.y,
          fontSize: scaledSize,
          color: result.color || prev.typography.color,
          fontId: mappedFont,
          bold: result.fontWeight === 'bold',
        },
      }));
      setHexDraft(result.color || draft.typography.color);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      showToast(
        result.message ||
          (result.found
            ? 'AI positioned the recipient name automatically.'
            : 'Centered fallback applied — drag to fine-tune.'),
        result.isFallback ? 'info' : 'success'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePickTemplate = async (source: 'library' | 'camera') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        showToast('Camera permission is required to scan a template.', 'error');
        return;
      }
    } else {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast('Photo library access is required to import a template.', 'error');
        return;
      }
    }

    const res =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.92,
            base64: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.92,
            base64: true,
          });

    if (!res.canceled && res.assets[0]) {
      const asset = res.assets[0];
      const ratio =
        asset.width && asset.height ? asset.width / asset.height : 1.414;
      updateDraft((prev) => ({
        ...prev,
        templateUri: asset.uri,
        templateBase64: asset.base64 ?? null,
        templateMimeType: asset.mimeType || 'image/png',
        templateAspectRatio: ratio,
        aiDetected: false,
      }));
      setSelectedTarget('name');
      await runAiDetection(
        asset.uri,
        asset.base64 ?? null,
        asset.mimeType || 'image/png'
      );
    }
  };

  const handleSelectBuiltin = (templateId: string) => {
    Haptics.selectionAsync().catch(() => {});
    const spec =
      BUILTIN_TEMPLATES.find((t) => t.id === templateId) ||
      BUILTIN_TEMPLATES[0];
    updateDraft((prev) => ({
      ...prev,
      templateUri: spec.id,
      templateBase64: null,
      templateAspectRatio: spec.aspectRatio,
      aiDetected: true,
      typography: {
        ...prev.typography,
        x: 50,
        y: spec.defaultY,
        color: spec.defaultTextColor,
      },
    }));
    setHexDraft(spec.defaultTextColor);
    setSelectedTarget('name');
  };

  const handleNudge = (dx: number, dy: number) => {
    Haptics.selectionAsync().catch(() => {});
    if (selectedTarget === 'name') {
      updateDraft((prev) => ({
        ...prev,
        typography: {
          ...prev.typography,
          x: Number(Math.max(4, Math.min(96, prev.typography.x + dx)).toFixed(1)),
          y: Number(Math.max(4, Math.min(96, prev.typography.y + dy)).toFixed(1)),
        },
      }));
    } else {
      updateDraft((prev) => ({
        ...prev,
        signatures: prev.signatures.map((s) =>
          s.id === selectedTarget
            ? {
                ...s,
                x: Number(Math.max(4, Math.min(96, s.x + dx)).toFixed(1)),
                y: Number(Math.max(4, Math.min(96, s.y + dy)).toFixed(1)),
              }
            : s
        ),
      }));
    }
  };

  const handleCenterHorizontal = () => {
    Haptics.selectionAsync().catch(() => {});
    if (selectedTarget === 'name') {
      updateDraft((prev) => ({
        ...prev,
        typography: { ...prev.typography, x: 50 },
      }));
    } else {
      updateDraft((prev) => ({
        ...prev,
        signatures: prev.signatures.map((s) =>
          s.id === selectedTarget ? { ...s, x: 50 } : s
        ),
      }));
    }
  };

  const handleAddSignatureSlot = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const idx = draft.signatures.length + 1;
    const newSlot: SignatureSlot = {
      id: `sig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: idx === 1 ? 'Director Signature' : `Authority ${idx}`,
      imageUri: null,
      drawn: null,
      x: idx % 2 === 1 ? 27 : 73,
      y: 80,
      width: 190,
    };
    updateDraft((prev) => ({
      ...prev,
      signatures: [...prev.signatures, newSlot],
    }));
    setSelectedTarget(newSlot.id);
  };

  const handleUploadSignatureImage = async (slotId: string) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast('Photo library access is needed to pick a signature.', 'error');
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
    });

    if (!res.canceled && res.assets[0]) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      updateDraft((prev) => ({
        ...prev,
        signatures: prev.signatures.map((s) =>
          s.id === slotId
            ? { ...s, imageUri: res.assets[0].uri, drawn: null }
            : s
        ),
      }));
      setSelectedTarget(slotId);
      showToast('Signature image added.', 'success');
    }
  };

  const handleRemoveSignature = (slotId: string) => {
    Haptics.selectionAsync().catch(() => {});
    updateDraft((prev) => ({
      ...prev,
      signatures: prev.signatures.filter((s) => s.id !== slotId),
    }));
    if (selectedTarget === slotId) {
      setSelectedTarget('name');
    }
  };

  const handleGenerateAndSave = async () => {
    setSaving(true);
    try {
      const saved = await saveDraftAsProject();
      if (saved) {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});
        router.push('/(tabs)/workspace');
      }
    } finally {
      setSaving(false);
    }
  };

  const selectedLabel =
    selectedTarget === 'name'
      ? 'Recipient Name'
      : draft.signatures.find((s) => s.id === selectedTarget)?.label ||
        'Signature';

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: palette.bg }]}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Compact Studio Header */}
        <View style={[styles.topBar, { borderBottomColor: palette.border }]}>
          <View>
            <Text style={[styles.headerTitle, { color: palette.text }]}>
              {draft.editingProjectId ? 'Edit Batch' : 'Studio'}
            </Text>
            <Text style={[styles.headerMeta, { color: palette.textMuted }]}>
              {recipientCount} {recipientCount === 1 ? 'recipient' : 'recipients'}{' '}
              · {draft.signatures.length}{' '}
              {draft.signatures.length === 1 ? 'signature' : 'signatures'}
            </Text>
          </View>

          <View style={styles.topBtnGroup}>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                resetDraft();
                setSelectedTarget('name');
                showToast('Studio cleared.', 'info');
              }}
              style={[
                styles.resetBtn,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <Ionicons
                name="refresh-outline"
                size={18}
                color={palette.textSecondary}
              />
            </Pressable>

            <Pressable
              onPress={handleGenerateAndSave}
              disabled={saving || !draft.templateUri}
              style={[
                styles.headerSaveBtn,
                {
                  backgroundColor: palette.primaryBg,
                  opacity: saving || !draft.templateUri ? 0.45 : 1,
                },
              ]}
            >
              {saving ? (
                <ActivityIndicator size="small" color={palette.primaryText} />
              ) : (
                <>
                  <Ionicons
                    name="checkmark-done"
                    size={17}
                    color={palette.primaryText}
                  />
                  <Text
                    style={[
                      styles.headerSaveText,
                      { color: palette.primaryText },
                    ]}
                  >
                    Save Batch
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

        <ScrollView
          scrollEnabled={!isDraggingCanvas}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Interactive Canvas Stage */}
          {draft.templateUri ? (
            <View style={styles.stageWrap}>
              <View
                style={[
                  styles.canvasCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderStrong,
                  },
                ]}
              >
                <CertificateCanvas
                  templateUri={draft.templateUri}
                  aspectRatio={draft.templateAspectRatio}
                  recipientName={previewRecipient}
                  typography={draft.typography}
                  signatures={draft.signatures}
                  interactive
                  selectedTarget={selectedTarget}
                  onSelectTarget={setSelectedTarget}
                  onDragStateChange={setIsDraggingCanvas}
                  onMoveName={(x, y) =>
                    updateDraft((prev) => ({
                      ...prev,
                      typography: { ...prev.typography, x, y },
                    }))
                  }
                  onMoveSignature={(slotId, x, y) =>
                    updateDraft((prev) => ({
                      ...prev,
                      signatures: prev.signatures.map((s) =>
                        s.id === slotId ? { ...s, x, y } : s
                      ),
                    }))
                  }
                />
              </View>

              {/* Mobile Precision Nudge Bar */}
              <View
                style={[
                  styles.nudgeBar,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <View style={styles.nudgeInfo}>
                  <Text
                    numberOfLines={1}
                    style={[styles.nudgeLabel, { color: palette.text }]}
                  >
                    {selectedLabel}
                  </Text>
                  <Text
                    style={[styles.nudgeHint, { color: palette.textMuted }]}
                  >
                    Drag on canvas or nudge
                  </Text>
                </View>

                <View style={styles.nudgeBtns}>
                  <Pressable
                    onPress={() => handleNudge(-1, 0)}
                    style={[
                      styles.nudgeBtn,
                      { backgroundColor: palette.surfaceMuted },
                    ]}
                  >
                    <Ionicons
                      name="chevron-back"
                      size={17}
                      color={palette.text}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => handleNudge(0, -1)}
                    style={[
                      styles.nudgeBtn,
                      { backgroundColor: palette.surfaceMuted },
                    ]}
                  >
                    <Ionicons
                      name="chevron-up"
                      size={17}
                      color={palette.text}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => handleNudge(0, 1)}
                    style={[
                      styles.nudgeBtn,
                      { backgroundColor: palette.surfaceMuted },
                    ]}
                  >
                    <Ionicons
                      name="chevron-down"
                      size={17}
                      color={palette.text}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => handleNudge(1, 0)}
                    style={[
                      styles.nudgeBtn,
                      { backgroundColor: palette.surfaceMuted },
                    ]}
                  >
                    <Ionicons
                      name="chevron-forward"
                      size={17}
                      color={palette.text}
                    />
                  </Pressable>
                  <Pressable
                    onPress={handleCenterHorizontal}
                    style={[
                      styles.nudgeBtn,
                      { backgroundColor: palette.accentSoft },
                    ]}
                  >
                    <Ionicons
                      name="locate-outline"
                      size={17}
                      color={palette.accentText}
                    />
                  </Pressable>
                </View>
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.emptyCanvasCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: palette.accentSoft },
                ]}
              >
                <Ionicons
                  name="image-outline"
                  size={28}
                  color={palette.accentText}
                />
              </View>
              <Text style={[styles.emptyTitle, { color: palette.text }]}>
                Choose a Certificate Template
              </Text>
              <Text
                style={[styles.emptySubtitle, { color: palette.textSecondary }]}
              >
                Import a blank design from Photos, scan with Camera, or pick a
                built-in layout below.
              </Text>

              <View style={styles.emptyActions}>
                <Pressable
                  onPress={() => handlePickTemplate('library')}
                  style={[
                    styles.emptyPrimaryBtn,
                    { backgroundColor: palette.primaryBg },
                  ]}
                >
                  <Ionicons
                    name="images-outline"
                    size={18}
                    color={palette.primaryText}
                  />
                  <Text
                    style={[
                      styles.emptyPrimaryText,
                      { color: palette.primaryText },
                    ]}
                  >
                    Photo Library
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => handlePickTemplate('camera')}
                  style={[
                    styles.emptySecondaryBtn,
                    {
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="camera-outline"
                    size={18}
                    color={palette.text}
                  />
                  <Text
                    style={[styles.emptySecondaryText, { color: palette.text }]}
                  >
                    Camera
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* 4-Tab Tool Selector */}
          <View
            style={[
              styles.toolTabs,
              {
                backgroundColor: palette.surfaceMuted,
                borderColor: palette.border,
              },
            ]}
          >
            {(
              [
                { id: 'template', label: 'Template', icon: 'image-outline' },
                { id: 'names', label: 'Names', icon: 'people-outline' },
                { id: 'type', label: 'Type', icon: 'text-outline' },
                { id: 'sign', label: 'Sign', icon: 'pencil-outline' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setActiveTab(tab.id);
                  }}
                  style={[
                    styles.toolTabBtn,
                    active && { backgroundColor: palette.surface },
                  ]}
                >
                  <Ionicons
                    name={tab.icon}
                    size={16}
                    color={active ? palette.accentText : palette.textMuted}
                  />
                  <Text
                    style={[
                      styles.toolTabText,
                      {
                        color: active ? palette.text : palette.textMuted,
                      },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* TAB 1: TEMPLATE */}
          {activeTab === 'template' ? (
            <View
              style={[
                styles.panelCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.panelTitle, { color: palette.text }]}>
                Import Template
              </Text>

              <View style={styles.rowGap}>
                <Pressable
                  onPress={() => handlePickTemplate('library')}
                  style={[
                    styles.actionTile,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="images-outline"
                    size={20}
                    color={palette.accentText}
                  />
                  <Text style={[styles.tileText, { color: palette.text }]}>
                    From Photos
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => handlePickTemplate('camera')}
                  style={[
                    styles.actionTile,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="camera-outline"
                    size={20}
                    color={palette.accentText}
                  />
                  <Text style={[styles.tileText, { color: palette.text }]}>
                    Use Camera
                  </Text>
                </Pressable>
              </View>

              {draft.templateUri ? (
                <Pressable
                  onPress={() =>
                    runAiDetection(
                      draft.templateUri!,
                      draft.templateBase64,
                      draft.templateMimeType
                    )
                  }
                  disabled={analyzing}
                  style={[
                    styles.aiButton,
                    {
                      backgroundColor: palette.accentSoft,
                      borderColor: palette.accent,
                    },
                  ]}
                >
                  {analyzing ? (
                    <ActivityIndicator size="small" color={palette.accentText} />
                  ) : (
                    <Ionicons
                      name="sparkles"
                      size={18}
                      color={palette.accentText}
                    />
                  )}
                  <Text
                    style={[styles.aiButtonText, { color: palette.accentText }]}
                  >
                    {analyzing
                      ? 'Analyzing placeholder with Gemini AI...'
                      : 'Detect Name Position with AI'}
                  </Text>
                </Pressable>
              ) : null}

              <View
                style={[styles.divider, { backgroundColor: palette.border }]}
              />

              <Text style={[styles.panelSubtitle, { color: palette.textSecondary }]}>
                Or start with a built-in luxury template
              </Text>

              <View style={styles.builtinList}>
                {BUILTIN_TEMPLATES.map((tpl) => {
                  const selected = draft.templateUri === tpl.id;
                  return (
                    <Pressable
                      key={tpl.id}
                      onPress={() => handleSelectBuiltin(tpl.id)}
                      style={[
                        styles.builtinItem,
                        {
                          backgroundColor: selected
                            ? palette.accentSoft
                            : palette.surfaceElevated,
                          borderColor: selected
                            ? palette.accent
                            : palette.border,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.builtinName, { color: palette.text }]}
                        >
                          {tpl.name}
                        </Text>
                        <Text
                          style={[
                            styles.builtinSub,
                            { color: palette.textMuted },
                          ]}
                        >
                          {tpl.subtitle}
                        </Text>
                      </View>
                      <Ionicons
                        name={
                          selected
                            ? 'checkmark-circle'
                            : 'add-circle-outline'
                        }
                        size={22}
                        color={selected ? palette.accentText : palette.textMuted}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* TAB 2: NAMES */}
          {activeTab === 'names' ? (
            <View
              style={[
                styles.panelCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Batch Title
              </Text>
              <TextInput
                value={draft.batchName}
                onChangeText={(text) =>
                  updateDraft((prev) => ({ ...prev, batchName: text }))
                }
                placeholder="e.g. Spring Design Fellowship 2026"
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.textInput,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.borderStrong,
                    color: palette.text,
                  },
                ]}
              />

              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Generation Mode
              </Text>
              <View style={styles.rowGap}>
                {(
                  [
                    { id: 'single', label: 'Single Recipient' },
                    { id: 'bulk', label: 'Bulk Batch List' },
                  ] as const
                ).map((mode) => {
                  const active = draft.mode === mode.id;
                  return (
                    <Pressable
                      key={mode.id}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        updateDraft((prev) => ({ ...prev, mode: mode.id }));
                      }}
                      style={[
                        styles.modeBtn,
                        {
                          backgroundColor: active
                            ? palette.primaryBg
                            : palette.surfaceMuted,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeBtnText,
                          {
                            color: active
                              ? palette.primaryText
                              : palette.textSecondary,
                          },
                        ]}
                      >
                        {mode.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {draft.mode === 'single' ? (
                <>
                  <Text
                    style={[styles.fieldLabel, { color: palette.textSecondary }]}
                  >
                    Recipient Full Name
                  </Text>
                  <TextInput
                    value={draft.singleName}
                    onChangeText={(text) =>
                      updateDraft((prev) => ({ ...prev, singleName: text }))
                    }
                    placeholder="Alex Morgan"
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: palette.surfaceElevated,
                        borderColor: palette.borderStrong,
                        color: palette.text,
                      },
                    ]}
                  />
                </>
              ) : (
                <>
                  <View style={styles.labelRowBetween}>
                    <Text
                      style={[
                        styles.fieldLabel,
                        { color: palette.textSecondary, marginTop: 0 },
                      ]}
                    >
                      One Name Per Line ({recipientCount})
                    </Text>
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        updateDraft((prev) => ({
                          ...prev,
                          bulkNamesText: SAMPLE_RECIPIENTS.join('\n'),
                        }));
                      }}
                      hitSlop={10}
                    >
                      <Text
                        style={[
                          styles.inlineAction,
                          { color: palette.accentText },
                        ]}
                      >
                        Load sample list
                      </Text>
                    </Pressable>
                  </View>

                  <TextInput
                    value={draft.bulkNamesText}
                    onChangeText={(text) =>
                      updateDraft((prev) => ({ ...prev, bulkNamesText: text }))
                    }
                    multiline
                    numberOfLines={6}
                    textAlignVertical="top"
                    placeholder={'Alex Morgan\nPriya Sharma\nLiam Vance'}
                    placeholderTextColor={palette.textMuted}
                    style={[
                      styles.multilineInput,
                      {
                        backgroundColor: palette.surfaceElevated,
                        borderColor: palette.borderStrong,
                        color: palette.text,
                      },
                    ]}
                  />
                </>
              )}
            </View>
          ) : null}

          {/* TAB 3: TYPOGRAPHY */}
          {activeTab === 'type' ? (
            <View
              style={[
                styles.panelCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Typeface
              </Text>
              <View style={styles.fontGrid}>
                {FONT_OPTIONS.map((font) => {
                  const active = draft.typography.fontId === font.id;
                  return (
                    <Pressable
                      key={font.id}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setSelectedTarget('name');
                        updateDraft((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, fontId: font.id },
                        }));
                      }}
                      style={[
                        styles.fontCard,
                        {
                          backgroundColor: active
                            ? palette.accentSoft
                            : palette.surfaceElevated,
                          borderColor: active ? palette.accent : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontFamily: font.bold,
                          fontSize: 18,
                          color: palette.text,
                        }}
                      >
                        {font.label}
                      </Text>
                      <Text
                        style={[styles.fontCat, { color: palette.textMuted }]}
                      >
                        {font.category}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.labelRowBetween}>
                <Text
                  style={[styles.fieldLabel, { color: palette.textSecondary }]}
                >
                  Font Size
                </Text>
                <Text style={[styles.metricValue, { color: palette.text }]}>
                  {Math.round(draft.typography.fontSize)} px
                </Text>
              </View>
              <Slider
                minimumValue={18}
                maximumValue={96}
                step={1}
                value={draft.typography.fontSize}
                minimumTrackTintColor={palette.accent}
                maximumTrackTintColor={palette.borderStrong}
                thumbTintColor={palette.accent}
                onValueChange={(val) =>
                  updateDraft((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, fontSize: val },
                  }))
                }
              />

              <View style={styles.rowGap}>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    updateDraft((prev) => ({
                      ...prev,
                      typography: {
                        ...prev.typography,
                        bold: !prev.typography.bold,
                      },
                    }));
                  }}
                  style={[
                    styles.styleToggle,
                    {
                      backgroundColor: draft.typography.bold
                        ? palette.primaryBg
                        : palette.surfaceMuted,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.styleToggleText,
                      {
                        color: draft.typography.bold
                          ? palette.primaryText
                          : palette.textSecondary,
                        fontFamily: UI_FONTS.bold,
                      },
                    ]}
                  >
                    B  Bold
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    updateDraft((prev) => ({
                      ...prev,
                      typography: {
                        ...prev.typography,
                        italic: !prev.typography.italic,
                      },
                    }));
                  }}
                  style={[
                    styles.styleToggle,
                    {
                      backgroundColor: draft.typography.italic
                        ? palette.primaryBg
                        : palette.surfaceMuted,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.styleToggleText,
                      {
                        color: draft.typography.italic
                          ? palette.primaryText
                          : palette.textSecondary,
                        fontStyle: 'italic',
                      },
                    ]}
                  >
                    I  Italic
                  </Text>
                </Pressable>
              </View>

              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Text Color
              </Text>
              <View style={styles.colorRow}>
                {TEXT_COLOR_PRESETS.map((swatch) => {
                  const active =
                    draft.typography.color.toLowerCase() ===
                    swatch.hex.toLowerCase();
                  return (
                    <Pressable
                      key={swatch.hex}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setHexDraft(swatch.hex);
                        updateDraft((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, color: swatch.hex },
                        }));
                      }}
                      style={[
                        styles.colorHit,
                        active && {
                          borderColor: palette.accent,
                          borderWidth: 2,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.colorDot,
                          {
                            backgroundColor: swatch.hex,
                            borderColor: palette.borderStrong,
                          },
                        ]}
                      />
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.hexRow}>
                <View
                  style={[
                    styles.hexPreview,
                    {
                      backgroundColor: draft.typography.color,
                      borderColor: palette.borderStrong,
                    },
                  ]}
                />
                <TextInput
                  value={hexDraft}
                  onChangeText={(txt) => {
                    setHexDraft(txt);
                    if (/^#[0-9A-Fa-f]{6}$/.test(txt.trim())) {
                      updateDraft((prev) => ({
                        ...prev,
                        typography: {
                          ...prev.typography,
                          color: txt.trim(),
                        },
                      }));
                    }
                  }}
                  placeholder="#141413"
                  placeholderTextColor={palette.textMuted}
                  autoCapitalize="none"
                  style={[
                    styles.hexInput,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.borderStrong,
                      color: palette.text,
                    },
                  ]}
                />
              </View>
            </View>
          ) : null}

          {/* TAB 4: SIGNATURES */}
          {activeTab === 'sign' ? (
            <View
              style={[
                styles.panelCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <View style={styles.labelRowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.panelTitle, { color: palette.text }]}>
                    Authority Signatures
                  </Text>
                  <Text
                    style={[styles.helperSmall, { color: palette.textMuted }]}
                  >
                    Slot names are for organization only and never printed on the
                    certificate.
                  </Text>
                </View>

                <Pressable
                  onPress={handleAddSignatureSlot}
                  style={[
                    styles.addSigBtn,
                    { backgroundColor: palette.primaryBg },
                  ]}
                >
                  <Ionicons name="add" size={18} color={palette.primaryText} />
                  <Text
                    style={[
                      styles.addSigText,
                      { color: palette.primaryText },
                    ]}
                  >
                    Add
                  </Text>
                </Pressable>
              </View>

              {draft.signatures.length === 0 ? (
                <View
                  style={[
                    styles.emptySigBox,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="pencil-outline"
                    size={22}
                    color={palette.textMuted}
                  />
                  <Text
                    style={[styles.emptySigText, { color: palette.textSecondary }]}
                  >
                    No signatures yet. Tap Add to draw with touch or import a
                    transparent PNG signature.
                  </Text>
                </View>
              ) : (
                draft.signatures.map((slot) => {
                  const hasArt = Boolean(
                    slot.imageUri || (slot.drawn && slot.drawn.paths.length > 0)
                  );
                  const isFocused = selectedTarget === slot.id;
                  return (
                    <View
                      key={slot.id}
                      style={[
                        styles.sigCard,
                        {
                          backgroundColor: palette.surfaceElevated,
                          borderColor: isFocused
                            ? palette.accent
                            : palette.border,
                        },
                      ]}
                    >
                      <View style={styles.sigTopRow}>
                        <TextInput
                          value={slot.label}
                          onChangeText={(txt) =>
                            updateDraft((prev) => ({
                              ...prev,
                              signatures: prev.signatures.map((s) =>
                                s.id === slot.id ? { ...s, label: txt } : s
                              ),
                            }))
                          }
                          placeholder="Slot label"
                          placeholderTextColor={palette.textMuted}
                          style={[styles.sigNameInput, { color: palette.text }]}
                        />
                        <Pressable
                          onPress={() => handleRemoveSignature(slot.id)}
                          hitSlop={10}
                          style={styles.deleteSlotBtn}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={18}
                            color={palette.danger}
                          />
                        </Pressable>
                      </View>

                      <View style={styles.rowGap}>
                        <Pressable
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setSelectedTarget(slot.id);
                            router.push({
                              pathname: '/modal',
                              params: { type: 'signature', slotId: slot.id },
                            });
                          }}
                          style={[
                            styles.sigActionBtn,
                            { backgroundColor: palette.primaryBg },
                          ]}
                        >
                          <Ionicons
                            name="pencil"
                            size={16}
                            color={palette.primaryText}
                          />
                          <Text
                            style={[
                              styles.sigActionText,
                              { color: palette.primaryText },
                            ]}
                          >
                            {slot.drawn ? 'Redraw Sign' : 'Draw Sign'}
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => handleUploadSignatureImage(slot.id)}
                          style={[
                            styles.sigActionBtn,
                            {
                              backgroundColor: palette.surface,
                              borderColor: palette.borderStrong,
                              borderWidth: 1,
                            },
                          ]}
                        >
                          <Ionicons
                            name="image-outline"
                            size={16}
                            color={palette.text}
                          />
                          <Text
                            style={[
                              styles.sigActionText,
                              { color: palette.text },
                            ]}
                          >
                            Upload Pic
                          </Text>
                        </Pressable>
                      </View>

                      <View style={styles.labelRowBetween}>
                        <Text
                          style={[
                            styles.helperSmall,
                            { color: palette.textSecondary },
                          ]}
                        >
                          Signature Size {hasArt ? '· Tap to select on canvas' : ''}
                        </Text>
                        <Text
                          style={[styles.metricValue, { color: palette.text }]}
                        >
                          {Math.round(slot.width)} px
                        </Text>
                      </View>
                      <Slider
                        minimumValue={60}
                        maximumValue={400}
                        step={4}
                        value={slot.width}
                        minimumTrackTintColor={palette.accent}
                        maximumTrackTintColor={palette.borderStrong}
                        thumbTintColor={palette.accent}
                        onSlidingStart={() => setSelectedTarget(slot.id)}
                        onValueChange={(val) =>
                          updateDraft((prev) => ({
                            ...prev,
                            signatures: prev.signatures.map((s) =>
                              s.id === slot.id ? { ...s, width: val } : s
                            ),
                          }))
                        }
                      />
                    </View>
                  );
                })
              )}
            </View>
          ) : null}

          {/* Full-Width Bottom Generate CTA */}
          <Pressable
            onPress={handleGenerateAndSave}
            disabled={saving || !draft.templateUri}
            style={[
              styles.bottomCta,
              {
                backgroundColor: palette.primaryBg,
                opacity: saving || !draft.templateUri ? 0.45 : 1,
              },
            ]}
          >
            {saving ? (
              <ActivityIndicator size="small" color={palette.primaryText} />
            ) : (
              <>
                <Ionicons
                  name="layers-outline"
                  size={20}
                  color={palette.primaryText}
                />
                <Text
                  style={[styles.bottomCtaText, { color: palette.primaryText }]}
                >
                  {draft.editingProjectId
                    ? 'Update Batch & Open Workspace'
                    : `Generate ${recipientCount || 1} ${
                        recipientCount === 1 ? 'Certificate' : 'Certificates'
                      }`}
                </Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 22,
  },
  headerMeta: {
    fontFamily: UI_FONTS.medium,
    fontSize: 12,
  },
  topBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resetBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSaveBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerSaveText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 13,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 34,
  },
  stageWrap: {
    gap: 10,
  },
  canvasCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  nudgeBar: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nudgeInfo: {
    flex: 1,
  },
  nudgeLabel: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 13,
  },
  nudgeHint: {
    fontFamily: UI_FONTS.regular,
    fontSize: 11,
  },
  nudgeBtns: {
    flexDirection: 'row',
    gap: 5,
  },
  nudgeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCanvasCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 20,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: UI_FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  emptyActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 6,
  },
  emptyPrimaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyPrimaryText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 14,
  },
  emptySecondaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 13,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptySecondaryText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 14,
  },
  toolTabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 15,
    borderWidth: 1,
    gap: 4,
  },
  toolTabBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  toolTabText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 12,
  },
  panelCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  panelTitle: {
    fontFamily: UI_FONTS.bold,
    fontSize: 16,
  },
  panelSubtitle: {
    fontFamily: UI_FONTS.medium,
    fontSize: 13,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 10,
  },
  actionTile: {
    flex: 1,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  tileText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 14,
  },
  aiButton: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  aiButtonText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 13,
  },
  divider: {
    height: 1,
    marginVertical: 2,
  },
  builtinList: {
    gap: 8,
  },
  builtinItem: {
    minHeight: 58,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  builtinName: {
    fontFamily: UI_FONTS.bold,
    fontSize: 14,
  },
  builtinSub: {
    fontFamily: UI_FONTS.regular,
    fontSize: 12,
  },
  fieldLabel: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 13,
    marginTop: 2,
  },
  textInput: {
    minHeight: 48,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: UI_FONTS.medium,
    fontSize: 15,
  },
  multilineInput: {
    minHeight: 132,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: UI_FONTS.medium,
    fontSize: 15,
    lineHeight: 22,
  },
  modeBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 13,
  },
  labelRowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  inlineAction: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 12,
  },
  metricValue: {
    fontFamily: UI_FONTS.bold,
    fontSize: 13,
  },
  fontGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  fontCard: {
    width: '48.4%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 2,
  },
  fontCat: {
    fontFamily: UI_FONTS.medium,
    fontSize: 11,
  },
  styleToggle: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  styleToggleText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 14,
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  colorHit: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
  },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  hexPreview: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  hexInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: UI_FONTS.semibold,
    fontSize: 14,
  },
  helperSmall: {
    fontFamily: UI_FONTS.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  addSigBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addSigText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 13,
  },
  emptySigBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  emptySigText: {
    fontFamily: UI_FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  sigCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  sigTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sigNameInput: {
    flex: 1,
    fontFamily: UI_FONTS.bold,
    fontSize: 15,
    paddingVertical: 4,
  },
  deleteSlotBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sigActionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sigActionText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 13,
  },
  bottomCta: {
    minHeight: 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 4,
  },
  bottomCtaText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 15,
  },
});
