import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

// Initialize Firebase App & Auth
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Add Google Drive file-level access scope
provider.addScope('https://www.googleapis.com/auth/drive.file');

// Force Google to always show the account selection screen 
// instead of automatically logging into the previously used account
provider.setCustomParameters({
  prompt: 'select_account'
});

// In-memory token storage
let cachedAccessToken: string | null = null;
let isSigningIn = false;

/**
 * Listen to Google Authentication changes
 */
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else {
        // If logged in but token lost (e.g. reload), trigger sign-in pop to refresh, or wait
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

/**
 * Handle popup Google OAuth sign-in flow
 */
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  if (isSigningIn) return null;
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve access token from Google OAuth.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error) {
    console.error('Sign-in failed:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

/**
 * Fallback redirect sign-in for mobile browsers that block popups
 */
export const googleSignInRedirect = async (): Promise<void> => {
  await signInWithRedirect(auth, provider);
};

/**
 * Resolve redirect sign-in result if returning from Google OAuth redirect
 */
export const checkGoogleRedirectResult = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  const result = await getRedirectResult(auth);
  if (!result) return null;
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Failed to retrieve access token from Google OAuth redirect.');
  }
  cachedAccessToken = credential.accessToken;
  return { user: result.user, accessToken: cachedAccessToken };
};

/**
 * Log out
 */
export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};

/**
 * Get the current active token
 */
export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

/**
 * Check if a folder exists in Google Drive or create it.
 * Returns the folder ID.
 */
export const getOrCreateDriveFolder = async (folderName: string, token: string): Promise<string> => {
  // Query to find existing non-trashed folder with the exact name
  const query = encodeURIComponent(`name='${folderName.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${query}&spaces=drive`;
  
  const searchRes = await fetch(searchUrl, {
    headers: { Authorization: `Bearer ${token}` }
  });
  
  if (!searchRes.ok) {
    const errorText = await searchRes.text();
    throw new Error(`Google Drive Search failed: ${errorText}`);
  }
  
  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }
  
  // Create folder if it doesn't exist
  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder'
    })
  });
  
  if (!createRes.ok) {
    const errorText = await createRes.text();
    throw new Error(`Google Drive Folder creation failed: ${errorText}`);
  }
  
  const createData = await createRes.json();
  return createData.id;
};

/**
 * Upload a Base64 Certificate Image (PNG) directly to a Google Drive Folder
 */
export const uploadCertificateToFolder = async (
  filename: string,
  base64DataUrl: string,
  folderId: string,
  token: string
): Promise<string> => {
  // Resolve base64 string to Blob
  const blobRes = await fetch(base64DataUrl);
  const blob = await blobRes.blob();
  
  const boundary = 'certicrafter_drive_boundary';
  const metadata = {
    name: filename,
    mimeType: 'image/png',
    parents: [folderId]
  };
  
  const metadataPart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`;
  
  const fileReader = new FileReader();
  const arrayBuffer = await new Promise<ArrayBuffer>((resolve) => {
    fileReader.onload = () => resolve(fileReader.result as ArrayBuffer);
    fileReader.readAsArrayBuffer(blob);
  });
  
  const bodyParts = [
    new TextEncoder().encode(metadataPart),
    new TextEncoder().encode(`--${boundary}\r\nContent-Type: image/png\r\n\r\n`),
    new Uint8Array(arrayBuffer),
    new TextEncoder().encode(`\r\n--${boundary}--`)
  ];
  
  const multipartBody = new Blob(bodyParts, { type: `multipart/related; boundary=${boundary}` });
  
  const uploadRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`
    },
    body: multipartBody
  });
  
  if (!uploadRes.ok) {
    const errorText = await uploadRes.text();
    throw new Error(`Google Drive Upload failed: ${errorText}`);
  }
  
  const uploadData = await uploadRes.json();
  return uploadData.id;
};
