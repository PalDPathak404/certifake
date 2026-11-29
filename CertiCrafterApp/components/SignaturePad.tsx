import React, { useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { DrawnSignatureData } from '@/types/certificate';
import {
  ColorPalette,
  SIGNATURE_INK_COLORS,
  UI_FONTS,
} from '@/constants/theme';

type PadBackground = 'grid' | 'white' | 'dark';

interface SignaturePadProps {
  palette: ColorPalette;
  initialData?: DrawnSignatureData | null;
  onSave: (data: DrawnSignatureData) => void;
  onCancel: () => void;
}

const STROKE_WEIGHTS = [
  { label: 'Fine', width: 3 },
  { label: 'Medium', width: 5 },
  { label: 'Bold', width: 8 },
];

export function SignaturePad({
  palette,
  initialData,
  onSave,
  onCancel,
}: SignaturePadProps) {
  const [inkColor, setInkColor] = useState<string>(
    initialData?.color || '#1A1A1A'
  );
  const [padBg, setPadBg] = useState<PadBackground>(
    initialData?.color === '#FBF9F6' ? 'dark' : 'grid'
  );
  const [strokeWidth, setStrokeWidth] = useState<number>(
    initialData?.strokeWidth || 5
  );
  const [paths, setPaths] = useState<string[]>(initialData?.paths || []);
  const [activePath, setActivePath] = useState<string>('');
  const [padSize, setPadSize] = useState({ width: 340, height: 220 });

  const currentPathRef = useRef<string>('');
  const padSizeRef = useRef(padSize);
  padSizeRef.current = padSize;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          const d = `M ${locationX.toFixed(1)} ${locationY.toFixed(1)}`;
          currentPathRef.current = d;
          setActivePath(d);
        },
        onPanResponderMove: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          const clampedX = Math.max(0, Math.min(padSizeRef.current.width, locationX));
          const clampedY = Math.max(0, Math.min(padSizeRef.current.height, locationY));
          const next = `${currentPathRef.current} L ${clampedX.toFixed(1)} ${clampedY.toFixed(1)}`;
          currentPathRef.current = next;
          setActivePath(next);
        },
        onPanResponderRelease: () => {
          if (currentPathRef.current) {
            const finished = currentPathRef.current;
            setPaths((prev) => [...prev, finished]);
            currentPathRef.current = '';
            setActivePath('');
          }
        },
        onPanResponderTerminate: () => {
          if (currentPathRef.current) {
            const finished = currentPathRef.current;
            setPaths((prev) => [...prev, finished]);
            currentPathRef.current = '';
            setActivePath('');
          }
        },
      }),
    []
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 10 && height > 10) {
      setPadSize({ width, height });
    }
  };

  const handleUndo = () => {
    Haptics.selectionAsync().catch(() => {});
    setPaths((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    Haptics.selectionAsync().catch(() => {});
    setPaths([]);
    setActivePath('');
    currentPathRef.current = '';
  };

  const handleSelectInk = (hex: string) => {
    Haptics.selectionAsync().catch(() => {});
    setInkColor(hex);
    if (hex === '#FBF9F6') {
      setPadBg('dark');
    } else if (padBg === 'dark') {
      setPadBg('grid');
    }
  };

  const handleSave = () => {
    if (paths.length === 0) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    onSave({
      paths,
      color: inkColor,
      strokeWidth,
      viewBoxWidth: padSize.width,
      viewBoxHeight: padSize.height,
    });
  };

  const canvasBgColor =
    padBg === 'dark' ? '#141412' : padBg === 'white' ? '#FFFFFF' : '#FBF9F5';

  const gridLines = useMemo(() => {
    if (padBg !== 'grid') return null;
    const step = 28;
    const vCount = Math.ceil(padSize.width / step);
    const hCount = Math.ceil(padSize.height / step);
    const lines: React.ReactNode[] = [];
    for (let i = 1; i < vCount; i++) {
      lines.push(
        <Line
          key={`v_${i}`}
          x1={i * step}
          y1={0}
          x2={i * step}
          y2={padSize.height}
          stroke="#E7E1D7"
          strokeWidth={1}
        />
      );
    }
    for (let j = 1; j < hCount; j++) {
      lines.push(
        <Line
          key={`h_${j}`}
          x1={0}
          y1={j * step}
          x2={padSize.width}
          y2={j * step}
          stroke="#E7E1D7"
          strokeWidth={1}
        />
      );
    }
    return lines;
  }, [padBg, padSize.width, padSize.height]);

  return (
    <View style={styles.container}>
      {/* Ink Color & Pad Background Controls */}
      <View
        style={[
          styles.controlCard,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View style={styles.controlRow}>
          <Text style={[styles.controlLabel, { color: palette.textSecondary }]}>
            Ink Color
          </Text>
          <View style={styles.swatchRow}>
            {SIGNATURE_INK_COLORS.map((swatch) => {
              const active = inkColor.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <Pressable
                  key={swatch.hex}
                  onPress={() => handleSelectInk(swatch.hex)}
                  accessibilityLabel={`Select ${swatch.label} ink`}
                  style={[
                    styles.swatchHit,
                    active && {
                      borderColor: palette.accent,
                      borderWidth: 2,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.swatchDot,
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
        </View>

        <View
          style={[styles.divider, { backgroundColor: palette.border }]}
        />

        <View style={styles.controlRow}>
          <Text style={[styles.controlLabel, { color: palette.textSecondary }]}>
            Canvas Backdrop
          </Text>
          <View style={styles.segmentRow}>
            {(
              [
                { id: 'grid', label: 'Grid' },
                { id: 'white', label: 'Light' },
                { id: 'dark', label: 'Dark' },
              ] as const
            ).map((bg) => {
              const active = padBg === bg.id;
              return (
                <Pressable
                  key={bg.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setPadBg(bg.id);
                  }}
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor: active
                        ? palette.primaryBg
                        : palette.surfaceMuted,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: active ? palette.primaryText : palette.textSecondary,
                      },
                    ]}
                  >
                    {bg.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View
          style={[styles.divider, { backgroundColor: palette.border }]}
        />

        <View style={styles.controlRow}>
          <Text style={[styles.controlLabel, { color: palette.textSecondary }]}>
            Stroke Nib
          </Text>
          <View style={styles.segmentRow}>
            {STROKE_WEIGHTS.map((w) => {
              const active = strokeWidth === w.width;
              return (
                <Pressable
                  key={w.label}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setStrokeWidth(w.width);
                  }}
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor: active
                        ? palette.primaryBg
                        : palette.surfaceMuted,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: active ? palette.primaryText : palette.textSecondary,
                      },
                    ]}
                  >
                    {w.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Drawing Surface */}
      <View
        style={[
          styles.padFrame,
          {
            backgroundColor: canvasBgColor,
            borderColor: palette.borderStrong,
          },
        ]}
        onLayout={handleLayout}
        {...panResponder.panHandlers}
      >
        <Svg width="100%" height="100%">
          {gridLines}
          {/* Subtle baseline guide */}
          <Line
            x1={24}
            y1={padSize.height * 0.74}
            x2={padSize.width - 24}
            y2={padSize.height * 0.74}
            stroke={padBg === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(20,20,19,0.14)'}
            strokeDasharray="6 6"
            strokeWidth={1.2}
          />
          {paths.map((d, i) => (
            <Path
              key={`stroke_${i}`}
              d={d}
              stroke={inkColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
          {activePath ? (
            <Path
              d={activePath}
              stroke={inkColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ) : null}
        </Svg>

        {paths.length === 0 && !activePath ? (
          <View pointerEvents="none" style={styles.emptyPrompt}>
            <Ionicons
              name="pencil-outline"
              size={22}
              color={padBg === 'dark' ? '#8A847A' : '#8C857A'}
            />
            <Text
              style={[
                styles.emptyPromptText,
                { color: padBg === 'dark' ? '#8A847A' : '#8C857A' },
              ]}
            >
              Sign smoothly with your finger or stylus
            </Text>
          </View>
        ) : null}
      </View>

      {/* Quick Pad Actions */}
      <View style={styles.utilityRow}>
        <Pressable
          onPress={handleUndo}
          disabled={paths.length === 0}
          style={[
            styles.utilityBtn,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: paths.length === 0 ? 0.45 : 1,
            },
          ]}
        >
          <Ionicons name="arrow-undo-outline" size={18} color={palette.text} />
          <Text style={[styles.utilityText, { color: palette.text }]}>Undo</Text>
        </Pressable>

        <Pressable
          onPress={handleClear}
          disabled={paths.length === 0}
          style={[
            styles.utilityBtn,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: paths.length === 0 ? 0.45 : 1,
            },
          ]}
        >
          <Ionicons name="trash-outline" size={18} color={palette.danger} />
          <Text style={[styles.utilityText, { color: palette.danger }]}>Clear</Text>
        </Pressable>
      </View>

      {/* Bottom Primary Actions */}
      <View style={styles.footerRow}>
        <Pressable
          onPress={onCancel}
          style={[
            styles.cancelBtn,
            { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.cancelText, { color: palette.text }]}>Cancel</Text>
        </Pressable>

        <Pressable
          onPress={handleSave}
          disabled={paths.length === 0}
          style={[
            styles.saveBtn,
            {
              backgroundColor: palette.primaryBg,
              opacity: paths.length === 0 ? 0.45 : 1,
            },
          ]}
        >
          <Ionicons
            name="checkmark-circle-outline"
            size={20}
            color={palette.primaryText}
          />
          <Text style={[styles.saveText, { color: palette.primaryText }]}>
            Apply Signature
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 14,
  },
  controlCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    gap: 10,
  },
  controlLabel: {
    fontFamily: UI_FONTS.medium,
    fontSize: 13,
  },
  divider: {
    height: 1,
    marginVertical: 4,
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  swatchHit: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  swatchDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 6,
  },
  segmentBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 12,
  },
  padFrame: {
    flex: 1,
    minHeight: 240,
    borderRadius: 20,
    borderWidth: 1.5,
    overflow: 'hidden',
    position: 'relative',
  },
  emptyPrompt: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyPromptText: {
    fontFamily: UI_FONTS.medium,
    fontSize: 13,
  },
  utilityRow: {
    flexDirection: 'row',
    gap: 10,
  },
  utilityBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  utilityText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 14,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 4,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 15,
  },
  saveBtn: {
    flex: 2,
    minHeight: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 15,
  },
});
