# Setup

## Run the app
Open `index.html` in any browser. No build step, no server, no dependencies.

## Deploy (GitHub Pages)
Push to `main`. Pages rebuilds automatically.

`index.html`, `sw.js`, `manifest.json`, `version.json` and `.nojekyll` must stay at the
repository root — GitHub Pages serves `/` from there.

## Android build
```bash
cd android
./gradlew assembleDebug
# output: app/build/outputs/apk/debug/app-debug.apk
```
Needs Android Studio or the Android SDK. Web assets live in `android/app/src/main/assets/`.

## Order Sheet (Google Sheets)
See `Order_Sheet_Setup.md` in this folder.
