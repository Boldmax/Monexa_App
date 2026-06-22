# Monexa — Android APK Build Guide

Follow these steps in order. Takes about 20–30 minutes the first time.

---

## STEP 1 — Install prerequisites (one-time)

### A. Java JDK 17
Download from: https://adoptium.net/temurin/releases/?version=17
- Choose Windows x64 .msi installer
- Install with default settings
- After install, verify: open a new terminal and run:
  ```
  java -version
  ```

### B. Android Studio
Download from: https://developer.android.com/studio
- Run the installer, accept all defaults
- On first launch, go through the Setup Wizard — install the default SDK
- This installs Android SDK to: `C:\Users\YOUR_NAME\AppData\Local\Android\Sdk`

### C. Set ANDROID_HOME environment variable
1. Search Windows → "Edit the system environment variables"
2. Click "Environment Variables"
3. Under "User variables", click New:
   - Variable name:  `ANDROID_HOME`
   - Variable value: `C:\Users\YOUR_NAME\AppData\Local\Android\Sdk`
     (replace YOUR_NAME with your actual Windows username)
4. Find the "Path" variable → Edit → New → add:
   `%ANDROID_HOME%\platform-tools`
5. Click OK on all dialogs
6. Close and reopen VS Code / terminals

Verify:
```
adb --version
```

---

## STEP 2 — Set your PC's local IP in the app

The Android phone and your PC must be on the same WiFi.

1. Find your PC's local IP:
   - Open terminal: `ipconfig`
   - Look for "IPv4 Address" under your WiFi adapter, e.g. `192.168.1.105`

2. Open `client/src/api.js`
3. Change this line:
   ```js
   const SERVER_IP = process.env.REACT_APP_SERVER_IP || "192.168.1.100";
   ```
   to your actual IP, e.g.:
   ```js
   const SERVER_IP = process.env.REACT_APP_SERVER_IP || "192.168.1.105";
   ```

---

## STEP 3 — Install Capacitor & build

Open VS Code terminal, navigate to the `client` folder:

```bash
cd client
npm install
npm run build
npx cap add android
npx cap sync android
```

---

## STEP 4 — Open in Android Studio & build APK

```bash
npx cap open android
```

Android Studio will open. Wait for Gradle sync to finish (bottom progress bar).

Then:
1. Menu → **Build** → **Build Bundle(s) / APK(s)** → **Build APK(s)**
2. Wait 1–3 minutes
3. A popup says "APK(s) generated" → click **locate**
4. Your APK is at:
   `android/app/build/outputs/apk/debug/app-debug.apk`

---

## STEP 5 — Install on your phone

**Option A — USB:**
1. Enable Developer Options on phone: Settings → About → tap "Build number" 7 times
2. Enable USB Debugging in Developer Options
3. Connect phone via USB
4. In terminal: `adb install android/app/build/outputs/apk/debug/app-debug.apk`

**Option B — File transfer:**
1. Copy `app-debug.apk` to your phone (WhatsApp, Google Drive, USB cable)
2. On phone: open the APK file
3. Allow "Install from unknown sources" if prompted
4. Install!

---

## STEP 6 — Run the server when using the app

The app talks to your Node.js server. Make sure the server is running on your PC:

```bash
cd server
npm run dev
```

Your phone and PC must be on the same WiFi network for the app to work.

---

## Future: Fully offline / production

To make the app work without your PC running:
- Deploy the server to **Railway** or **Render** (free tier)
- Update `api.js` SERVER_IP to your deployed URL
- Rebuild and reinstall the APK

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `ANDROID_HOME not set` | Re-check Step 1C, restart VS Code |
| Gradle sync fails | In Android Studio: File → Invalidate Caches → Restart |
| App opens but no data loads | Check you set the correct IP in api.js and server is running |
| "Install blocked" on phone | Enable "Install unknown apps" for your file manager in phone Settings |

