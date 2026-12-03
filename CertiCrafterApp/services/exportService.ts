import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as MediaLibrary from 'expo-media-library';
import * as Print from 'expo-print';
import JSZip from 'jszip';

export function sanitizeFilename(name: string): string {
  return (
    name
      .trim()
      .replace(/[^a-zA-Z0-9_\- ]/g, '')
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'certificate'
  );
}

export async function writeBase64PngToCache(
  base64Png: string,
  filename: string
): Promise<string> {
  const clean = base64Png.includes(',') ? base64Png.split(',')[1] : base64Png;
  const safeName = `${sanitizeFilename(filename)}.png`;
  const targetFile = new File(Paths.cache, safeName);
  if (targetFile.exists) {
    targetFile.delete();
  }
  await targetFile.write(clean, { encoding: 'base64' });
  return targetFile.uri;
}

export async function sharePngBase64(
  base64Png: string,
  recipientName: string
): Promise<void> {
  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = base64Png.startsWith('data:')
      ? base64Png
      : `data:image/png;base64,${base64Png}`;
    link.download = `${sanitizeFilename(recipientName)}_certificate.png`;
    link.click();
    return;
  }

  const fileUri = await writeBase64PngToCache(
    base64Png,
    `${recipientName}_certificate`
  );
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Native sharing is unavailable on this device.');
  }
  await Sharing.shareAsync(fileUri, {
    mimeType: 'image/png',
    dialogTitle: `Share ${recipientName}'s Certificate`,
    UTI: 'public.png',
  });
}

export async function savePngToGallery(
  base64Png: string,
  recipientName: string
): Promise<void> {
  if (Platform.OS === 'web') {
    await sharePngBase64(base64Png, recipientName);
    return;
  }

  const permission = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
  if (!permission.granted) {
    throw new Error('Photo library permission is required to save images.');
  }

  const fileUri = await writeBase64PngToCache(
    base64Png,
    `${recipientName}_certificate_${Date.now()}`
  );
  await MediaLibrary.Asset.create(fileUri);
}

export async function exportCertificatePdf(
  base64Png: string,
  recipientName: string,
  aspectRatio: number
): Promise<void> {
  const dataUri = base64Png.startsWith('data:')
    ? base64Png
    : `data:image/png;base64,${base64Png}`;

  const isLandscape = aspectRatio >= 1;
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          @page {
            size: ${isLandscape ? 'landscape' : 'portrait'};
            margin: 0;
          }
          html, body {
            margin: 0;
            padding: 0;
            width: 100%;
            height: 100%;
            background: #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          img {
            max-width: 100%;
            max-height: 100%;
            object-fit: contain;
            display: block;
          }
        </style>
      </head>
      <body>
        <img src="${dataUri}" />
      </body>
    </html>
  `;

  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }

  const { uri } = await Print.printToFileAsync({
    html,
    width: isLandscape ? 842 : 595,
    height: isLandscape ? 595 : 842,
  });

  const targetFile = new File(
    Paths.cache,
    `${sanitizeFilename(recipientName)}_certificate.pdf`
  );

  let shareUri = uri;
  try {
    if (targetFile.exists) {
      targetFile.delete();
    }
    const sourceFile = new File(uri);
    await sourceFile.copy(targetFile);
    if (targetFile.exists) {
      shareUri = targetFile.uri;
    }
  } catch {
    shareUri = uri;
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(shareUri, {
      mimeType: 'application/pdf',
      dialogTitle: `Export ${recipientName}'s Certificate PDF`,
      UTI: 'com.adobe.pdf',
    });
  }
}

export async function createAndShareBatchZip(
  entries: Array<{ filename: string; base64Png: string }>,
  batchName: string
): Promise<void> {
  const zip = new JSZip();

  for (const entry of entries) {
    const clean = entry.base64Png.includes(',')
      ? entry.base64Png.split(',')[1]
      : entry.base64Png;
    zip.file(entry.filename, clean, { base64: true });
  }

  const zipBase64 = await zip.generateAsync({ type: 'base64' });
  const zipFileName = `${sanitizeFilename(batchName)}_certificates.zip`;

  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = `data:application/zip;base64,${zipBase64}`;
    link.download = zipFileName;
    link.click();
    return;
  }

  const zipFile = new File(Paths.cache, zipFileName);
  if (zipFile.exists) {
    zipFile.delete();
  }
  await zipFile.write(zipBase64, { encoding: 'base64' });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(zipFile.uri, {
      mimeType: 'application/zip',
      dialogTitle: `Share ${batchName} ZIP Archive`,
      UTI: 'public.zip-archive',
    });
  }
}
