# GanttStudio Local — Offline Build & Windows `.exe` Packaging Guide

GanttStudio Local is built with **zero runtime network, CDN, font, or AI calls**. All fonts (`@fontsource/plus-jakarta-sans`, `@fontsource/ibm-plex-mono`), CSV parsing, vector SVG rendering, PDF (`jspdf`), and PPTX (`pptxgenjs`) generation compile directly into the local `dist/` bundle.

---

## 1. Local Offline Web Bundle

```bash
npm install
npm run build
```

Because `vite.config.ts` uses `base: './'`, all compiled scripts, stylesheets, and `.woff2` font files resolve relative to `dist/index.html` and work completely offline.

---

## 2. Recommended: Wrap as a Lightweight Windows `.exe` with Tauri v2 (~8 MB)

### Prerequisites (Windows)
1. Node.js 20+
2. Rust toolchain (`rustup` from `rust-lang.org`, MSVC build tools)
3. Microsoft Edge WebView2 Runtime (pre-installed on Windows 10/11)

### Steps
```bash
npm install -D @tauri-apps/cli
npx tauri init \
  --app-name "GanttStudio Local" \
  --window-title "GanttStudio Local" \
  --frontend-dist "../dist" \
  --dev-url "http://localhost:3000" \
  --before-dev-command "npm run dev" \
  --before-build-command "npm run build"
```

Verify `src-tauri/tauri.conf.json` has `"frontendDist": "../dist"` and a desktop window size such as `1440 x 900`, then build:

```bash
npx tauri build
```

**Output artifacts:**
- `src-tauri/target/release/ganttstudio-local.exe` (standalone binary)
- `src-tauri/target/release/bundle/nsis/GanttStudio Local_0.1.0_x64-setup.exe` (NSIS Windows installer)
- `src-tauri/target/release/bundle/msi/GanttStudio Local_0.1.0_x64_en-US.msi` (MSI corporate installer)

---

## 3. Alternative: Wrap as a Portable or Installer `.exe` with Electron

### Steps
1. Install Electron and `electron-builder`:
   ```bash
   npm install -D electron electron-builder
   ```
2. Create `electron/main.cjs`:
   ```js
   const {app, BrowserWindow} = require('electron');
   const path = require('path');

   function createWindow() {
     const win = new BrowserWindow({
       width: 1440,
       height: 900,
       title: 'GanttStudio Local',
       autoHideMenuBar: true,
       webPreferences: {
         contextIsolation: true,
         nodeIntegration: false,
       },
     });
     win.loadFile(path.join(__dirname, '../dist/index.html'));
   }

   app.whenReady().then(createWindow);
   app.on('window-all-closed', () => {
     if (process.platform !== 'darwin') app.quit();
   });
   ```
3. Add `"main": "electron/main.cjs"` and a `"build"` block to `package.json`:
   ```json
   "build": {
     "appId": "local.ganttstudio.app",
     "productName": "GanttStudio Local",
     "files": ["dist/**/*", "electron/**/*"],
     "win": {
       "target": ["nsis", "portable"]
     }
   }
   ```
4. Build the web bundle and package the Windows `.exe`:
   ```bash
   npm run build
   npx electron-builder --win
   ```

**Output artifacts:**
- `release/GanttStudio Local Setup 0.0.0.exe` (NSIS installer)
- `release/GanttStudio Local 0.0.0.exe` (single-file portable `.exe`)
