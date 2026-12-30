import { File, Paths } from 'expo-file-system';
import { clearSharedPayloads, getResolvedSharedPayloadsAsync, getSharedPayloads } from 'expo-sharing';

/** What another app has sent that was not opened yet: an Excel, or a picture such as a payment screenshot. */
export function receivedKind(): 'excel' | 'picture' | null {
  const sent = getSharedPayloads();
  if (!sent.length) return null;
  return sent.some((p) => p.shareType === 'image') ? 'picture' : 'excel';
}
export const forgetReceived = () => clearSharedPayloads();

/** Hands over the sent file and forgets it, so it is opened only once. */
async function take<T>(type: 'file' | 'image', problem: string, read: (file: File, name: string) => Promise<T>) {
  try {
    const p = (await getResolvedSharedPayloadsAsync()).find((x) => x.contentUri && x.contentType === type);
    if (!p?.contentUri) throw new Error();
    return await read(new File(p.contentUri), p.originalName ?? '');
  } catch {
    throw new Error(problem);
  } finally {
    clearSharedPayloads();
  }
}

export const takeExcel = () =>
  take('file', 'Send it again from the other app, as an Excel file.', async (file, name) => ({
    name: name || 'Excel',
    bytes: await file.bytes(),
  }));

/** The picture is copied, because the sent one is removed right after this. */
export const takePicture = () =>
  take('image', 'Share the picture again from the other app.', async (file, name) => {
    const ext = /\.(png|webp)$/i.exec(name || file.uri)?.[1].toLowerCase() ?? 'jpg';
    const copy = new File(Paths.cache, `received-${Date.now()}.${ext}`);
    await file.copy(copy);
    return copy.uri;
  });

export function dropPicture(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    /* Android empties this folder by itself */
  }
}
