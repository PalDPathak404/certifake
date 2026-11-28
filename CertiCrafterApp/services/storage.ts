import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppSettings,
  CertificateProject,
  DriveUser,
  ThemeMode,
} from '@/types/certificate';
import { DEFAULT_API_BASE_URL } from '@/constants/theme';

const KEYS = {
  PROJECTS: 'certicrafter_projects_v1',
  THEME: 'certicrafter_theme_v1',
  SETTINGS: 'certicrafter_settings_v1',
  DRIVE_SESSION: 'certicrafter_drive_session_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  apiBaseUrl: DEFAULT_API_BASE_URL,
  googleWebClientId: '',
  googleAndroidClientId: '',
  googleIosClientId: '',
};

export async function loadProjects(): Promise<CertificateProject[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.PROJECTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function persistProjects(
  projects: CertificateProject[]
): Promise<void> {
  await AsyncStorage.setItem(KEYS.PROJECTS, JSON.stringify(projects));
}

export async function loadTheme(): Promise<ThemeMode | null> {
  try {
    const value = await AsyncStorage.getItem(KEYS.THEME);
    if (value === 'light' || value === 'dark') return value;
    return null;
  } catch {
    return null;
  }
}

export async function persistTheme(theme: ThemeMode): Promise<void> {
  await AsyncStorage.setItem(KEYS.THEME, theme);
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function persistSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}

export interface StoredDriveSession {
  token: string;
  user: DriveUser;
}

export async function loadDriveSession(): Promise<StoredDriveSession | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.DRIVE_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed?.user?.email) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function persistDriveSession(
  session: StoredDriveSession | null
): Promise<void> {
  if (!session) {
    await AsyncStorage.removeItem(KEYS.DRIVE_SESSION);
  } else {
    await AsyncStorage.setItem(KEYS.DRIVE_SESSION, JSON.stringify(session));
  }
}
