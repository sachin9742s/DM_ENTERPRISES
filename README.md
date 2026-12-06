# DM ENTERPRISES

**SS Dry Fruits & Spices · Peenya, Bengaluru**

A complete offline-first shop app for DM ENTERPRISES — catalogue, cart, WhatsApp ordering and a Google Sheet order log.

**Live app:** https://sachin9742s.github.io/DM_ENTERPRISES/

---

## Repo structure

```
DM_ENTERPRISES/
│
├── index.html          ← THE LIVE APP (single self-contained file)
├── sw.js               ← service worker (auto-update, network-first)
├── manifest.json       ← PWA manifest
├── version.json        ← build version
├── .nojekyll           ← required for GitHub Pages
├── icon-192.png        ← app icon
├── icon-512.png        ← app icon (large)
│
├── assets/
│   └── splash.mp4      ← splash reference video
│
├── docs/               ← setup guides
│   ├── Order_Sheet_Setup.md    ← Google Sheet + Apps Script (step by step)
│   ├── AppsScript_OrderSheet.gs ← the exact script to paste
│   └── OTP_SMS_Setup.md        ← SMS OTP gateway setup
│
├── android/            ← Android Studio project
│   ├── app/            ← app module (assets/index.html lives here)
│   ├── build.gradle
│   ├── settings.gradle
│   └── gradle/
│
└── web/                ← standalone PWA copy (manifest, icons, version)
```

> **Why `index.html` stays at the root:** GitHub Pages serves `/` from the repo root. Moving it into a folder would break the live URL.

---

## Features

| Feature | Detail |
|---|---|
| **Catalogue** | 48 items × 6 pack sizes (25g → 1kg) |
| **Cart & checkout** | Per-size pricing, no tax, live totals |
| **WhatsApp order** | Pre-filled catalogue message → opens the WhatsApp app |
| **Google Sheet log** | Every order saved automatically, one tab per customer |
| **Owner mode** | PIN `1986` — edit items, prices, photos, store controls |
| **Customer activity** | Orders · items · revenue · top items (owner only) |
| **Languages** | 12 — English, Kannada, Hindi, Tamil, Telugu, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia, Urdu |
| **Themes** | Light (default, burgundy + cream) and dark (espresso) |
| **Login** | Mobile + OTP, ~180-day session |
| **Offline** | Service worker caches the shell |
| **Auto-update** | New deploy picked up on next open — no manual cache clear |

---

## Shop details

```
No. 88, Behind Homag India Pvt Ltd Industrial Suburb
Tumkur Main Road, Yeshwanthpur Suburb II Stage
Peenya, Bengaluru 560022

Timings  10:00 AM – 8:00 PM · Monday to Saturday
Phone    +91 74112 91014 · +91 96201 76999
WhatsApp +91 79752 61497
Email    mani.29.1986@gmail.com
```

---

## Quick start

### Run the app
Open `index.html` in any browser. No build step, no server, no dependencies.

### Deploy (GitHub Pages)
Push to `main`. Pages rebuilds automatically.

### Order Sheet (Google Sheets)
Follow `docs/Order_Sheet_Setup.md`:
1. Sheet already created: `1sOutYJDdllwyeR1dLpJ_S_r6tPcdQExkL-0JXm3va18`
2. Paste `docs/AppsScript_OrderSheet.gs` into Apps Script
3. Deploy → Web app (Execute as **Me**, Access **Anyone**)
4. App → Settings → **Order Sheet URL** → paste

### Build the Android app
```bash
cd android
./gradlew assembleDebug
# output: app/build/outputs/apk/debug/app-debug.apk
```
Needs Android Studio or the Android SDK. The web assets are in `android/app/src/main/assets/`.

---

## Owner mode

**Account → Settings → App mode → Owner → PIN `1986`**

| Where | What you control |
|---|---|
| **Items page** — tap any card | Price (all 6 sizes) · photo · name |
| **Profile → Store Controls** | Shop open/closed · minimum order · delivery fee · announcement banner |
| **Profile → Customer Activity** | Orders · items · revenue · top items |
| **Settings → Order Sheet URL** | Google Sheet webhook |

Owner-only rows are hidden for customers.

---

## Version

Current build: **v621**

The footer shows `Build vNNN.0`. `version.json` carries the same number for update checks.

---

## Licence

**Proprietary — All Rights Reserved.**

Copyright (c) 2026 DM ENTERPRISES, Bengaluru, India.

This is **not** open-source software. The code, design, catalogue data and
pricing belong exclusively to DM ENTERPRISES. Copying, modifying,
redistributing, publishing or building a competing product from any part of
this repository is **prohibited** without written permission.

See **[LICENSE](LICENSE)** for the full terms.

Permission requests: **mani.29.1986@gmail.com** · **+91 74112 91014**
