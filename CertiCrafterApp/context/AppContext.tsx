import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import {
  AppSettings,
  CertificateProject,
  DriveUser,
  NameTypography,
  SignatureSlot,
  StudioDraft,
  ThemeMode,
  ToastMessage,
} from '@/types/certificate';
import {
  ColorPalette,
  PALETTES,
  SAMPLE_RECIPIENTS,
} from '@/constants/theme';
import {
  DEFAULT_SETTINGS,
  loadDriveSession,
  loadProjects,
  loadSettings,
  loadTheme,
  persistDriveSession,
  persistProjects,
  persistSettings,
  persistTheme,
} from '@/services/storage';
import { disconnectGoogleDrive } from '@/services/driveService';

const DEFAULT_TYPOGRAPHY: NameTypography = {
  fontId: 'playfair',
  fontSize: 52,
  color: '#1C1915',
  bold: true,
  italic: false,
  x: 50,
  y: 51,
};

export function createEmptyDraft(): StudioDraft {
  return {
    editingProjectId: null,
    batchName: '',
    templateUri: null,
    templateBase64: null,
    templateMimeType: 'image/png',
    templateAspectRatio: 1.414,
    mode: 'single',
    singleName: SAMPLE_RECIPIENTS[0],
    bulkNamesText: SAMPLE_RECIPIENTS.join('\n'),
    typography: { ...DEFAULT_TYPOGRAPHY },
    signatures: [],
    aiDetected: false,
  };
}

