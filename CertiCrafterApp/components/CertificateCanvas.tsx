import React, {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Image,
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Line,
  Path,
  Polygon,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import ViewShot, { captureRef } from 'react-native-view-shot';
import { NameTypography, SignatureSlot } from '@/types/certificate';
import { resolveCertificateFont } from '@/constants/theme';

export interface CertificateCanvasHandle {
  captureBase64: () => Promise<string>;
}

interface CertificateCanvasProps {
  templateUri: string;
  aspectRatio: number;
  recipientName: string;
  typography: NameTypography;
  signatures: SignatureSlot[];
  interactive?: boolean;
  selectedTarget?: 'name' | string | null;
  onSelectTarget?: (target: 'name' | string) => void;
  onMoveName?: (x: number, y: number) => void;
  onMoveSignature?: (slotId: string, x: number, y: number) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

function BuiltinTemplateArt({
  templateId,
}: {
  templateId: string;
}) {
  const isObsidian = templateId === 'builtin:obsidian';
  const isRoyal = templateId === 'builtin:royal';

  const bg = isObsidian ? '#131311' : isRoyal ? '#0F1B2E' : '#FBF8F1';
  const innerBg = isObsidian ? '#181815' : isRoyal ? '#13223A' : '#FFFEFA';
  const borderGold = isObsidian ? '#D6AE68' : isRoyal ? '#CFA65E' : '#B68A3E';
  const subtleLine = isObsidian
    ? 'rgba(214,174,104,0.32)'
    : isRoyal
      ? 'rgba(207,166,94,0.34)'
      : 'rgba(182,138,62,0.35)';
  const headingColor = isObsidian
    ? '#F5EFE2'
    : isRoyal
      ? '#F7F1E3'
      : '#1B1814';
  const mutedColor = isObsidian
    ? '#B7AE9D'
    : isRoyal
      ? '#B4C2D6'
      : '#6D6559';

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 1000 707"
      preserveAspectRatio="none"
    >
      <Rect x="0" y="0" width="1000" height="707" fill={bg} />
      <Rect
        x="28"
        y="28"
        width="944"
        height="651"
        fill={innerBg}
        stroke={borderGold}
        strokeWidth="3"
      />
      <Rect
        x="42"
        y="42"
        width="916"
        height="623"
        fill="none"
        stroke={subtleLine}
        strokeWidth="1.5"
      />

      {/* Corner ornaments */}
      <Polygon points="28,28 72,28 28,72" fill={borderGold} opacity={0.85} />
      <Polygon points="972,28 928,28 972,72" fill={borderGold} opacity={0.85} />
      <Polygon points="28,679 72,679 28,635" fill={borderGold} opacity={0.85} />
      <Polygon
        points="972,679 928,679 972,635"
        fill={borderGold}
        opacity={0.85}
      />

      {/* Top emblem */}
      <Circle
        cx="500"
        cy="112"
        r="24"
        fill="none"
        stroke={borderGold}
        strokeWidth="2"
      />
      <Polygon
        points="500,94 505,107 518,112 505,117 500,130 495,117 482,112 495,107"
        fill={borderGold}
      />

      {/* Header copy */}
      <SvgText
        x="500"
        y="182"
        textAnchor="middle"
        fill={borderGold}
        fontSize="16"
        letterSpacing="7"
        fontWeight="600"
      >
        CERTIFICATE OF DISTINCTION
      </SvgText>
      <SvgText
        x="500"
        y="246"
        textAnchor="middle"
        fill={headingColor}
        fontSize="40"
        fontWeight="700"
      >
        Honor of Excellence
      </SvgText>
      <SvgText
        x="500"
        y="290"
        textAnchor="middle"
        fill={mutedColor}
        fontSize="18"
      >
        This credential is proudly presented to
      </SvgText>

      {/* Subtle name rule */}
      <Line
        x1="210"
        y1="406"
        x2="790"
        y2="406"
        stroke={subtleLine}
        strokeWidth="1.5"
      />

      {/* Description */}
      <SvgText
        x="500"
        y="452"
        textAnchor="middle"
        fill={mutedColor}
        fontSize="17"
      >
        In recognition of outstanding craftsmanship, leadership, and dedication
      </SvgText>
      <SvgText
        x="500"
        y="479"
        textAnchor="middle"
        fill={mutedColor}
        fontSize="17"
      >
        demonstrated throughout the program.
      </SvgText>

      {/* Bottom signature rules */}
      <Line
        x1="160"
        y1="598"
        x2="380"
        y2="598"
        stroke={subtleLine}
        strokeWidth="1.5"
      />
      <SvgText
        x="270"
        y="622"
        textAnchor="middle"
        fill={mutedColor}
        fontSize="13"
        letterSpacing="2"
      >
        PROGRAM DIRECTOR
      </SvgText>

      <Line
        x1="620"
        y1="598"
        x2="840"
        y2="598"
        stroke={subtleLine}
        strokeWidth="1.5"
      />
      <SvgText
        x="730"
        y="622"
        textAnchor="middle"
        fill={mutedColor}
        fontSize="13"
        letterSpacing="2"
      >
        AUTHORIZING SEAL
      </SvgText>
    </Svg>
  );
}

interface DraggableOverlayProps {
  xPct: number;
  yPct: number;
  canvasWidth: number;
  canvasHeight: number;
  interactive: boolean;
  selected: boolean;
  onSelect?: () => void;
  onMove?: (x: number, y: number) => void;
  onDragStateChange?: (dragging: boolean) => void;
  children: React.ReactNode;
}

function DraggableOverlay({
  xPct,
  yPct,
  canvasWidth,
  canvasHeight,
  interactive,
  selected,
  onSelect,
  onMove,
  onDragStateChange,
  children,
}: DraggableOverlayProps) {
  const [boxSize, setBoxSize] = useState({ width: 0, height: 0 });
  const startPosRef = useRef({ x: xPct, y: yPct });
  const latestPosRef = useRef({ x: xPct, y: yPct });
  const canvasSizeRef = useRef({ w: canvasWidth, h: canvasHeight });

  latestPosRef.current = { x: xPct, y: yPct };
  canvasSizeRef.current = { w: canvasWidth, h: canvasHeight };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => interactive,
        onMoveShouldSetPanResponder: (_, gesture) =>
          interactive && (Math.abs(gesture.dx) > 2 || Math.abs(gesture.dy) > 2),
        onPanResponderGrant: () => {
          startPosRef.current = { ...latestPosRef.current };
          onSelect?.();
          onDragStateChange?.(true);
        },
        onPanResponderMove: (_, gesture) => {
          const { w, h } = canvasSizeRef.current;
          if (!w || !h || !onMove) return;
          const nextX = Math.max(
            4,
            Math.min(96, startPosRef.current.x + (gesture.dx / w) * 100)
          );
          const nextY = Math.max(
            4,
            Math.min(96, startPosRef.current.y + (gesture.dy / h) * 100)
          );
          onMove(Number(nextX.toFixed(2)), Number(nextY.toFixed(2)));
        },
        onPanResponderRelease: () => {
          onDragStateChange?.(false);
        },
        onPanResponderTerminate: () => {
          onDragStateChange?.(false);
        },
      }),
    [interactive, onMove, onSelect, onDragStateChange]
  );

  const left = (xPct / 100) * canvasWidth - boxSize.width / 2;
  const top = (yPct / 100) * canvasHeight - boxSize.height / 2;

  return (
    <View
      {...(interactive ? panResponder.panHandlers : {})}
      onLayout={(e: LayoutChangeEvent) => {
        const { width, height } = e.nativeEvent.layout;
        if (
          Math.abs(width - boxSize.width) > 0.5 ||
          Math.abs(height - boxSize.height) > 0.5
        ) {
          setBoxSize({ width, height });
        }
      }}
      style={[
        styles.overlayItem,
        {
          left: canvasWidth > 0 ? left : 0,
          top: canvasHeight > 0 ? top : 0,
          opacity: canvasWidth > 0 && boxSize.width > 0 ? 1 : 0,
        },
        interactive && selected ? styles.selectedFrame : null,
      ]}
    >
      {children}
    </View>
  );
}

