# Pixel

**Browse like a creator.**

Pixel is a free, open-source desktop browser built for people who stream. It is a real, everyday Chromium browser — tabs, search, history, bookmarks, downloads, split view — with a built-in stream studio, OBS-ready overlays, a clean capture window, a multi-service chat dock, picture-in-picture, page capture, a creator desk for notes and saved tab sets, and your streaming accounts signed in and remembered.

No Pixel account. No telemetry. No paid tiers. Just MIT-licensed code and a very good time.

![Pixel new tab page](docs/screenshots/new-tab.png)

## What's new in 0.5.0

- **Creator desk — Notes.** A new Desk panel keeps multiple notes beside your pages. Notes autosave locally, **Page link** appends the active page as a Markdown link, and **Capture selection** quotes highlighted page text into the current note.
- **Creator desk — Workspaces.** Save the tabs you have open as named workspaces and jump between setups. Pixel saves the current tabs back to the active workspace before switching and keeps a "Previous session" snapshot when no workspace is active.
- **Page Capture.** A new camera button, File menu item and command palette action save a PNG of the visible page to Pictures/Pixel Captures (with Downloads and Pixel data fallbacks) and copy it to the clipboard.
- **Auto Now Playing.** Turn it on in Studio and Pixel follows the media session of the tab that is playing audio, filling Track and Artist in Studio and on the OBS overlay.
- **Active audio deck.** Studio lists every tab that is playing audio with its title and artist. Click a row to switch to that tab, mute or unmute it, and see a speaker indicator on the tab strip.

### From 0.4.0

- **Multi-chat dock.** Add Twitch, Kick and YouTube chats to the dock and stack up to four at once. Each chat has its own reload, open-in-tab and remove controls; YouTube takes a live video URL or 11-character video ID, while Twitch and Kick take channel names.
- **Picture-in-picture.** Float the video on the current page from the new toolbar button or the command palette. It also finds video players inside frames, and the same action closes the floating player.
- **More appearance control.** Pick a custom accent colour and switch on Compact UI to shorten the tab bar and toolbar.
- **Netflix compatibility.** Privacy Shield now skips scriptlet injection on Netflix, which was causing the NSES-UHX "Something went wrong" crash in the shows page. Netflix's site and CDN hosts also use the runtime's native Electron identity, avoiding the spoofed-Chrome-UA issue that can break DRM playback.

The 0.3.0 compatibility work remains in this build:

- **Netflix and other DRM video.** Pixel now runs on castLabs' Electron for Content Security, which installs and updates Google's Widevine CDM through Chromium's component updater. Tagged release builds are VMP-signed through castLabs EVS, as production streaming services require. The Widevine CDM is Google's proprietary component and is downloaded at runtime, not bundled. Pixel waits for it with a one-time setup window before opening the browser after the first install.
- **Google and Facebook sign-in.** Google auth pages and Facebook sign-in now use Electron's embedded browser identity instead of a Chrome-shaped UA, while ordinary sites keep a Chrome-shaped identity. OAuth popups preserve `window.opener` and reload under the embedded identity.
- **Cleaner browser identity.** Normal tabs and browser-level requests now share a realistic reduced Chrome UA, so the old Pixel/Electron token no longer leaks through favicon and host requests.

**0.2.1 patch:** long recent-page titles no longer stretch the Recent pages card across the dashboard. Titles now truncate cleanly, so the Stream Kit card keeps its width.

Three big updates and automatic updates arrived in 0.2.0:

- **Update 1 — Accounts & chat dock.** Sign in once to Twitch, YouTube, Kick, Google, Discord, X or TikTok. Pixel keeps those sessions local and restores them after a restart. A new docked Twitch chat uses the same Twitch login, and right-side panels switch between Studio and Chat.
- **Update 2 — Command palette.** Press `Ctrl/⌘ K` to jump to any tab, run a browser or Studio action, pull up history/bookmark entries, or type a URL/search without leaving the keyboard.
- **Update 3 — Alert Studio 2.0.** Alerts now have optional built-in sounds, queue instead of cutting each other off, include quick Follow/Sub/Raid/Gift presets, and show a recent-alerts feed for the current session.
- **Updates that come to you.** Packaged builds check GitHub Releases for newer releases. Windows installers and Linux AppImages can update in place; macOS test builds download the latest DMG for a drag-install because they are not yet Developer ID signed. The initial 0.2.0 install was manual; later releases use the built-in updater.

