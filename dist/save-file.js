// Saving a file the child can keep, like the certificate PDF.
// In a browser it downloads. In the Android app it is written to the app's
// storage and Android's share menu opens: save to Files or Drive, send, print.
import { Capacitor, registerPlugin } from '@capacitor/core';

/** Bytes → base64, in chunks so large files never overflow the call stack. */
export function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/**
 * Saves `bytes` as `fileName`. Returns { result }: 'downloaded' (browser),
 * 'shared' (Android share menu opened), or 'needs-new-app' (an app version
 * from before file saving, which cannot write files).
 */
export async function saveFile(bytes, fileName, { mime = 'application/pdf', title = fileName, doc = document } = {}) {
  if (Capacitor.isNativePlatform()) {
    if (!Capacitor.isPluginAvailable('Filesystem') || !Capacitor.isPluginAvailable('Share')) return { result: 'needs-new-app' };
    const Filesystem = registerPlugin('Filesystem'), Share = registerPlugin('Share');
    const { uri } = await Filesystem.writeFile({ path: fileName, data: toBase64(bytes), directory: 'CACHE' });
    try { await Share.share({ title, dialogTitle: title, files: [uri] }); }
    catch (error) { if (!/cancel/i.test(String(error?.message || error))) throw error; }
    return { result: 'shared' };
  }
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const link = doc.createElement('a');
  link.href = url; link.download = fileName; link.hidden = true;
  doc.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return { result: 'downloaded' };
}
