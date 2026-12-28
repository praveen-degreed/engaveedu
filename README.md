# EngaVeedu

Android app for keeping the money, bills and photos of building a house. Data stays on the phone, with a backup in the owner's own Google Drive.

## Work on it
```bash
npm ci
npm run check
npx expo prebuild -p android --no-install
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```
A release build needs the `signing` folder (`engaveedu.jks`, `signing.properties`). It is never in git. Without this exact key the installed app cannot be updated and Google sign-in stops working.

To try the Drive backup without a Google account, run `node tools/fake-drive.mjs 8099` and start the development server with `EXPO_PUBLIC_FAKE_DRIVE=http://localhost:8099`.

## Make a release
1. In `app.json`, raise `version` and add 1 to `versionCode`. Commit and push.
2. Tag it with the same version: `git tag v1.3.0 && git push origin v1.3.0`.
3. GitHub builds the APK and adds it to the Releases page.

The build needs two repository secrets: `SIGNING_KEYSTORE_BASE64` (the key file in base64) and `SIGNING_PROPERTIES` (the text of `signing.properties`).
