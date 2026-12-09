# Machinery Lab Studio 2.0.1

New logo, and a more dependable Windows download.

## Downloads
- **Machinery-Lab-Studio-Setup-2.0.1.exe**: Windows installer (Start-menu and desktop shortcuts)
- **Machinery-Lab-Studio-2.0.1-win-x64.zip**: Windows, no installation; unzip and run `Machinery Lab Studio.exe`
- **Machinery-Lab-Studio-2.0.1-portable.exe**: Windows, one file; unpacks itself for a few seconds on each start
- **.dmg / .AppImage**: macOS and Linux
- **SHA256SUMS.txt**: checksums

The Windows builds are not code-signed. If the browser, SmartScreen or Defender stops them, see *If Windows blocks the download or the app* in the README.

## Changes
- New logo across the app, window, taskbar, exe icons and README.
- The desktop app loads its files with `fs` from inside `app.asar`, with explicit content types.
- Portable exe shows a splash screen while it unpacks; new `.zip` build; maximum compression.
- Smoke test now checks in-app downloads too.