## Why Pixel?

Most streamers juggle a browser, a chat window, a timer site, an alert tester and a capture window that accidentally shows their tabs on stream. Pixel puts the boring parts in one place:

- **A browser you can live in** — tabs, split view, session restore, find in page, page capture, downloads, history, bookmarks and address-bar suggestions.
- **Studio** — a stream timer, follower goal, now playing card, alert sounds/queue/presets and OBS browser-source URLs, all in one sidebar.
- **Accounts & sign-ins** — a local sign-in hub for the platforms you actually use. Sessions are stored in Pixel's profile and persist across restarts.
- **Chat dock** — keep Twitch, Kick and YouTube chats beside your tabs, up to four at once. Reading generally works without an account; sign in once to send messages and Pixel remembers you.
- **Picture-in-picture** — float a playing video from the toolbar or command palette, including players inside frames.
- **Creator desk** — a notes pad and saved tab workspaces to plan a stream and rebuild your setup in one click.
- **Media tools** — automatic now playing and an active audio deck that lists, switches to and mutes tabs that are making sound.
- **Make it yours** — choose a custom accent colour and turn on Compact UI for a shorter tab bar and a slimmer toolbar.
- **Command palette** — search tabs, history, bookmarks and actions from one keyboard-driven bar.
- **Stage** — pops the active page into a frameless, OBS-friendly window titled `Pixel Stage`. Capture it in OBS and show *only* the page, never your browser tabs.
- **Privacy Shield** — blocks ads and trackers with Ghostery's open-source, uBlock-compatible engine.
- **Free by design** — no Pixel account, no subscription, no feature gates. The code is MIT licensed.

## Screenshots

### Studio

Set the timer, goal, now playing and alerts from one place. Overlays update instantly while Pixel is running.

![Pixel Studio](docs/screenshots/studio.png)

### Alert Studio 2.0

Presets, optional sounds, sequential alert queues and a session feed for what just fired.

![Pixel Alerts](docs/screenshots/alerts.png)

### Accounts and sign-ins

Sign in to the platforms you stream with, and stay signed in on this computer.

![Pixel Accounts and sign-ins](docs/screenshots/accounts.png)

### Multi-chat

Keep Twitch, Kick and YouTube chats together in the dock, with up to four chats stacked side by side.

![Pixel multi-chat dock](docs/screenshots/chat.png)

### Appearance

Choose a preset accent or your own colour, and turn on Compact UI for a shorter tab bar and toolbar.

![Pixel appearance settings](docs/screenshots/appearance.png)

### Creator desk

A notebook and saved tab workspaces beside the page.

![Pixel Creator Desk notes](docs/screenshots/desk-notes.png)

![Pixel Creator Desk workspaces](docs/screenshots/desk-workspaces.png)

### Auto now playing and audio

Studio follows the media session of the tab that is playing audio, and lists every audio tab with a quick mute.

![Pixel Studio now playing and active audio](docs/screenshots/audio.png)

### Command palette

Tabs, actions, history and bookmarks, all in one place.

![Pixel command palette](docs/screenshots/command-palette.png)

### OBS overlays

This is the all-in-one overlay source shown on a sample background. In OBS it is transparent. The timer, goal, now playing and alert widgets all come from one local server.

![Pixel OBS overlays](docs/screenshots/obs-overlays.png)

## Download and updates

