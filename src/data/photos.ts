import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { drawPdf } from '../../modules/read-text';
import { photosOf } from './allPhotos';
import { getData, newId, photoFolder } from './store';
/** Each house has its own folder, so deleting one house cannot touch the photos of another. */
const dir = (folder = photoFolder()) => {
  const d = new Directory(Paths.document, folder);
  if (!d.exists) d.create({ intermediates: true });
  return d;
};
/** Full address of a saved photo. Only the file name is stored, because the app folder can move after an update. */
export const photoUri = (name: string) => new File(dir(), name).uri;
/** Used by the Drive backup. A photo is written under another name first, so a half-saved one is never shown. */
export const photoFiles = (folder: string) => ({
  has: (name: string) => new File(dir(folder), name).exists,
  read: async (name: string) => new Uint8Array(await new File(dir(folder), name).bytes()),
  write: async (name: string, bytes: Uint8Array) => {
    if (!/^[\w-]+\.(jpg|png|webp)$/.test(name)) throw new Error('Unexpected photo name'); // names come from a file in Drive
    const part = new File(dir(folder), `${name}.part`);
    await part.write(bytes);
    await part.move(new File(dir(folder), name));
  },
});
export type PhotoResult = { name: string } | { problem: 'cancelled' | 'denied' };
/** Takes or picks one photo and copies it into the app, so it stays if the gallery copy is deleted. */
export async function getPhoto(from: 'camera' | 'gallery'): Promise<PhotoResult> {
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return { problem: 'denied' };
  const o: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
  const r = from === 'camera' ? await ImagePicker.launchCameraAsync(o) : await ImagePicker.launchImageLibraryAsync(o);
  if (r.canceled || !r.assets?.[0]) return { problem: 'cancelled' };
  const ext = /\.(png|webp)$/i.exec(r.assets[0].uri)?.[1].toLowerCase() ?? 'jpg';
  const name = `${newId()}.${ext}`;
  await new File(r.assets[0].uri).copy(new File(dir(), name));
  return { name };
}
const MOST_PAGES = 10;
/** Lets the person choose a PDF and keeps its pages as photos. Empty when they changed their mind. */
export async function getPdfPages(): Promise<string[]> {
  const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
  if (r.canceled) return [];
  const pages = await drawPdf(r.assets[0].uri, MOST_PAGES);
  const names: string[] = [];
  for (const uri of pages) {
    names.push(await keepPicture(uri));
    new File(uri).delete();
  }
  return names;
}
/** Keeps a picture that another app sent. */
export async function keepPicture(uri: string): Promise<string> {
  const name = `${newId()}.${/\.(png|webp)$/.exec(uri)?.[1] ?? 'jpg'}`;
  await new File(uri).copy(new File(dir(), name));
  return name;
}
export function deletePhoto(name: string) {
  const f = new File(dir(), name);
  if (f.exists) f.delete();
}
/** Deletes photo files that nothing saved uses. Safe to call with files that are still in use. */
export function dropUnusedPhotos(names: Iterable<string>) {
  const used = new Set(photosOf(getData()));
  for (const n of names)
    if (!used.has(n)) {
      try {
        deletePhoto(n);
      } catch {
        /* a leftover file does no harm */
      }
    }
}
/** Copies those that are there from one house's folder to another. */
export async function copyPhotos(from: string, to: string, names: string[]) {
  for (const n of names) {
    const f = new File(dir(from), n);
    const t = new File(dir(to), n);
    if (f.exists && !t.exists) await f.copy(t);
  }
}
export function dropPhotoFolder(folder: string) {
  const d = new Directory(Paths.document, folder);
  if (d.exists) d.delete();
}
