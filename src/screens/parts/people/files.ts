import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { lastExcel } from '../../../backup/manager';

export const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** Removes characters that file names cannot have. Tamil letters stay. */
export const fileName = (t: string, ext: string) =>
  `${
    t
      .replace(/[\\/:*?"<>|#%\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80) || 'My house'
  }.${ext}`;
export async function writeTemp(name: string, bytes: Uint8Array): Promise<string> {
  const f = new File(Paths.cache, name);
  await f.write(bytes);
  return f.uri;
}
/** Copies a made file to a name people can read, because that name is what WhatsApp and Drive show. */
export async function copyTemp(uri: string, name: string): Promise<string> {
  const to = new File(Paths.cache, name);
  if (to.exists) to.delete();
  await new File(uri).copy(to);
  return to.uri;
}
export async function share(uri: string, mimeType: string, dialogTitle: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('This phone cannot share files.');
  await Sharing.shareAsync(uri, { mimeType, dialogTitle });
}

export interface LastSave {
  at: string;
  entries: number;
}
export function readLastSave(): LastSave | null {
  try {
    const f = lastExcel();
    return f.exists ? (JSON.parse(f.textSync()) as LastSave) : null;
  } catch {
    return null;
  }
}
export async function writeLastSave(x: LastSave) {
  await lastExcel().write(JSON.stringify(x));
}
/** Lets the screen draw its busy state before heavy work blocks it. */
export const letScreenDraw = () => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done, 60)));
