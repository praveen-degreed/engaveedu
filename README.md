# EngaVeedu

Android app for keeping the money, bills and photos of building a house. Data stays on the phone, with a backup in your own Google Drive.

## Install or update the app
1. On an Android phone, open the [latest release](https://github.com/praveen-degreed/engaveedu/releases/latest) and download the `.apk` file.
2. Open the file. Android asks once to allow installs from your browser: allow it.
3. To update later, do the same with the newer file. It installs over the old one and your data stays.

Only install the APK from this page. It works on 64-bit ARM phones, which is nearly every phone sold today.

## Build your own copy
You need Node 22, Java 17 and the Android SDK (it comes with Android Studio; set `ANDROID_HOME`). No key or account is needed.

```bash
git clone https://github.com/praveen-degreed/engaveedu.git
cd engaveedu
npm ci
npm run apk
```
The APK is `android/app/build/outputs/apk/release/app-release.apk`.

No computer set up for Android? Fork this repository, open **Actions > Build > Run workflow**, and download **EngaVeedu-test-apk** from the finished run.

Your own build is signed with a shared test key, so:
- It cannot install over the official app. Back up, then remove one before installing the other.
- Google sign-in does not work in it. Everything else does.

## Change the code
- `npm run check` runs the type check and the tests. Please run it before a pull request.
- `src/data` is storage and money rules, `src/excel` reads and writes Excel, `src/backup` is Google Drive, `src/screens` is what people see.
- To work on the backup without Google, run `node tools/fake-drive.mjs 8099` and `adb reverse tcp:8099 tcp:8099`, then start the app with `EXPO_PUBLIC_FAKE_DRIVE=http://localhost:8099 npx expo run:android`.
- Never commit real names, amounts, Excel files or keys. This repository is public.

## Use Google sign-in in your own version
1. In `app.json`, change `android.package` to a name of your own.
2. Make your own key as `signing/engaveedu.jks`, with a `signing/signing.properties` that has `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. Git ignores this folder.
3. In your own Google Cloud project, enable the Google Drive API and create an Android OAuth client with that package name and your key's SHA-1. The only Drive scope needed is `https://www.googleapis.com/auth/drive.file`.

## Official releases (owner only)
1. In `app.json`, raise `version` and add 1 to `versionCode`, and merge that.
2. On GitHub, open **Releases > Draft a new release**, create a tag equal to the version (such as `v1.3.0`) and publish.
3. GitHub builds the signed APK and adds it to that release.

This needs two repository secrets: `SIGNING_KEYSTORE_BASE64` (the key file in base64) and `SIGNING_PROPERTIES` (the text of `signing.properties`). Keep a private copy of the key: without it the installed app cannot be updated.

## Licence
MIT, see [LICENSE](LICENSE).
