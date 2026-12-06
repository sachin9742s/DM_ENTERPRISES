# DM ENTERPRISES — Android

Android Studio project wrapping the DM ENTERPRISES web app in a WebView.

## Open
Android Studio → **Open** → select this `android/` folder.

## The app itself
The whole app is one file:

```
app/src/main/assets/index.html
```

Edit that file to change the app. It is identical to the root `index.html`.

## Build an APK
```bash
./gradlew assembleDebug
```
Output: `app/build/outputs/apk/debug/app-debug.apk`

Or in Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**

## Requirements
- Android Studio (Hedgehog or newer)
- JDK 17
- Android SDK 34

## Signing for release
1. **Build → Generate Signed Bundle / APK**
2. Create or pick a keystore
3. Choose **release**
4. Output: `app/build/outputs/apk/release/app-release.apk`

> Keep the keystore file safe — you need the same one for every future update.
