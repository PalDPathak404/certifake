import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import type * as GoogleSigninModule from '@react-native-google-signin/google-signin';
import googleServices from '../google-services.json';
import { firebaseAuth } from '@/services/firebase';
import { DriveUser } from '@/types/certificate';
import { DEFAULT_API_BASE_URL } from '@/constants/theme';

WebBrowser.maybeCompleteAuthSession();

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const isExpoGo = Constants.appOwnership === 'expo';

let googleSigninConfigured = false;

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Your Google Drive session expired. Please reconnect.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

function getWebClientId(): string {
  const envClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  if (envClientId) return envClientId;

  const oauthClients = googleServices?.client?.[0]?.oauth_client ?? [];
  const webClient = oauthClients.find((client) => client.client_type === 3);
  return webClient?.client_id ?? '';
}

function getNativeGoogleSignin(): typeof GoogleSigninModule | null {
  if (isExpoGo || Platform.OS === 'web') {
    return null;
  }
  try {
    // Lazy-require so Expo Go does not crash on native TurboModule lookup.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-google-signin/google-signin') as typeof GoogleSigninModule;
  } catch {
    return null;
  }
}

function ensureGoogleSigninConfigured(
  mod: typeof GoogleSigninModule
): void {
  if (googleSigninConfigured) return;

  const webClientId = getWebClientId();
  if (!webClientId) {
    throw new Error(
      'Missing Google Web Client ID. Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID or check google-services.json.'
    );
  }

  mod.GoogleSignin.configure({
    webClientId,
  });
  googleSigninConfigured = true;
}

function checkAuthFailure(status: number, bodyText: string): void {
  if (
    status === 401 ||
    bodyText.includes('UNAUTHENTICATED') ||
    bodyText.includes('Invalid Credentials')
  ) {
    throw new DriveAuthExpiredError();
  }
}

function parseCallbackParams(url: string): Record<string, string> {
  const result: Record<string, string> = {};
  const hashIndex = url.indexOf('#');
  const queryIndex = url.indexOf('?');

  const rawFragment = hashIndex >= 0 ? url.slice(hashIndex + 1) : '';
  const rawQuery =
    queryIndex >= 0
      ? url.slice(queryIndex + 1, hashIndex >= 0 ? hashIndex : undefined)
      : '';

  for (const segment of [rawQuery, rawFragment]) {
    if (!segment) continue;
    for (const pair of segment.split('&')) {
      const [k, v] = pair.split('=');
      if (k && v !== undefined) {
        result[decodeURIComponent(k)] = decodeURIComponent(
          v.replace(/\+/g, ' ')
        );
      }
    }
  }
  return result;
}

async function authenticateViaWebBridge(
  action: 'connect' | 'switch',
  apiBaseUrl: string
): Promise<{ token: string; user: DriveUser } | null> {
  const returnUrl = Linking.createURL('auth');
  const baseUrl = (apiBaseUrl || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
  const authUrl = `${baseUrl}/?mobile_auth=1&action=${action}&redirect_uri=${encodeURIComponent(
    returnUrl
  )}`;

  const result = await WebBrowser.openAuthSessionAsync(authUrl, returnUrl);

  if (result.type !== 'success' || !result.url) {
    return null;
  }

  const params = parseCallbackParams(result.url);
  const token = params.access_token;

  if (!token) {
    throw new Error('Google sign-in did not return an access token.');
  }

  let user: DriveUser;
  if (params.email) {
    user = {
      name: params.name || params.email,
      email: params.email,
      picture: params.picture || undefined,
    };
  } else {
    user = await fetchGoogleUserProfile(token);
  }

  return { token, user };
}

/**
 * Connects or switches a Google account:
 * - Native EAS/dev builds: Google Sign-In -> Firebase Auth -> Drive `drive.file` scope -> access token.
 * - Expo Go fallback: uses the deployed website OAuth bridge.
 */
export async function authenticateGoogleDrive(
  action: 'connect' | 'switch' = 'connect',
  apiBaseUrl: string = DEFAULT_API_BASE_URL
): Promise<{ token: string; user: DriveUser } | null> {
  const nativeMod = getNativeGoogleSignin();
  if (!nativeMod) {
    return authenticateViaWebBridge(action, apiBaseUrl);
  }

  const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } =
    nativeMod;
  ensureGoogleSigninConfigured(nativeMod);

  try {
    if (Platform.OS === 'android') {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    }

    if (action === 'switch') {
      await GoogleSignin.signOut().catch(() => {});
    }

    const signInResponse = await GoogleSignin.signIn();
    if (!isSuccessResponse(signInResponse)) {
      return null;
    }

    const { idToken, user: googleUser } = signInResponse.data;
    if (!idToken) {
      throw new Error('Google sign-in did not return an ID token for Firebase.');
    }

    // 1. Authenticate user into the existing Firebase project (`certicrafter`).
    const credential = GoogleAuthProvider.credential(idToken);
    await signInWithCredential(firebaseAuth, credential);

    // 2. Request Google Drive `drive.file` authorization independently.
    const scopeResponse = await GoogleSignin.addScopes({
      scopes: [DRIVE_SCOPE],
    });
    if (scopeResponse && !isSuccessResponse(scopeResponse)) {
      throw new Error(
        'Google Drive permission was declined. Please allow Drive access to upload certificates.'
      );
    }

    // 3. Retrieve OAuth access token for Google Drive REST API requests.
    const { accessToken } = await GoogleSignin.getTokens();
    if (!accessToken) {
      throw new Error('Could not obtain a Google Drive access token.');
    }

    const user: DriveUser = googleUser.email
      ? {
          name: googleUser.name || googleUser.email,
          email: googleUser.email,
          picture: googleUser.photo ?? undefined,
        }
      : await fetchGoogleUserProfile(accessToken);

    return { token: accessToken, user };
  } catch (error: unknown) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        return null;
      }
      if (error.code === statusCodes.IN_PROGRESS) {
        throw new Error('Google sign-in is already in progress.');
      }
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error(
          'Google Play Services is unavailable or needs to be updated.'
        );
      }
    }
    throw error;
  }
}

