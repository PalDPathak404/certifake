import { FontOptionId, ThemeMode } from '@/types/certificate';

export interface ColorPalette {
  bg: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  primaryBg: string;
  primaryText: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  tabBarBg: string;
  overlay: string;
}

export const PALETTES: Record<ThemeMode, ColorPalette> = {
  light: {
    bg: '#FBF9F6',
    surface: '#FFFFFF',
    surfaceElevated: '#F4EFE8',
    surfaceMuted: '#EFEAE2',
    border: '#E6E0D6',
    borderStrong: '#D3CABE',
    text: '#161513',
    textSecondary: '#4E4A44',
    textMuted: '#837C72',
    accent: '#A97B35',
    accentSoft: 'rgba(169, 123, 53, 0.12)',
    accentText: '#8C6222',
    primaryBg: '#161513',
    primaryText: '#FBF9F6',
    danger: '#C63838',
    dangerSoft: 'rgba(198, 56, 56, 0.10)',
    success: '#247A4F',
    successSoft: 'rgba(36, 122, 79, 0.11)',
    tabBarBg: '#FFFFFF',
    overlay: 'rgba(18, 17, 15, 0.58)',
  },
  dark: {
    bg: '#0E0E0D',
    surface: '#161614',
    surfaceElevated: '#1F1E1B',
    surfaceMuted: '#262522',
    border: '#2B2925',
    borderStrong: '#3D3A34',
    text: '#F7F4EE',
    textSecondary: '#C2BCB1',
    textMuted: '#8A847A',
    accent: '#D6AE68',
    accentSoft: 'rgba(214, 174, 104, 0.14)',
    accentText: '#E2C083',
    primaryBg: '#F7F4EE',
    primaryText: '#111110',
    danger: '#E35B5B',
    dangerSoft: 'rgba(227, 91, 91, 0.14)',
    success: '#40B578',
    successSoft: 'rgba(64, 181, 120, 0.14)',
    tabBarBg: '#141412',
    overlay: 'rgba(0, 0, 0, 0.74)',
  },
};

export interface FontOption {
  id: FontOptionId;
  label: string;
  category: string;
  regular: string;
  bold: string;
  italic: string;
  boldItalic: string;
}

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'playfair',
    label: 'Playfair',
    category: 'Editorial Serif',
    regular: 'PlayfairDisplay_400Regular',
    bold: 'PlayfairDisplay_700Bold',
    italic: 'PlayfairDisplay_400Regular_Italic',
    boldItalic: 'PlayfairDisplay_700Bold_Italic',
  },
  {
    id: 'cinzel',
    label: 'Cinzel',
    category: 'Ceremonial',
    regular: 'Cinzel_400Regular',
    bold: 'Cinzel_700Bold',
    italic: 'Cinzel_400Regular',
    boldItalic: 'Cinzel_700Bold',
  },
  {
    id: 'great-vibes',
    label: 'Great Vibes',
    category: 'Calligraphy',
    regular: 'GreatVibes_400Regular',
    bold: 'GreatVibes_400Regular',
    italic: 'GreatVibes_400Regular',
    boldItalic: 'GreatVibes_400Regular',
  },
  {
    id: 'jakarta',
    label: 'Jakarta',
    category: 'Modern Sans',
    regular: 'PlusJakartaSans_400Regular',
    bold: 'PlusJakartaSans_700Bold',
    italic: 'PlusJakartaSans_400Regular',
    boldItalic: 'PlusJakartaSans_700Bold',
  },
];

export const UI_FONTS = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  serif: 'PlayfairDisplay_600SemiBold',
  serifBold: 'PlayfairDisplay_700Bold',
  serifItalic: 'PlayfairDisplay_400Regular_Italic',
};

export function resolveCertificateFont(
  fontId: FontOptionId,
  bold: boolean,
  italic: boolean
): string {
  const option = FONT_OPTIONS.find((f) => f.id === fontId) ?? FONT_OPTIONS[0];
  if (bold && italic) return option.boldItalic;
  if (bold) return option.bold;
  if (italic) return option.italic;
  return option.regular;
}

export const TEXT_COLOR_PRESETS = [
  { label: 'Obsidian', hex: '#141413' },
  { label: 'Midnight', hex: '#0F172A' },
  { label: 'Burnished Gold', hex: '#9A6B26' },
  { label: 'Champagne', hex: '#E6C685' },
  { label: 'Forest', hex: '#164232' },
  { label: 'Burgundy', hex: '#6E1E2B' },
  { label: 'Ivory', hex: '#FBF9F6' },
];

export const SIGNATURE_INK_COLORS = [
  { label: 'Charcoal', hex: '#1A1A1A' },
  { label: 'Navy', hex: '#0F172A' },
  { label: 'Gold', hex: '#B8862E' },
  { label: 'Ivory', hex: '#FBF9F6' },
];

export const BUILTIN_TEMPLATES = [
  {
    id: 'builtin:classic',
    name: 'Ivory Heritage',
    subtitle: 'Warm parchment with double gold border',
    aspectRatio: 1.414,
    defaultTextColor: '#1C1915',
    defaultY: 51,
  },
  {
    id: 'builtin:obsidian',
    name: 'Obsidian Gala',
    subtitle: 'Matte charcoal with champagne frame',
    aspectRatio: 1.414,
    defaultTextColor: '#EBD197',
    defaultY: 51,
  },
  {
    id: 'builtin:royal',
    name: 'Royal Navy',
    subtitle: 'Deep navy crest for formal honors',
    aspectRatio: 1.414,
    defaultTextColor: '#F5E4B8',
    defaultY: 51,
  },
] as const;

export const SAMPLE_RECIPIENTS = [
  'Alex Morgan',
  'Priya Sharma',
  'Liam Vance',
  'Sofia Reyes',
];

export const DEFAULT_API_BASE_URL = 'https://certifake.vercel.app';
