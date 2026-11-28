import * as FileSystem from 'expo-file-system';
import { DetectionResult, FontOptionId } from '@/types/certificate';
import { BUILTIN_TEMPLATES } from '@/constants/theme';

export function mapFontStyleToOption(fontStyle?: string): FontOptionId {
  const lower = (fontStyle || '').toLowerCase();
  if (lower.includes('script') || lower.includes('cursive')) {
    return 'great-vibes';
  }
  if (lower.includes('sans')) {
    return 'jakarta';
  }
  if (lower.includes('royal') || lower.includes('display')) {
    return 'cinzel';
  }
  return 'playfair';
}

export async function detectNamePlaceholder(params: {
  templateUri: string;
  base64?: string | null;
  mimeType?: string;
  apiBaseUrl: string;
}): Promise<DetectionResult> {
  const { templateUri, mimeType = 'image/png', apiBaseUrl } = params;

  // Built-in vector templates already have deterministic coordinates
  const builtin = BUILTIN_TEMPLATES.find((t) => t.id === templateUri);
  if (builtin) {
    return {
      found: true,
      x: 50,
      y: builtin.defaultY,
      fontSize: 5.4,
      color: builtin.defaultTextColor,
      fontStyle: 'serif',
      fontWeight: 'bold',
      alignment: 'center',
      message: `Calibrated for ${builtin.name} layout.`,
    };
  }

  let imageBase64 = params.base64 ?? null;

  // Strip data URI header if present
  if (imageBase64 && imageBase64.includes(',')) {
    imageBase64 = imageBase64.split(',')[1];
  }

  // Read from file URI if base64 wasn't directly provided
  if (!imageBase64 && templateUri.startsWith('file://')) {
    try {
      imageBase64 = await FileSystem.readAsStringAsync(templateUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
    } catch {
      imageBase64 = null;
    }
  } else if (!imageBase64 && templateUri.startsWith('data:')) {
    imageBase64 = templateUri.split(',')[1] ?? null;
  }

  if (!imageBase64) {
    return {
      found: false,
      x: 50,
      y: 50,
      fontSize: 5.0,
      color: '#141413',
      fontStyle: 'serif',
      fontWeight: 'bold',
      alignment: 'center',
      isFallback: true,
      message: 'Could not read template pixels. Centered defaults applied.',
    };
  }

  const endpoint = `${apiBaseUrl.replace(/\/+$/, '')}/api/detect-placeholder`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image: imageBase64,
        mimeType,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    return {
      found: Boolean(data.found),
      x: typeof data.x === 'number' ? Math.max(5, Math.min(95, data.x)) : 50,
      y: typeof data.y === 'number' ? Math.max(5, Math.min(95, data.y)) : 50,
      fontSize:
        typeof data.fontSize === 'number'
          ? Math.max(2, Math.min(12, data.fontSize))
          : 5.0,
      color:
        typeof data.color === 'string' && data.color.startsWith('#')
          ? data.color
          : '#141413',
      fontStyle: data.fontStyle || 'serif',
      fontWeight: data.fontWeight || 'bold',
      alignment: data.alignment || 'center',
      isFallback: Boolean(data.isMoked || data.error),
      message: data.message,
    };
  } catch {
    return {
      found: false,
      x: 50,
      y: 50,
      fontSize: 5.0,
      color: '#141413',
      fontStyle: 'serif',
      fontWeight: 'bold',
      alignment: 'center',
      isFallback: true,
      message: 'AI server unreachable. Centered fallback applied — drag to adjust.',
    };
  }
}