export const CertificateCanvas = forwardRef<
  CertificateCanvasHandle,
  CertificateCanvasProps
>(function CertificateCanvas(
  {
    templateUri,
    aspectRatio,
    recipientName,
    typography,
    signatures,
    interactive = false,
    selectedTarget = null,
    onSelectTarget,
    onMoveName,
    onMoveSignature,
    onDragStateChange,
  },
  ref
) {
  const shotRef = useRef<React.ComponentRef<typeof ViewShot> | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useImperativeHandle(ref, () => ({
    async captureBase64() {
      if (!shotRef.current) {
        throw new Error('Certificate preview is not ready yet.');
      }
      const base64 = await captureRef(shotRef, {
        format: 'png',
        quality: 1,
        result: 'base64',
        width: 1600,
      });
      return base64;
    },
  }));

  // Scale font & signature sizes proportionally against a 1000px reference canvas
  const scale = size.width > 0 ? size.width / 1000 : 0.34;
  const computedFontSize = Math.max(10, typography.fontSize * scale);
  const fontFamily = resolveCertificateFont(
    typography.fontId,
    typography.bold,
    typography.italic
  );

  const isBuiltin = templateUri.startsWith('builtin:');

  return (
    <ViewShot
      ref={shotRef}
      options={{ format: 'png', quality: 1, result: 'base64' }}
      style={[
        styles.canvasOuter,
        { aspectRatio: aspectRatio > 0.3 && aspectRatio < 3 ? aspectRatio : 1.414 },
      ]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (
          Math.abs(width - size.width) > 1 ||
          Math.abs(height - size.height) > 1
        ) {
          setSize({ width, height });
        }
      }}
    >
      <View style={styles.fill} collapsable={false}>
        {isBuiltin ? (
          <BuiltinTemplateArt templateId={templateUri} />
        ) : (
          <Image
            source={{ uri: templateUri }}
            style={styles.fill}
            resizeMode="cover"
          />
        )}

        {/* Recipient Name Layer */}
        <DraggableOverlay
          xPct={typography.x}
          yPct={typography.y}
          canvasWidth={size.width}
          canvasHeight={size.height}
          interactive={interactive}
          selected={selectedTarget === 'name'}
          onSelect={() => onSelectTarget?.('name')}
          onMove={onMoveName}
          onDragStateChange={onDragStateChange}
        >
          <Text
            numberOfLines={2}
            style={{
              fontFamily,
              fontSize: computedFontSize,
              color: typography.color,
              textAlign: 'center',
              paddingHorizontal: 8,
              paddingVertical: 2,
              maxWidth: size.width ? size.width * 0.92 : 300,
            }}
          >
            {recipientName || 'Alex Morgan'}
          </Text>
        </DraggableOverlay>

        {/* Signature Layers (never render text labels beneath signatures) */}
        {signatures.map((slot) => {
          const hasImage = Boolean(slot.imageUri);
          const hasDrawn = Boolean(slot.drawn && slot.drawn.paths.length > 0);
          if (!hasImage && !hasDrawn) return null;

          const sigW = Math.max(24, slot.width * scale);
          const sigH = sigW * 0.42;

          return (
            <DraggableOverlay
              key={slot.id}
              xPct={slot.x}
              yPct={slot.y}
              canvasWidth={size.width}
              canvasHeight={size.height}
              interactive={interactive}
              selected={selectedTarget === slot.id}
              onSelect={() => onSelectTarget?.(slot.id)}
              onMove={(x, y) => onMoveSignature?.(slot.id, x, y)}
              onDragStateChange={onDragStateChange}
            >
              <View style={{ width: sigW, height: sigH, justifyContent: 'center', alignItems: 'center' }}>
                {hasImage && slot.imageUri ? (
                  <Image
                    source={{ uri: slot.imageUri }}
                    style={{ width: sigW, height: sigH }}
                    resizeMode="contain"
                  />
                ) : hasDrawn && slot.drawn ? (
                  <Svg
                    width={sigW}
                    height={sigH}
                    viewBox={`0 0 ${slot.drawn.viewBoxWidth} ${slot.drawn.viewBoxHeight}`}
                    preserveAspectRatio="xMidYMid meet"
                  >
                    {slot.drawn.paths.map((d, idx) => (
                      <Path
                        key={idx}
                        d={d}
                        stroke={slot.drawn!.color}
                        strokeWidth={slot.drawn!.strokeWidth}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                      />
                    ))}
                  </Svg>
                ) : null}
              </View>
            </DraggableOverlay>
          );
        })}
      </View>
    </ViewShot>
  );
});

const styles = StyleSheet.create({
  canvasOuter: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#161614',
    position: 'relative',
  },
  fill: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  overlayItem: {
    position: 'absolute',
    zIndex: 10,
  },
  selectedFrame: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#D6AE68',
    borderRadius: 6,
    backgroundColor: 'rgba(214, 174, 104, 0.10)',
  },
});
