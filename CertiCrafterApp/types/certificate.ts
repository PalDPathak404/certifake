export type ThemeMode = 'light' | 'dark';

export type FontOptionId = 'playfair' | 'cinzel' | 'great-vibes' | 'jakarta';

export interface DrawnSignatureData {
  paths: string[];
  color: string;
  strokeWidth: number;
  viewBoxWidth: number;
  viewBoxHeight: number;
}

export interface SignatureSlot {
  id: string;
  label: string;
  /** Uploaded image URI (file:// or data:image/...) */
  imageUri?: string | null;
  /** Crisp vector strokes from native SignaturePad */
  drawn?: DrawnSignatureData | null;
  /** Horizontal center position as percentage 0-100 */
  x: number;
  /** Vertical center position as percentage 0-100 */
  y: number;
  /** Base signature width in logical pixels (60-400) */
  width: number;
}

export interface NameTypography {
  fontId: FontOptionId;
  /** Font size on a 1000px reference canvas width (16-96) */
  fontSize: number;
  color: string;
  bold: boolean;
  italic: boolean;
  /** Horizontal center position as percentage 0-100 */
  x: number;
  /** Vertical center position as percentage 0-100 */
  y: number;
}

export interface CertificateProject {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  /** Template URI (file://, data:image/..., or built-in preset key 'builtin:classic' | 'builtin:obsidian' | 'builtin:emerald') */
  templateUri: string;
  templateAspectRatio: number; // width / height, e.g., 1.414
  recipients: string[];
  typography: NameTypography;
  signatures: SignatureSlot[];
}

export interface StudioDraft {
  editingProjectId: string | null;
  batchName: string;
  templateUri: string | null;
  templateBase64?: string | null;
  templateMimeType?: string;
  templateAspectRatio: number;
  mode: 'single' | 'bulk';
  singleName: string;
  bulkNamesText: string;
  typography: NameTypography;
  signatures: SignatureSlot[];
  aiDetected: boolean;
}

export interface DriveUser {
  name: string;
  email: string;
  picture?: string;
}

export interface AppSettings {
  apiBaseUrl: string;
  googleWebClientId: string;
  googleAndroidClientId: string;
  googleIosClientId: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface DetectionResult {
  found: boolean;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  fontStyle: string;
  fontWeight: string;
  alignment: string;
  isFallback?: boolean;
  message?: string;
}
