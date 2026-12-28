import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { newId } from './store';
const dir = () => { const d = new Directory(Paths.document, 'photos'); if (!d.exists) d.create({ intermediates: true }); return d; };
/** Full address of a saved photo. Only the file name is stored, because the app folder can move after an update. */
export const photoUri = (name: string) => new File(dir(), name).uri;
/** Used by the Drive backup. A photo is written under another name first, so a half-saved one is never shown. */
export const photoFiles = {
  has: (name: string) => new File(dir(), name).exists,
  read: async (name: string) => new Uint8Array(await new File(dir(), name).bytes()),
  write: async (name: string, bytes: Uint8Array) => {
    if (!/^[\w-]+\.(jpg|png|webp)$/.test(name)) throw new Error('Unexpected photo name'); // names come from a file in Drive
    const part = new File(dir(), `${name}.part`); await part.write(bytes); await part.move(new File(dir(), name));
  },
};
export type PhotoResult = { name: string } | { problem: 'cancelled' | 'denied' };
/** Takes or picks one photo and copies it into the app, so it stays if the gallery copy is deleted. */
export async function getPhoto(from: 'camera' | 'gallery'): Promise<PhotoResult> {
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return { problem: 'denied' };
  const o: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
  const r = from === 'camera' ? await ImagePicker.launchCameraAsync(o) : await ImagePicker.launchImageLibraryAsync(o);
  if (r.canceled || !r.assets?.[0]) return { problem: 'cancelled' };
  const ext = /\.(png|webp)$/i.exec(r.assets[0].uri)?.[1].toLowerCase() ?? 'jpg'; const name = `${newId()}.${ext}`;
  await new File(r.assets[0].uri).copy(new File(dir(), name)); return { name };
}
export function deletePhoto(name: string) { const f = new File(dir(), name); if (f.exists) f.delete(); }
