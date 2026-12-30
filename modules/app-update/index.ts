import { requireNativeModule } from 'expo';

const native = () => requireNativeModule('AppUpdate');

/** Whether the person allowed this app to install its new versions. */
export const canInstall = (): boolean => native().canInstall();
/** Opens Android's page with the switch that allows it. */
export const openInstallSetting = (): void => native().openInstallSetting();
/**
 * Installs a new version of this app, and only of this app, when the file has the given SHA-256.
 * The app is closed while it is replaced, so a success never comes back. False: the person said no.
 */
export const installUpdate = (uri: string, sha256: string): Promise<boolean> => native().install(uri, sha256);
