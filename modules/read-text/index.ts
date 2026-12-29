import { requireNativeModule } from 'expo';

/** One line of text in a picture, with its place in pixels. */
export interface TextLine {
  text: string;
  left: number;
  top: number;
  height: number;
  /** For an amount: the same line read again without the first thing drawn in it, which is the rupee sign. */
  rest: string | null;
}

/** Reads the text in a picture. It happens on the phone: the picture is not sent anywhere. */
export const readText = (uri: string): Promise<TextLine[]> => requireNativeModule('ReadText').read(uri);
