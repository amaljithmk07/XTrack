# XTrack — Post-Update & Release Rules

Follow this checklist after **every** code update, UI change, or bug fix in `d:\Work\Xtrack`.

---

## 1. Security & Product Invariants (Check Every Change)
- **Zero exposed secrets:** Never put `GEMINI_API_KEY` or any private token in client source (`src/`), `app.json`, or `release.json`. Keep `GEMINI_API_KEY` strictly in Vercel encrypted environment variables consumed by `api/chat.js`.
- **Zero dummy data:** `createInitialAppData()` (`src/storage/storage.ts`) must ship clean (`transactions: []`, `budgets: []`, `emis: []`).
- **Offline-first & Vault safe:** All user ledger calculations, 50/30/20 advice, EMI amortization, and CSV import/export must work offline on device (`@xtrack/app_data_v3`), preserving `VaultLockScreen` and `lockOnBackground`.
- **Do not commit build/temp files:** Never commit `dist/`, `android/app/build/`, `.expo/`, `.env*`, or `*.apk`.

---

## 2. Mandatory Pre-Release Verification (After Every Edit)
Run all three checks and confirm **zero errors / 100% pass** before committing or shipping:

```powershell
npm run typecheck
npm test
$env:EXPO_NO_TELEMETRY='1'; npm run build:web
```

- `npm run build:web` runs `expo export --platform web` + `node scripts/postexport-pwa.js`, which injects PWA tags and copies `release.json` -> `dist/version.json`.

---

## 3. Version Bump Rules (Required So Installed Phones Get Updates)
`git push` only updates the Vercel website (`https://xtrack-pink.vercel.app`) — **not** the compiled Android `.apk`. Installed Android phones only show the **"Update Available"** banner when `https://xtrack-pink.vercel.app/version.json` has a higher semver than `APP_VERSION` inside the APK.

For every new release (`vX.Y.Z`, sequentially incrementing e.g. `1.2.2` -> `1.2.3`), update these **4 files together before building the APK**:

| File | Field(s) to Update | Rule |
| :--- | :--- | :--- |
| `package.json` | `"version"` | Increment (`"1.2.3"`) |
| `app.json` | `expo.version` | Match `"1.2.3"` |
| `android/app/build.gradle` | `versionCode`, `versionName` | `versionCode` +1 (`6`), `versionName "1.2.3"` |
| `src/constants/links.ts` | `APP_VERSION`, `ANDROID_APK_URL`, `ANDROID_APK_SIZE` | Set `'1.2.3'` and `.../xtrack-v1.2.3.apk` |

*(Wait to update `release.json` until Step 5, after the new APK upload succeeds.)*

---

## 4. Build & Upload the Android Release APK
1. Build the signed release APK using Android Studio's JBR and Android SDK:
   ```powershell
   $env:EXPO_NO_TELEMETRY='1'
   $env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
   $env:ANDROID_HOME='C:\Users\amalj\AppData\Local\Android\Sdk'
   .\android\gradlew.bat -p android assembleRelease
   ```
2. Locate `android\app\build\outputs\apk\release\app-release.apk` and check its exact size in MB.
3. Update `ANDROID_APK_SIZE` in `src/constants/links.ts` if the size changed noticeably.
4. Upload the APK to the public Vercel Blob store as `xtrack-v<X.Y.Z>.apk` (`https://6slxkizhz5ifnqbs.public.blob.vercel-storage.com/xtrack-v<X.Y.Z>.apk`).
5. **Verify the uploaded `apkUrl` returns `HTTP 200` before updating `release.json`.** Never advertise an APK URL in `release.json` that is not live yet.

---

## 5. Publish `release.json`, Push & Verify Production
1. Update `release.json`:
   ```json
   {
     "version": "<X.Y.Z>",
     "changelog": "<Concise 1-line summary of user-facing updates>",
     "apkUrl": "https://6slxkizhz5ifnqbs.public.blob.vercel-storage.com/xtrack-v<X.Y.Z>.apk",
     "apkSize": "<XX.X MB>"
   }
   ```
2. Re-run `npm run typecheck`, `npm test`, and `$env:EXPO_NO_TELEMETRY='1'; npm run build:web` to confirm `dist/version.json` matches `release.json`.
3. Stage, commit, and push to GitHub `main`:
   ```powershell
   git add <changed files>
   git commit -m "Release v<X.Y.Z>: <summary>"
   git push origin main
   ```
4. Confirm:
   - Vercel production deployment for `https://xtrack-pink.vercel.app` is **`READY`** on the new commit SHA.
   - `https://xtrack-pink.vercel.app/version.json` returns `"version": "<X.Y.Z>"` with `Cache-Control: no-cache, no-store, must-revalidate` (configured in `vercel.json`).
   - Opening the previous APK version triggers the in-app **Update Available (`v<X.Y.Z>`)** banner (also testable immediately via **Settings -> App version -> Check**).

---

## 6. Quick Dev Preview Checklist (Web-Only Edits)
If only iterating locally before cutting a release:
1. Run `npm run typecheck` and `npm test`.
2. Start Expo web (`$env:EXPO_NO_TELEMETRY='1'; npx expo start --web --port 8081`) outside sandbox and test in browser at `http://localhost:8081`.
3. Before ending work for the user, make sure no half-bumped version mismatch exists between `package.json`, `app.json`, `android/app/build.gradle`, `src/constants/links.ts`, and `release.json`.
