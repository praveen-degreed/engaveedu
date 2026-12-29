import { File } from 'expo-file-system';
import { clearSharedPayloads, getResolvedSharedPayloadsAsync, getSharedPayloads } from 'expo-sharing';
/** True when another app, such as Google Sheets, has sent a file that was not opened yet. */
export const hasReceived = () => getSharedPayloads().length > 0;
/** Reads the sent file and forgets it, so it is opened only once. */
export async function takeReceived(): Promise<{ name: string; bytes: Uint8Array }> {
  try {
    const file = (await getResolvedSharedPayloadsAsync()).find((p) => p.contentUri && p.contentType === 'file');
    if (!file?.contentUri) throw new Error();
    return { name: file.originalName || 'Excel', bytes: await new File(file.contentUri).bytes() };
  } catch {
    throw new Error('Send it again from the other app, as an Excel file.');
  } finally {
    clearSharedPayloads();
  }
}