/**
 * Refreshes the Google OAuth access token silently on native builds before
 * Drive API requests so 1-hour tokens do not force re-login.
 */
export async function getFreshDriveAccessToken(
  fallbackToken?: string | null
): Promise<string> {
  const nativeMod = getNativeGoogleSignin();
  if (!nativeMod) {
    if (!fallbackToken) {
      throw new DriveAuthExpiredError();
    }
    return fallbackToken;
  }

  const { GoogleSignin } = nativeMod;
  ensureGoogleSigninConfigured(nativeMod);

  try {
    const tokens = await GoogleSignin.getTokens();
    if (tokens.accessToken) {
      return tokens.accessToken;
    }
  } catch {
    try {
      await GoogleSignin.signInSilently();
      const refreshed = await GoogleSignin.getTokens();
      if (refreshed.accessToken) {
        return refreshed.accessToken;
      }
    } catch {
      // Fall through to fallbackToken or DriveAuthExpiredError
    }
  }

  if (fallbackToken) {
    return fallbackToken;
  }
  throw new DriveAuthExpiredError();
}

/**
 * Signs out of both native Google Sign-In and Firebase Auth.
 */
export async function disconnectGoogleDrive(): Promise<void> {
  const nativeMod = getNativeGoogleSignin();
  if (nativeMod) {
    try {
      ensureGoogleSigninConfigured(nativeMod);
      await nativeMod.GoogleSignin.signOut();
    } catch {
      // Ignore if already signed out
    }
  }
  await firebaseAuth.signOut().catch(() => {});
}

export async function fetchGoogleUserProfile(
  token: string
): Promise<DriveUser> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const text = await res.text();
    checkAuthFailure(res.status, text);
    throw new Error('Could not load Google account profile.');
  }

  const data = await res.json();
  return {
    name: data.name || data.email || 'Google Account',
    email: data.email || '',
    picture: data.picture,
  };
}

export async function getOrCreateDriveFolder(
  folderName: string,
  token: string
): Promise<string> {
  const activeToken = await getFreshDriveAccessToken(token);
  const safeName = folderName.trim() || 'CertiCrafter Certificates';
  const query = encodeURIComponent(
    `name='${safeName.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${activeToken}` },
    }
  );

  if (!searchRes.ok) {
    const errorText = await searchRes.text();
    checkAuthFailure(searchRes.status, errorText);
    throw new Error(`Drive search failed (${searchRes.status}).`);
  }

  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id as string;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${activeToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: safeName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  if (!createRes.ok) {
    const errorText = await createRes.text();
    checkAuthFailure(createRes.status, errorText);
    throw new Error(`Could not create folder (${createRes.status}).`);
  }

  const created = await createRes.json();
  return created.id as string;
}

/**
 * Uploads a raw base64 PNG directly to Google Drive using multipart/related
 * with Content-Transfer-Encoding: base64 (reliable across iOS, Android, and Web).
 */
export async function uploadBase64PngToDrive(params: {
  filename: string;
  base64Png: string;
  folderId: string;
  token: string;
}): Promise<string> {
  const { filename, folderId, token } = params;
  const activeToken = await getFreshDriveAccessToken(token);
  const cleanBase64 = params.base64Png.includes(',')
    ? params.base64Png.split(',')[1]
    : params.base64Png;

  const boundary = 'certicrafter_mobile_boundary_93847';
  const metadata = JSON.stringify({
    name: filename,
    mimeType: 'image/png',
    parents: [folderId],
  });

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: image/png\r\n` +
    `Content-Transfer-Encoding: base64\r\n\r\n` +
    `${cleanBase64}\r\n` +
    `--${boundary}--`;

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${activeToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (!uploadRes.ok) {
    const errorText = await uploadRes.text();
    checkAuthFailure(uploadRes.status, errorText);
    throw new Error(`Upload failed for ${filename} (${uploadRes.status}).`);
  }

  const uploaded = await uploadRes.json();
  return uploaded.id as string;
}