interface AppContextValue {
  hydrated: boolean;
  theme: ThemeMode;
  palette: ColorPalette;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  projects: CertificateProject[];
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
  draft: StudioDraft;
  updateDraft: (updater: (prev: StudioDraft) => StudioDraft) => void;
  resetDraft: () => void;
  loadProjectIntoDraft: (project: CertificateProject) => void;
  saveDraftAsProject: () => Promise<CertificateProject | null>;
  deleteProject: (id: string) => Promise<void>;
  updateSignatureSlot: (
    slotId: string,
    updater: (slot: SignatureSlot) => SignatureSlot
  ) => void;
  settings: AppSettings;
  updateSettings: (next: Partial<AppSettings>) => Promise<void>;
  driveToken: string | null;
  driveUser: DriveUser | null;
  setDriveSession: (token: string, user: DriveUser) => Promise<void>;
  clearDriveSession: () => Promise<void>;
  toast: ToastMessage | null;
  showToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(
    systemScheme === 'dark' ? 'dark' : 'light'
  );
  const [projects, setProjects] = useState<CertificateProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [draft, setDraft] = useState<StudioDraft>(() => createEmptyDraft());
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveUser, setDriveUser] = useState<DriveUser | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [storedProjects, storedTheme, storedSettings, storedDrive] =
        await Promise.all([
          loadProjects(),
          loadTheme(),
          loadSettings(),
          loadDriveSession(),
        ]);

      if (!mounted) return;
      setProjects(storedProjects);
      if (storedTheme) {
        setTheme(storedTheme);
      }
      setSettings(storedSettings);
      if (storedDrive) {
        setDriveToken(storedDrive.token);
        setDriveUser(storedDrive.user);
      }
      setHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const showToast = useCallback(
    (text: string, type: ToastMessage['type'] = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToast({ id, text, type });
    },
    []
  );

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setTheme(mode);
    persistTheme(mode).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      persistTheme(next).catch(() => {});
      return next;
    });
  }, []);

  const updateDraft = useCallback(
    (updater: (prev: StudioDraft) => StudioDraft) => {
      setDraft((prev) => updater(prev));
    },
    []
  );

  const resetDraft = useCallback(() => {
    setDraft(createEmptyDraft());
  }, []);

  const updateSignatureSlot = useCallback(
    (slotId: string, updater: (slot: SignatureSlot) => SignatureSlot) => {
      setDraft((prev) => ({
        ...prev,
        signatures: prev.signatures.map((slot) =>
          slot.id === slotId ? updater(slot) : slot
        ),
      }));
    },
    []
  );

  const loadProjectIntoDraft = useCallback((project: CertificateProject) => {
    const isBulk = project.recipients.length > 1;
    setDraft({
      editingProjectId: project.id,
      batchName: project.name,
      templateUri: project.templateUri,
      templateBase64: null,
      templateMimeType: 'image/png',
      templateAspectRatio: project.templateAspectRatio || 1.414,
      mode: isBulk ? 'bulk' : 'single',
      singleName: project.recipients[0] || SAMPLE_RECIPIENTS[0],
      bulkNamesText: project.recipients.join('\n'),
      typography: { ...project.typography },
      signatures: project.signatures.map((s) => ({ ...s })),
      aiDetected: true,
    });
  }, []);

  const saveDraftAsProject = useCallback(async (): Promise<
    CertificateProject | null
  > => {
    if (!draft.templateUri) {
      showToast('Select or capture a certificate template first.', 'error');
      return null;
    }

    const recipients =
      draft.mode === 'single'
        ? [draft.singleName.trim()].filter(Boolean)
        : draft.bulkNamesText
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);

    if (recipients.length === 0) {
      showToast('Enter at least one recipient name.', 'error');
      return null;
    }

    const now = Date.now();
    const projectName =
      draft.batchName.trim() ||
      (recipients.length === 1
        ? `${recipients[0]} Certificate`
        : `Batch (${recipients.length} Recipients)`);

    const projectId =
      draft.editingProjectId ||
      `proj_${now}_${Math.random().toString(36).slice(2, 7)}`;

    const existing = projects.find((p) => p.id === projectId);

    const project: CertificateProject = {
      id: projectId,
      name: projectName,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
      templateUri: draft.templateUri,
      templateAspectRatio: draft.templateAspectRatio || 1.414,
      recipients,
      typography: { ...draft.typography },
      signatures: draft.signatures.map((s) => ({ ...s })),
    };

    const nextProjects = existing
      ? [project, ...projects.filter((p) => p.id !== projectId)]
      : [project, ...projects];

    setProjects(nextProjects);
    setActiveProjectId(project.id);
    await persistProjects(nextProjects);
    setDraft((prev) => ({
      ...prev,
      editingProjectId: project.id,
      batchName: projectName,
    }));
    showToast(
      existing ? 'Batch updated in Workspace.' : 'Batch saved to Workspace.',
      'success'
    );
    return project;
  }, [draft, projects, showToast]);

  const deleteProject = useCallback(
    async (id: string) => {
      const nextProjects = projects.filter((p) => p.id !== id);
      setProjects(nextProjects);
      setActiveProjectId((prev) => (prev === id ? null : prev));
      if (draft.editingProjectId === id) {
        setDraft((prev) => ({ ...prev, editingProjectId: null }));
      }
      await persistProjects(nextProjects);
      showToast('Batch deleted.', 'info');
    },
    [projects, draft.editingProjectId, showToast]
  );

  const updateSettings = useCallback(
    async (next: Partial<AppSettings>) => {
      const merged = { ...settings, ...next };
      setSettings(merged);
      await persistSettings(merged);
    },
    [settings]
  );

  const setDriveSession = useCallback(
    async (token: string, user: DriveUser) => {
      setDriveToken(token);
      setDriveUser(user);
      await persistDriveSession({ token, user });
    },
    []
  );

  const clearDriveSession = useCallback(async () => {
    await disconnectGoogleDrive().catch(() => {});
    setDriveToken(null);
    setDriveUser(null);
    await persistDriveSession(null);
  }, []);

  const palette = useMemo(() => PALETTES[theme], [theme]);

  const value = useMemo<AppContextValue>(
    () => ({
      hydrated,
      theme,
      palette,
      toggleTheme,
      setThemeMode,
      projects,
      activeProjectId,
      setActiveProjectId,
      draft,
      updateDraft,
      resetDraft,
      loadProjectIntoDraft,
      saveDraftAsProject,
      deleteProject,
      updateSignatureSlot,
      settings,
      updateSettings,
      driveToken,
      driveUser,
      setDriveSession,
      clearDriveSession,
      toast,
      showToast,
      dismissToast,
    }),
    [
      hydrated,
      theme,
      palette,
      toggleTheme,
      setThemeMode,
      projects,
      activeProjectId,
      draft,
      updateDraft,
      resetDraft,
      loadProjectIntoDraft,
      saveDraftAsProject,
      deleteProject,
      updateSignatureSlot,
      settings,
      updateSettings,
      driveToken,
      driveUser,
      setDriveSession,
      clearDriveSession,
      toast,
      showToast,
      dismissToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
