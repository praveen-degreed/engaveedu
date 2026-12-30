# EngaVeedu

[Website](https://praveen-degreed.github.io/engaveedu/) · [Privacy policy](https://praveen-degreed.github.io/engaveedu/privacy.html)

**EngaVeedu** ("our house" in Tamil) is an Android app for people who are building a house. It keeps every payment, bill and photo in one place, and shows who was paid, for what and when.

- **Your data is yours.** Everything is saved on your phone. There is no server and no EngaVeedu account.
- **Works offline.** Only the optional Google Drive backup and the check for a new version use internet.
- **Works with Excel.** Bring in the sheet you already keep, and send one out whenever you need it.

| Home | Entries | Add an entry |
|---|---|---|
| <img src="docs/screens/home.png" width="240" alt="Home: total spent, budget used, the stage being built, and the bills to pay next"> | <img src="docs/screens/entries.png" width="240" alt="Entries: all payments and bills by month, with search and filters"> | <img src="docs/screens/add.png" width="240" alt="Add: a big amount with number buttons, and the people paid most often one tap away"> |
| **People** | **One person** | **Statement to send** |
| <img src="docs/screens/people.png" width="240" alt="People: who is still to be paid, then workers, shops and services"> | <img src="docs/screens/person.png" width="240" alt="One person: payments and bills like a chat, with paid so far and to pay on top"> | <img src="docs/screens/statement.png" width="240" alt="Statement: every payment to one person, day by day, with a running total"> |
| **Your house, stage by stage** | **Where the money went** | **Load an Excel** |
| <img src="docs/screens/house.png" width="240" alt="House: the stage being built now, finished stages and what each one cost"> | <img src="docs/screens/reports.png" width="240" alt="Reports: spending by category, month, stage and person"> | <img src="docs/screens/check.png" width="240" alt="Check rows: the total and the people found, before anything is saved"> |
| **Share a payment screenshot** | **Shared twice** | **Paying too early** |
| <img src="docs/screens/payment.png" width="240" alt="Check payment: amount, person, date and UPI number read from a payment screenshot, ready to save"> | <img src="docs/screens/repeat.png" width="240" alt="Check payment: a warning that this payment is already saved"> | <img src="docs/screens/early.png" width="240" alt="A warning that this payment is more than the finished work"> |
| **Agreement** | | |
| <img src="docs/screens/agreement.png" width="240" alt="Agreement: the price, the payment steps that are finished and paid, and extra work"> | | |

**Three looks, light or dark**

<img src="docs/screens/looks.png" alt="Home in the Colour, Calm and Bold looks, then Colour and Bold in dark">

The pictures show a made-up house.

## What it does
**Money**
- Record a **payment** (money you paid), a **bill** (money you now owe) or a **return** (material sent back).
- Paid with **Google Pay or PhonePe**? Share the payment screenshot to EngaVeedu. It reads the amount, date, name and UPI number, keeps the picture as proof, and warns you if that payment is already saved. You check it before it is saved.
- Pay the same person again with one tap, and mark a bill as paid. The app only records this. It never sends money.
- See what was changed on an entry and when, such as ₹20,000 to ₹25,000. Deleting asks first, then removes the entry and its history for good.
- Set a budget and see how much is used and how much is still to pay.
- 21 building categories, such as Labour, Steel, Cement, Bricks and Tiles. Add or rename your own.
- Each item shows its own picture, picked from what you type: river sand, M-sand, jalli, granite, UPVC windows, JCB and many more.
- Add photos of bills or receipts. They are always optional.

**People**
- Write down what you **agreed**: one price paid in steps, a rate for each sq ft, or a list of items. Add the quote as photos or a PDF.
- Mark work as finished to see **what to pay now** and what is left in total. The app warns you when a payment is more than the finished work.
- Extra work counts only after you both agree to its price.
- Contractors, electricians, painters, tile layers, material suppliers, architects and any other trade.
- See everything paid to one person since day 1, split by what the money was for. Tea and food bought through a mason is not mixed up with their labour.
- Send a day-by-day statement as a picture or PDF, for all payments or only one category.

**Excel and PDF**
- Load an existing Excel from the phone or Google Drive, or send one to EngaVeedu from another app. For a Google Sheet, use **Share & export > Send a copy > Excel** in Google Sheets. The app guesses the columns, warns about possible duplicates and shows the total before it saves anything.
- No Excel yet? Get a template from the app and fill it in.
- Filter by date, person, category and payment method, then send only those entries as Excel or PDF. Private notes stay out unless you add them.

**More than one house**
- Tap the house name on Home to open another house or add one. Each has its own payments, people, stages and photos.
- Delete one house, or erase everything from the phone. The app asks first, and says what is not backed up.

**Stages of the house**
- Set the stages, such as foundation, first floor and plastering, and tap the one being built. New payments go into it.
- See what each stage cost, with its photos and notes.
- Older payments have no stage until you choose one, many at a time.

**Looks**
- Choose Colour, Calm or Bold in Settings. Each one can be light, dark, or the same as your phone.
- Receipts and statements you send stay on white paper in every look.

**Backup**
- Turn on Google Drive backup to save your entries, photos and an Excel copy in your own Drive. Each house has its own folder inside one `EngaVeedu` folder.
- On a new phone, sign in and choose a house. A house from Drive is added beside the ones on the phone and never replaces them.
- Save a dated Excel copy in Drive whenever you want one. Later backups do not change it.
- The app can only see the files it made itself, not the rest of your Drive.

## Install or update the app
1. On an Android phone, open the [latest release](https://github.com/praveen-degreed/engaveedu/releases/latest) and download the `.apk` file.
2. Open the file. Android asks once to allow installs from your browser: allow it.
3. The app tells you on Home when a newer version is here. Tap **Update**, then **Install now**. The first time, Android asks you to allow EngaVeedu to install updates. The app closes to install, so open it again. Your data stays. (Version 2.3.0 and older download in the browser.)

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

## How it is made
| Part | What is used |
|---|---|
| App | React Native with Expo, in TypeScript |
| Screens | gluestack-ui and NativeWind, React Navigation |
| Database | SQLite on the phone (`expo-sqlite`), one file for each house. `houses.db` lists them |
| Photos | Files in the app's own storage, one folder for each house. The database keeps only their names |
| Excel | SheetJS to read, and our own small writer for the styled file |
| Backup | Google Drive API with the `drive.file` permission only |

**Database.** Each house has four tables: `people`, `entries`, `posts` (site notes and photos) and `settings` (house name, budget, stages, categories). Each row has an `id` and the record as JSON. The types are in `src/data/types.ts`.

**Backup.** Photos are uploaded first and the data file last, so a backup never points to a missing photo. The Excel in Drive is a copy for reading. Restore uses the data file. If another phone changed the same house, the app stops saving to that folder and asks what to keep.

**Design.** Navy (`#0F2350`) and blue (`#1F55E0`) on a light ground (`#F3F6FC`), with the Poppins font. Icons are drawn as small coloured objects, so a category is easy to spot without reading. The look is set in `src/ui`, and the icons are in `src/icons`.

## Change the code
- To try the app with data, run `npx tsx tools/make-sample.ts`, copy `sample-house.xlsx` to the phone and load it in the app.
- `npm run check` checks the formatting, the code (ESLint), the types and the tests. Please run it before a pull request. `npm run format` fixes the formatting.
- To work on the backup without Google, run `node tools/fake-drive.mjs 8099` and `adb reverse tcp:8099 tcp:8099`, then start the app with `EXPO_PUBLIC_FAKE_DRIVE=http://localhost:8099 npx expo run:android`.
- Never commit real names, amounts, Excel files or keys. This repository is public.

| Folder | What belongs there |
|---|---|
| `src/data` | Saving to the phone and the money rules. Nothing here is drawn |
| `src/excel`, `src/backup`, `src/reports` | Excel files, Google Drive, and statements and lists to share |
| `src/payments` | What a payment screenshot says, who it was paid to, and whether it is already saved |
| `modules/read-text` | Reads the text in a picture on the phone, with ML Kit (Kotlin) |
| `src/update`, `modules/app-update` | Finds a new version on GitHub, downloads it, checks it and installs it (Kotlin) |
| `src/ui` | Building blocks without any house data, one in each file: buttons, cards, fields, the calendar |
| `src/components` | Parts that know about people, money or the house and are used by several screens |
| `src/screens` | One file for each screen. A big screen has its own folder, like `add-entry`, with its rules in a file that is tested |
| `components/ui` | Copied in by gluestack-ui. Do not change it by hand |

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
