# Phone and tablet apps (App Store and Google Play)

The apps are the web version (`src/web`, built with `npm run build:web` into `out/web`) inside a native shell made
with Capacitor 9. Everything runs on the phone; projects, plans and the kids' progress stay on the device.

## Day to day

- Capacitor's command line needs **Node 24 or newer**.
- `npm run app:sync` builds the web version and copies it into `android/` and `ios/`.
- `npm run app:android` opens the Android project in Android Studio; `npm run app:ios` opens the iPhone/iPad
  project in Xcode (Mac only).
- The **Phone and tablet apps** GitHub workflow builds an Android APK (download it from the run's artifacts and
  install it on an Android phone) and checks that the iPhone/iPad project builds.

## In the apps

- Saving a file (project, cut list, pattern, backup) opens the phone's share sheet: Save to Files, Drive, email.
- 📷 Take opens the camera (Tree & Wood ID, Photo → plan). The iPhone asks permission the first time.
- Printing and PDF saving are not in the apps yet; the app says so and points to the web or computer version.

## Publishing (needs the owner's accounts)

1. **Google Play**: a Google Play developer account (one-time US$25). In Android Studio, Build → Generate Signed
   App Bundle, create an upload key (keep it safe; it can't be replaced easily), and upload the `.aab` in Play
   Console. New personal accounts must run a closed test with testers before the app can go public.
2. **App Store**: an Apple Developer Program membership (US$99 a year) and a Mac with Xcode. In Xcode, set the
   Team under Signing & Capabilities, then Product → Archive → Distribute App → App Store Connect. Fill in the
   listing, privacy answers and screenshots in App Store Connect, and submit for review.
3. Both stores ask for a privacy policy web address. The apps send nothing anywhere except the Smart Helper
   requests the user makes with their own Anthropic API key.

App id: `com.aawoodworking.studio` (set in `capacitor.config.ts`; it can't change after the first store upload).