Built releases live on [GitHub Releases](https://github.com/Obi420-og/Pixel-Browser/releases).

- **Windows:** use the NSIS installer for in-place updates. The portable ZIP is still available as a fallback.
- **Linux:** use the AppImage for in-place updates. The tar.gz is a portable fallback.
- **macOS:** download the DMG or ZIP for your chip. Current builds are ad-hoc signed, so macOS testers need to approve the app on first launch. In-app updates download the latest DMG for a drag-install until Pixel is Developer ID signed.

Pixel checks GitHub Releases shortly after launch and every six hours. When an update exists you can download it from the banner or from **Settings → About → Updates**, then choose when to restart. Windows installer and Linux AppImage builds are wired for in-app updates. macOS automatic install requires a signed and notarized build and is not enabled in this release's code path.

The initial 0.2.0 install has to be downloaded manually. Testers on 0.2.0 or newer receive later releases through the in-app banner instead of needing a new file sent to them.

## Install & run

**Requirements:** Node.js 22 or newer (Node 24 recommended) and pnpm 11.28.5.

```bash
pnpm install
pnpm dev
```

`pnpm dev` starts Vite and launches Electron with hot reload for the UI.

For a production-style local run:

```bash
pnpm build
pnpm start
```

### Build installers

```bash
pnpm dist:mac    # DMG + ZIP, Apple Silicon and Intel
pnpm dist:win    # NSIS installer + ZIP
pnpm dist:linux  # AppImage + tar.gz
```

Packaged apps land in `release/`. `pnpm dist` builds for the current OS. Update metadata (`latest.yml`, `latest-mac.yml`, `latest-linux.yml`) is generated alongside the installers.

Push a tag such as `v0.5.0` to run the [release workflow](.github/workflows/release.yml). It builds all three platforms on GitHub Actions and publishes the installers and update metadata to a GitHub Release. The release job is what feeds Electron's updater.

> **Widevine/Netflix signing:** Mac and Windows release builds are VMP-signed through castLabs' free EVS service. Create the account with `python3 -m castlabs_evs.account signup` (email verification required), then add the repository Actions secrets `EVS_ACCOUNT_NAME` and `EVS_PASSWD`. Tagged builds fail without them by design; non-tag builds skip VMP signing. The workflow verifies the signature after signing. Linux Widevine does not use VMP.

> **Signing:** Community macOS builds are ad-hoc signed, not notarized, and Windows/Linux artifacts are unsigned. Expect Gatekeeper / SmartScreen warnings. To ship signed builds, remove `identity: "-"` from [`electron-builder.yml`](electron-builder.yml), enable macOS hardened runtime, provide the relevant Apple/Microsoft signing credentials, and a future build can make macOS auto-updates available. See the workflow for the current build steps.

## Using Pixel

### The basics

- **Search or enter a URL** from the address bar. Pixel uses DuckDuckGo by default; switch to Google, Brave, Startpage or YouTube in Settings.
- **Open tabs** with the plus button, `Ctrl/⌘ T`, or the address-bar context. Middle-click a link to open it in a background tab. Drag tabs to reorder them; right-click one to pin, mute, duplicate or split it.
- **Split view** shows the focused page on the left and a second tab on the right. Swap or close it from the banner above the pages.
- **Stage** opens the active page in a clean window. Press `F11` for full screen; `Esc` leaves full screen.
- **Studio** opens from the toolbar. Going live starts the overlay timer; the title bar shows a live pill while it runs. Now Playing can follow the tab that's playing audio, and Active audio shows and mutes tabs making sound.
- **Chat** opens the multi-service chat dock from the toolbar or Studio. Use the right-side Chat button again to close it.
- **Creator desk** opens from the notebook button, the menu or `Ctrl/⌘ ⇧ D`. It holds Notes and Workspaces.
- **Capture page** saves and copies the visible page from the toolbar camera, the menu or `Ctrl/⌘ ⇧ E`.
- **Picture in picture** floats the video on the current page. Use the toolbar button or the command palette action; the same action closes the floating player.
- **Accounts** is on the new-tab quick links and in Settings. Manage every service from there.
- **Command palette** opens from the menu or with `Ctrl/⌘ K`.
- **Downloads** are saved to your normal Downloads folder and listed under the menu → Downloads.
- **Settings** holds the search engine, startup behavior, accent color and custom accent, Compact UI, reduce-motion option, Privacy Shield, Accounts and update controls.

### Accounts & sign-ins

Open **Settings → Accounts**, or click **Accounts** on the new tab.

The hub includes Twitch, YouTube, Kick, Google, Discord, X and TikTok. Each service opens its own sign-in page in a tab. After you sign in, Pixel stores that service's session cookies locally, and the session is restored the next time you open Pixel. Cookie changes are flushed shortly after they happen and again when the app quits, so sign-ins do not depend on a perfect shutdown.

- **Twitch** — follows your chat and opens the creator dashboard.
- **YouTube** — signs in with your Google account for YouTube and YouTube Studio.
- **Kick, Google, Discord, X, TikTok** — sign-in links and the relevant dashboard/studio pages.

**Sign out everywhere** clears cookies, site storage and cache without touching history, bookmarks, settings or Studio state. Sign-in is provided by each service; Pixel never proxies your password. Pixel keeps the resulting session locally and does not sync it to a Pixel account.

### Chat dock

Click **Chat** in the toolbar, or **Dock chat** in Studio. Add up to four chats from **Twitch**, **Kick** and **YouTube**:

- **Twitch / Kick** — enter a channel name or paste a channel URL.
- **YouTube** — paste a live video URL or its 11-character video ID. The video's chat must be enabled.

Each chat has its own reload, open-in-tab and remove buttons, and the dock header reloads every chat at once. Chats share the same browser session as your tabs, so signing in under Accounts is enough to send messages. Each service loads its own chat page, so its cookie/consent prompts still apply. Reading generally works without signing in; sending messages uses the service's login.

The dock panel and Studio share the right sidebar; opening one replaces the other rather than squeezing both onto the screen.

### Creator desk

Open the **Desk** from the notebook button or `Ctrl/⌘ ⇧ D`. It has two tabs:

- **Notes** — create and switch between notes that save locally as you type. **Page link** appends the active page as a Markdown link. Select text on a page and click **Capture selection** to quote it into the current note; selection capture reads the active page's main frame, so text inside embedded frames may not be included. **Copy** puts the note title and body on your clipboard.
- **Workspaces** — save the current tabs under a name, then use **Open** to replace the window's tabs with that setup. Pixel saves the current tabs back into the active workspace before switching; if no workspace is active, it keeps a **Previous session** snapshot first. **Update tabs** saves the current tabs into the active workspace.

Workspaces are also available in the command palette. The Creator Desk shares the right sidebar with Studio and Chat, and opening one replaces the others.

### Page capture

Click the camera icon, choose **Capture page** from the File menu, or run **Capture page screenshot** in the command palette (`Ctrl/⌘ ⇧ E`). Pixel saves a PNG of the visible page to **Pictures → Pixel Captures**, or falls back to Downloads and then Pixel's data folder if that location isn't writable, and copies the image to the clipboard. It captures the viewport, not the full scrollable page; protected video can appear black.

### Auto now playing and the audio deck

In **Studio → Now playing**, turn on **Auto now playing**. Pixel reads the media session of the tab that's playing audio and fills Track and Artist, leaving the text fields locked until you switch auto off. The OBS now-playing overlay follows the same state.

**Studio → Active audio** lists the tabs that are playing audio, including tabs muted in Pixel while they keep playing, with the current track/page title and artist. Click a row to switch to that tab, or use its speaker button to mute or unmute it. Audible tabs also show a small speaker in the tab strip. Sites that don't expose media-session metadata still appear in Active audio, but the track name may fall back to the page title.

### Picture-in-picture

The toolbar's picture-in-picture button floats the video on the current page, including video players inside frames. You can also run **Picture in picture** from the command palette. The same action closes the floating player. Sites that disable picture-in-picture cannot be floated.

### Appearance and layout

Settings → Appearance has the four accent presets plus a **Custom accent** colour picker, a **Reduce motion** switch and **Compact UI**. Compact UI shortens the tab bar and toolbar. Pixel's interface is dark-only.

### Command palette

Press `Ctrl/⌘ K` or choose **Command palette** from the menu.

Start typing to filter open tabs, actions, history and bookmarks. You can also type a URL or search phrase; the last result opens the address or searches with your chosen engine. Use `↑`/`↓` to move, `↵` to run, `Esc` to dismiss, and `Tab`/`Shift Tab` to cycle. Closing the palette with `Esc` returns focus to the page (or the new-tab search when a new tab is focused).

Actions include the Studio, chat dock, Creator desk, Stage, picture-in-picture, page capture, auto now playing, Accounts, history, bookmarks, downloads, split view, settings, update checks and tab tools. Saved workspaces appear as their own group. History and bookmark results open in a new tab.

### Alert Studio 2.0

The **Alerts** panel in Studio now includes:

- **Presets** — Follow, Sub, Raid and Gift fill in a sensible eyebrow and message.
- **Alert sound** — Off, Chime, Pop or Riser. Preview auditions the sound in Pixel; the overlay plays it from the Browser Source when the alert appears.
- **Queueing** — burst alerts are queued and shown one at a time instead of replacing the current alert. The queue holds up to 24 pending alerts.
- **Recent alerts** — the last six alerts triggered in this session, whether they came from the Test alert button or the local alert API. Recent alerts are session-only and are not synced or persisted.

### OBS quick start

1. Open **Studio** and copy a Browser Source URL. **All-in-one** is the easiest: it combines the timer, goal, now playing and alerts.
2. In OBS, add a **Browser Source** and paste the URL. Set it to **1920 × 1080** for the bundle.
3. For full-page captures, highlight the page in Pixel and click **Stage**. In OBS add **Window Capture** and choose **Pixel Stage**. Press `F11` to fill the screen.
4. Click **Go live** in Studio. Click **Test alert** to preview the alert widget.

| Overlay                | URL                  | Suggested source size |
| ---------------------- | -------------------- | --------------------- |
| All-in-one bundle      | `/overlay/bundle`    | 1920 × 1080           |
| Stream timer           | `/overlay/timer`     | 320 × 170             |
| Follower goal          | `/overlay/goal`      | 500 × 150             |
| Now playing            | `/overlay/nowplaying`| 500 × 140             |
| Alerts                 | `/overlay/alert`     | 1280 × 720            |

The base URL is shown in Studio and under Settings → Streaming. The server binds only to `127.0.0.1`, starting on port `4780` and trying nearby ports if that one is taken. Keep Pixel running while you use the overlays.

The Studio preview is a stylized mirror of the overlay state. The URLs above are the real browser sources; the bundle is transparent behind the widgets. If you load multiple alert-capable overlay sources, each one will play its own sound — use the bundle as your single audio source or mute the extra source.

### Trigger alerts from a bot or script

Studio's **Test alert** button is handy, but you can also trigger the alert overlay locally:

```bash
curl -X POST http://127.0.0.1:4780/api/alert \
  -H 'Content-Type: application/json' \
  -d '{"eyebrow":"RAID INCOMING","message":"The Pixel crew just arrived!","duration":5000,"sound":"chime"}'
```

`eyebrow`, `message`, `duration` (1.2–15 seconds) and `sound` (`none`, `chime`, `pop`, `riser`) are optional. The request uses the current Studio message/sound when values are omitted. This is intentionally local-only and requires JSON, so a random website cannot trigger it through a simple form post.

## Keyboard shortcuts

| Action                       | macOS             | Windows / Linux       |
| ---------------------------- | ----------------- | --------------------- |
| New tab                      | `⌘ T`             | `Ctrl T`              |
| Focus address bar            | `⌘ L`             | `Ctrl L`              |
| Command palette              | `⌘ K`             | `Ctrl K`              |
| Toggle chat dock             | `⌘ ⇧ K`           | `Ctrl Shift K`        |
| Creator desk                 | `⌘ ⇧ D`           | `Ctrl Shift D`        |
| Capture page                 | `⌘ ⇧ E`           | `Ctrl Shift E`        |
| Close tab                    | `⌘ W`             | `Ctrl W`              |
| Reopen closed tab            | `⌘ ⇧ T`           | `Ctrl Shift T`        |
| Reload / force reload        | `⌘ R` / `⌘ ⇧ R`   | `Ctrl R` / `Ctrl Shift R` |
| Back / forward               | `⌘ [` / `⌘ ]`     | `Alt ←` / `Alt →`     |
| Find in page                 | `⌘ F`             | `Ctrl F`              |
| Bookmark this page           | `⌘ D`             | `Ctrl D`              |
| History                      | `⌘ Y`             | `Ctrl H`              |
| Bookmarks manager            | `⌘ ⇧ O`           | `Ctrl Shift O`        |
| Downloads                    | `⌘ J`             | `Ctrl J`              |
| Open Stage                   | `⌘ ⇧ S`           | `Ctrl Shift S`        |
| Toggle Studio                | `⌘ ⇧ B`           | `Ctrl Shift B`        |
| Settings                     | `⌘ ,`             | `Ctrl ,`              |
| Next / previous tab          | `Ctrl Tab` / `Ctrl ⇧ Tab` | `Ctrl Tab` / `Ctrl Shift Tab` |
| Go to tab 1–8 / last tab     | `⌘ 1`–`⌘ 9`      | `Ctrl 1`–`Ctrl 9`     |
| Zoom in / out / reset        | `⌘ +` / `⌘ -` / `⌘ 0` | `Ctrl +` / `Ctrl -` / `Ctrl 0` |
| Toggle full screen           | `Ctrl ⌘ F`        | `F11`                 |
| Close window                 | `⌘ ⇧ W`           | `Ctrl Shift W`        |

**Stage window:** `F11` enters or leaves full screen (`Ctrl ⌘ F` on macOS), `Esc` leaves full screen, `Ctrl/⌘ W` closes the Stage window and `Ctrl/⌘ R` reloads it.

## Privacy & data

Pixel is local-first.

- **Browser state** (tabs, history, bookmarks, settings, Studio state, download list) is kept in a JSON file inside Electron's user data folder:
  - macOS: `~/Library/Application Support/Pixel/pixel-state.json`
  - Windows: `%APPDATA%/Pixel/pixel-state.json`
  - Linux: `~/.config/Pixel/pixel-state.json`
- **Sessions and sign-ins** live in the same user data folder under Electron's persistent `persist:pixel` session. Cookie changes are flushed after sign-in activity and on quit. Sign out of all sites from **Settings → Accounts**; conversely, **Settings → Privacy → Clear data** removes cookies, site data, cache, history and the downloads list, while keeping downloaded files on disk.
- **Page captures** stay on this computer. They are written to Pictures/Pixel Captures (or the fallback location) and copied to your clipboard; Pixel does not upload them.
- **Privacy Shield** downloads public ads/tracking filter lists on first run and caches the resulting engine locally. It then filters requests on this machine.
- **Permissions** — camera, microphone, geolocation, notifications, clipboard reads and similar requests show a native site prompt. Screen sharing always opens Pixel's picker. Permission choices reset when you quit Pixel.
- **Updates** — Pixel asks GitHub Releases for the latest release at launch and every six hours. It sends no usage analytics, crash reports or account identifiers. The update check can also be triggered manually from **Settings → About → Updates** or the menu.
- **No Pixel account and no telemetry.** Site sign-ins are your sessions with those sites, stored locally on this computer. Pixel does not operate an account system or receive your passwords.
- **External links** — mailto/tel links are handed to the OS after validation. HTTP(S) URLs passed to Pixel on launch, or by a second instance, open in a new tab. Packaged builds declare themselves as HTTP(S) handlers.

## Project layout

```
electron/             Electron main process, preloads and browser session
  main.mjs            Windows, tabs, sessions, menus, downloads, shield, permissions
  update.mjs          GitHub Releases update checks, download/install state
  store.mjs           Local JSON state store
  overlay-server.mjs  Local OBS overlay server + alert API
  overlays/           Transparent timer/goal/now playing/alert widgets
  screen-picker.*     Cross-platform screen share picker
  preload.cjs         Narrow renderer bridge
  webview-preload.cjs Middle-click → new tab
src/                  React + TypeScript browser UI
  App.tsx             Browser state, tabs, split view, menus, Studio wiring
  components/         New tab, toolbar, tabs, Studio, Creator Desk, Chat dock, Accounts, Command palette, Settings, library, updates
  lib/                Navigation, formatting, update/alert helpers and account definitions
  styles.css          Midnight theme and responsive UI
scripts/              Dev launcher, production launcher and icon generator
build/                App icons (generated by scripts/generate-icons.py)
docs/screenshots/     README images
.github/workflows/    CI and multiplatform release packaging
```

Under the hood:

- **castLabs Electron 45.5.0+wvcus / Chromium 156** render tabs and isolated webviews with sandboxing, context isolation and no Node access in remote pages.
- **The UI** is React 19 + TypeScript, bundled by Vite.
- **Ghostery's adblocker engine** handles network filtering, cosmetic filtering and CSP injection.
- **The overlay server** is a tiny Node HTTP server using server-sent events; the browser sources themselves are plain HTML/CSS/JS.
- **electron-updater** reads the generated GitHub update metadata, checks the latest release and drives the in-app update controls. Windows and Linux use its platform installers; macOS checks updates and downloads the matching DMG for a manual drag-install until builds are signed.

## Development notes

- `pnpm icons` regenerates `build/icon.png`, `icon.ico`, `icon.icns` and the Linux icon set. It needs Python 3 with Pillow and numpy; `.icns` generation uses macOS `iconutil`.
- The repo uses pnpm 11's `allowBuilds` setting in `pnpm-workspace.yaml` for the castLabs Electron GitHub dependency; the root `postinstall` downloads its runtime binary. If that download is interrupted, run `node node_modules/electron/install.js`.
- The UI dev server is started by `scripts/dev.mjs`; main-process changes need a restart, renderer changes hot reload.
- No extension API is exposed. Remote pages only get the browser session and Pixel's small webview preload.
- Update checks read `app-update.yml` from the packaged app. That file and the `latest*.yml` files are generated by electron-builder from the GitHub publish config in [`electron-builder.yml`](electron-builder.yml). In development the updater reports itself as unavailable, which is expected.
- A tag push runs the release workflow. A published GitHub Release includes the installers, update metadata and blockmaps required by electron-updater. Do not make the release a draft if you want testers' apps to see it.

## Current limits

Pixel is a focused v0.5.0 release, not a Chromium replacement. A few honest notes:

- **No extensions or Chrome Web Store support.**
- **No built-in password manager or cross-device sync.** Accounts are service sessions stored locally; there is no Pixel cloud account.
- **DRM video needs VMP signing.** Pixel loads Google's Widevine CDM through castLabs ECS; tagged releases are VMP-signed. Development builds not signed through EVS can still use test license servers but may be refused by Netflix and other production services. Netflix gets Pixel's native Electron identity and a Privacy Shield scriptlet exception, but Netflix's license server still decides whether a client may play a title. Linux does not use VMP but still needs a Widevine-capable Linux setup.
- **Sites still own browser compatibility.** Google auth, Facebook sign-in and Netflix use Electron's embedded/native identity; other sites get a Chrome-shaped identity. These platforms use private risk checks, so a site can still reject Pixel or ask for another browser. Sessions that a service stamps with an expiry do persist locally; purely session-scoped cookies follow the site's own rules.
- **The chat dock holds up to four chats.** Twitch and Kick accept channel names; YouTube needs a live video URL or ID with chat enabled. Each chat loads the service's own page, so its login and consent rules still apply.
- **Picture-in-picture depends on the site.** Players that disable it, or hide video somewhere Pixel cannot reach, cannot be floated.
- **Now playing and alerts are still local.** Auto now playing uses each site's Media Session metadata from tabs in Pixel; sites that don't publish it may fall back to the page title, and there is no Spotify/YouTube API connector. Alerts can be triggered from Studio or the local API and now queue, sound and show a recent feed, but Pixel is not subscribed to Twitch/YouTube/Kick platform events.
- **The Creator Desk is local, not a cloud workspace.** Notes and workspaces live in Pixel's local state. Workspaces restore saved URLs, pinned/muted state, the active tab and split view, but pages reload; in-page forms and scroll positions are not preserved. Limits: 100 notes and 40 workspaces, with up to 60 saved pages per workspace.
- **Page capture is the visible viewport.** It saves the visible area, may render protected video as black, and uses Pictures, Downloads or Pixel's data folder depending on which is writable.
- **The audio deck only sees media in tabs Pixel can hear.** Tabs that are playing audio appear with a quick mute; system-wide audio and sites that deliberately hide media from the page are outside its view.
- **macOS automatic updates need signing.** Current Mac test builds are ad-hoc signed, not notarized, and use a direct DMG download with manual drag-install. Windows NSIS installers and Linux AppImages are set up for in-app updates. Portable ZIP/tar.gz builds are manual.
- **System audio capture** while screen sharing is only available through Electron's Windows loopback path. Video screen-sharing works on all three platforms; on macOS/Linux the shared stream is video-only.
- **Builds are unsigned/not notarized** by default. Gatekeeper and SmartScreen will complain until you sign them.
- **Overlays and Stage need Pixel running.** The overlay server is part of the app, not a cloud service.
- **Single browser window.** Tabs and split view live in one window.

If you want to take it further, the natural next steps are platform event alerts, extension support via Electron's Chrome extension APIs, more theme options, full-page capture, and signed/notarized Mac releases that enable fully automatic macOS updates.

## Credits

Pixel's own code is MIT licensed. The packaged runtime is castLabs' MIT-licensed Electron for Content Security and downloads Google's proprietary Widevine CDM on demand.

Pixel stands on the shoulders of open-source work:

- **castLabs Electron for Content Security** and **Chromium** for the browser runtime, with **Google Widevine** delivered through Chromium's component updater.
- **React**, **Vite** and **TypeScript** for the UI toolchain.
- **Lucide** for the icon set.
- **Ghostery's adblocker** (`@ghostery/adblocker-electron`) for the privacy shield engine and prebuilt filter lists.
- **electron-updater** for the update feed and in-app update controls.
- **Fontsource** for self-hosted **Inter** and **Space Grotesk** (SIL Open Font License).

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for license details. The Pixel application code is [MIT licensed](LICENSE).

---

**Free forever.** Built for people who go live.
