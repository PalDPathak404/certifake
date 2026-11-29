import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { DriveUser } from '@/types/certificate';
import { DEFAULT_API_BASE_URL } from '@/constants/theme';

WebBrowser.maybeCompleteAuthSession();

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Your Google Drive session expired. Please reconnect.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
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

/**
 * Connects or switches a Google Drive account seamlessly through the
 * CertiCrafter OAuth bridge on the deployed web app with prompt=select_account.
 */
export async function authenticateGoogleDrive(
  action: 'connect' | 'switch' = 'connect',
  apiBaseUrl: string = DEFAULT_API_BASE_URL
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
  const safeName = folderName.trim() || 'CertiCrafter Certificates';
  const query = encodeURIComponent(
    `name='${safeName.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${token}` },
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
      Authorization: `Bearer ${token}`,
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
        Authorization: `Bearer ${token}`,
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
