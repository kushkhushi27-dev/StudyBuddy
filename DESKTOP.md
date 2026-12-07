# StudyBuddy Desktop App

This project is packaged as a cross-platform desktop application using [Electron](https://www.electronjs.org/) and [electron-builder](https://www.electron.build/).

## What the desktop app does

- Bundles the React frontend and Node/Express backend together.
- Starts the backend server automatically when the app launches.
- Starts an embedded MongoDB instance automatically — **no separate MongoDB installation is required**.
- **Persists your data** (accounts, sessions, goals, etc.) across app restarts in `%APPDATA%\StudyBuddy\mongodb-data`.
- **Auto-updates** from GitHub Releases so users don't have to manually reinstall.
- Opens the StudyBuddy web UI in a native desktop window.
- Works on **Windows**, **macOS**, and **Linux**.

## Requirements

- Node.js 18+ (for building only)
- Internet connection on **first run** so the app can download the MongoDB binary (~511 MB) used by the embedded database. The binary is cached and reused afterwards.

> If you already have MongoDB running locally or in the cloud, you can set `MONGO_URI` before launching the app and the embedded database will be skipped.

## Run in development mode

```bash
npm run electron:dev
```

This starts the backend, the Vite dev server, and Electron together.

## Build the installer

```bash
npm run electron:build
```

This builds the production frontend and packages the desktop app. Output goes to the `release/` folder:

- **Windows:** `release/StudyBuddy-Setup-1.1.2.exe`
- **macOS:** `release/StudyBuddy-1.1.2.dmg`
- **Linux:** `release/StudyBuddy-1.1.2.AppImage`

To create a portable directory without an installer:

```bash
npx electron-builder --dir
```

## Auto-updates

The desktop app can update itself from GitHub Releases.

### For users

1. Open the StudyBuddy desktop app.
2. Look at the bottom of the left sidebar for the **App version** panel.
3. Click **Check for updates**.
4. If an update is available, click **Download update**, then **Install & restart**.

The app also checks for updates automatically 30 seconds after startup.

### For maintainers (publishing an update)

1. Bump the version in `package.json` (e.g., `1.1.2`).
2. Build the installer:
   ```bash
   npm run electron:dist
   ```
3. Go to your GitHub repo (`https://github.com/KhushieSharma/studybuddy`).
4. Create a new Release and upload these files from `release/`:
   - `StudyBuddy-Setup-X.Y.Z.exe`
   - `StudyBuddy-Setup-X.Y.Z.exe.blockmap`
   - `latest.yml`
5. Publish the release.

**Alternatively**, push a Git tag like `v1.1.2` and the `.github/workflows/release.yml` GitHub Actions workflow will build the Windows installer and publish the release automatically.

The next time users open the app (or click **Check for updates**), they will get the new version automatically.

## Use your own MongoDB

If you prefer to use an existing MongoDB instance instead of the embedded one, set `USE_MEMORY_DB=false` and provide a `MONGO_URI`:

```bash
set USE_MEMORY_DB=false
set MONGO_URI=mongodb://localhost:27017/studybuddy
StudyBuddy.exe
```

## Notes

- The first packaged build may take several minutes because Electron and electron-builder download platform-specific tooling.
- The first time the app runs it downloads a MongoDB binary (~511 MB) to `%APPDATA%\StudyBuddy\mongodb-binaries` on Windows. Subsequent launches are fast and offline-friendly.
- App data is stored in `%APPDATA%\StudyBuddy\mongodb-data`. Uninstalling the app does not delete this folder; remove it manually if you want to reset all data.
- The app size is currently large because the backend `node_modules` are bundled as-is. To reduce size, run `npm install --production` inside the packaged `resources/backend` folder after build.
