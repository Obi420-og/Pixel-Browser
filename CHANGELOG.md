# Changelog

## 0.3.0 — 2026-12-27

### Browser compatibility
- Google sign-in now uses Electron's embedded browser identity for auth hosts; Facebook/Meta sign-in uses the same identity. Ordinary sites keep the Chrome-shaped UA.
- Chrome-shaped UAs now use Chrome's reduced version format, and the UA fallback is applied app-wide so browser-level requests such as favicons no longer leak the Pixel/Electron token.
- OAuth popups keep `window.opener` and reload under the embedded identity so their JavaScript and request headers agree.

### Netflix and DRM
- Moved from official Electron to castLabs Electron for Content Security 45.5.0+wvcus, with Google's Widevine CDM installed and updated by Chromium's component updater.
- Added production VMP signing through castLabs EVS for tagged macOS and Windows release builds, with a post-sign verification step. Without EVS secrets, tagged builds fail intentionally; non-release builds skip signing.
- Linux Widevine works without VMP.

### Other
- First launch waits for Widevine setup (with a small setup window) before opening the browser, up to 60 seconds; later launches open immediately.
- Updated README, credits and third-party notices for castLabs Electron and Google Widevine.

## 0.2.1 — 2026-12-26

- Fixed the New Tab launch page expanding when a recent page has a long title. The Recent pages card no longer stretches the dashboard, and titles truncate with an ellipsis so the Stream Kit card keeps its width.

## 0.2.0 — 2026-12-25

Three updates, plus built-in updates for the installed app.

### Update 1 — Accounts and the chat dock

- Added **Settings → Accounts**, a sign-in hub for Twitch, YouTube, Kick, Google, Discord, X and TikTok.
- Session cookies are now flushed after cookie changes and during a graceful quit, so site logins survive restarts and update reinstalls.
- Added a **Chat** dock for Twitch. It shares the browser session, so signing in once works across tabs, Accounts and the dock.
- Reading Twitch chat works signed out; sending messages uses the Twitch login.
- Added the **Sign out of all sites** action for clearing cookies, site storage and cache without deleting history, bookmarks, settings or Studio state.
- Right-side panels now switch between Studio and Chat; the toolbar and menu expose both.

### Update 2 — Command palette

- Added `Ctrl/⌘ K` command palette with actions, open tabs, history and bookmark results.
- Typing a URL or search phrase adds an "Open" or "Search" result that uses the current search engine.
- Full keyboard navigation: arrows, Page Up/Down, Home/End, Tab, Enter, Escape.
- Actions include Studio, chat dock, Stage, Accounts, downloads, split view, settings and update checks.
- Escape returns focus to the page or the active new-tab search.

### Update 3 — Alert Studio 2.0

- Added built-in alert sounds: Off, Chime, Pop and Riser, with a Preview button in Studio.
- Added Follow, Sub, Raid and Gift alert presets.
- Alerts now queue instead of overwriting each other; queued alerts play one at a time.
- Added a recent-alerts feed for the current session, recording both Studio tests and local API triggers.
- The alert API accepts a `sound` field and the overlay page synthesizes sound locally.

### Updates and distribution

- Added electron-updater support with GitHub Releases as the update feed.
- Windows NSIS installers and Linux AppImages can download and install updates in-app.
- macOS builds show an update notice and download the matching DMG for a manual drag-install; in-place Mac updates remain off until builds are Developer ID signed and notarized.
- The release workflow now publishes releases instead of drafts and uploads the update metadata (`latest*.yml`) and blockmaps.
- Added **Check for updates** to the in-app menu, Help/app menu, command palette and **Settings → About → Updates**.

### Other

- Updated README, screenshots, shortcuts, privacy notes and limitations.
- New Accounts quick link on the new tab and Accounts entry in the app menu.
- Alerts and site sign-ins stay local. No Pixel account, analytics or paid tiers.
