import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import { fetch } from 'expo/fetch';
import { Drive, DriveError } from './drive';
/** All Google sign-in code is here, so another library can replace it without touching the backup. */
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
/** Development only: the address of tools/fake-drive.mjs. It is never used in a release build. */
const FAKE = __DEV__ ? process.env.EXPO_PUBLIC_FAKE_DRIVE : undefined;
if (!FAKE) GoogleSignin.configure({ scopes: [SCOPE] });

function translate(e: unknown): DriveError {
  if (e instanceof DriveError) return e;
  const code = isErrorWithCode(e) ? String(e.code) : '';
  const text = `${code} ${e instanceof Error ? e.message : String(e)}`;
  if (code === '10' || /DEVELOPER_ERROR/i.test(text)) return new DriveError('setup', text);
  if (code === '7' || /NETWORK_ERROR/i.test(text)) return new DriveError('offline', text);
  if (code === '4' || code === statusCodes.SIGN_IN_REQUIRED || /UserRecoverable|NeedRemoteConsent/i.test(text))
    return new DriveError('signin', text);
  return new DriveError('other', text);
}
/** Opens Google's own account chooser. Returns the email, or null when the person closed it. */
export async function signIn(): Promise<string | null> {
  if (FAKE) return 'test@example.com';
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const r = await GoogleSignin.signIn();
    if (r.type !== 'success') return null;
    // Google lets people untick Drive on its page. Without it nothing can be saved, so ask to do it again.
    if (!r.data.scopes.includes(SCOPE)) {
      await GoogleSignin.signOut();
      throw new DriveError('permission');
    }
    held = '';
    return r.data.user.email;
  } catch (e) {
    throw translate(e);
  }
}
export async function signOut() {
  held = '';
  if (!FAKE)
    try {
      await GoogleSignin.signOut();
    } catch {
      /* signed out already */
    }
}
let held = '';
async function token(fresh: boolean): Promise<string> {
  if (FAKE) return 'good';
  try {
    if (fresh && held) {
      await GoogleSignin.clearCachedAccessToken(held);
      held = '';
    }
    if (held) return held;
    if (!GoogleSignin.getCurrentUser() && (await GoogleSignin.signInSilently()).type !== 'success')
      throw new DriveError('signin');
    return (held = (await GoogleSignin.getTokens()).accessToken);
  } catch (e) {
    throw translate(e);
  }
}
export const drive = new Drive({ token }, fetch as unknown as ConstructorParameters<typeof Drive>[1], FAKE);
