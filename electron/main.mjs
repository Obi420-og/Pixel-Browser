import {
  app,
  BrowserWindow,
  Menu,
  session,
  shell,
  ipcMain,
  clipboard,
  ClipboardItem,
  dialog,
  nativeTheme,
  desktopCapturer,
  components,
  webContents,
} from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { PixelStore } from './store.mjs';
import { startOverlayServer } from './overlay-server.mjs';
import { normalizeStudio } from './defaults.mjs';
import {
  initUpdater,
  getUpdateState,
  checkForUpdates,
  downloadUpdate,
  installUpdate,
  openUpdateRelease,
  disposeUpdater,
} from './update.mjs';


const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isMac = process.platform === 'darwin';
const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL || '';
const WEBVIEW_PRELOAD = path.join(__dirname, 'webview-preload.cjs');
const STAGE_PRELOAD = path.join(__dirname, 'stage-preload.cjs');
const PICKER_PRELOAD = path.join(__dirname, 'screen-picker-preload.cjs');
const RENDERER_INDEX = path.join(__dirname, '..', 'dist', 'renderer', 'index.html');

const BROWSE_PARTITION = 'persist:pixel';
const APP_NAME = 'Pixel';

const SEARCH_ENGINES = {
  duckduckgo: 'https://duckduckgo.com/?q=',
  google: 'https://www.google.com/search?q=',
  brave: 'https://search.brave.com/search?q=',
  startpage: 'https://www.startpage.com/sp/search?query=',
  youtube: 'https://www.youtube.com/results?search_query=',
};

const ALWAYS_ALLOWED_PERMISSIONS = new Set([
  'automatic-fullscreen',
  'background-sync',
  'clipboard-sanitized-write',
  'fullscreen',
  'mediaKeySystem',
  'persistent-storage',
  'screen-wake-lock',
  'speaker-selection',
  'storage-access',
  'system-wake-lock',
  'top-level-storage-access',
]);

const PROMPTABLE_PERMISSIONS = new Set([
  'clipboard-read',
  'geolocation',
  'media',
  'midiSysex',
  'notifications',
  'pointerLock',
  'window-management',
]);

const PERMISSION_LABELS = {
  'clipboard-read': 'read your clipboard',
  geolocation: 'know your location',
  media: 'use your camera or microphone',
  midiSysex: 'connect to MIDI devices',
  notifications: 'send you notifications',
  pointerLock: 'capture your mouse pointer',
  'window-management': 'manage windows on your screen',
};

const POPUP_ACTIONS = new Set([
  'back',
  'forward',
  'reload',
  'force-reload',
  'zoom-in',
  'zoom-out',
  'zoom-reset',
  'toggle-fullscreen',
]);

let mainWindow = null;
let stageWindow = null;
let pixelSession = null;
let store = null;
let overlay = null;
let pickerSession = null;
let appIsQuitting = false;
let startupInProgress = false;
let quitFlushStarted = false;
let rendererReady = false;
let appIconPath = '';
let downloads = [];
let pendingNewTabs = [];
const permissionCache = new Map();

const shield = {
  blocker: null,
  ready: false,
  enabled: true,
  blocked: 0,
  error: null,
};

// Allow development and automated tests to keep all browser state inside a known folder.
if (process.env.PIXEL_USER_DATA_DIR) {
  try {
    fs.mkdirSync(process.env.PIXEL_USER_DATA_DIR, { recursive: true });
    app.setPath('userData', process.env.PIXEL_USER_DATA_DIR);
    app.setPath('sessionData', process.env.PIXEL_USER_DATA_DIR);
  } catch (error) {
    console.error('[pixel] Could not set userData directory:', error.message);
  }
}

app.setName(APP_NAME);

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function searchUrl(query) {
  const engine = store?.data?.settings?.searchEngine || 'duckduckgo';
  return `${SEARCH_ENGINES[engine] || SEARCH_ENGINES.duckduckgo}${encodeURIComponent(query)}`;
}

function platformUserAgentToken() {
  return process.platform === 'darwin'
    ? 'Macintosh; Intel Mac OS X 10_15_7'
    : process.platform === 'win32'
      ? 'Windows NT 10.0; Win64; x64'
      : 'X11; Linux x86_64';
}

// Google's sign-in risk check rejects a Chrome-shaped Electron UA that has no
// matching client-hint identity. Electron's own embedded identity (without the
// Pixel app token) is the tested path through that flow. Facebook/Meta login
// has the same "not approved browser" problem, so it gets that identity too.
// Everything else keeps a Chrome-shaped UA for broad site compatibility.
const GOOGLE_AUTH_HOST_RE = /^accounts\.(?:google\.[a-z.]+|youtube\.com)$/i;
const EMBEDDED_IDENTITY_DOMAINS = ['facebook.com', 'facebook.net'];
// DRM services can reject a spoofed Chrome UA even when Widevine and VMP are
// otherwise healthy. Netflix specifically expects the runtime's native
// Electron identity for its site and CDN hosts, so keep those on the default
// Electron UA instead of the site-wide Chrome-shaped one.
const DRM_IDENTITY_DOMAINS = [
  'netflix.com',
  'netflix.net',
  'nflxext.com',
  'nflximg.net',
  'nflxso.net',
  'nflxvideo.net',
];
const DEFAULT_ELECTRON_USER_AGENT = app.userAgentFallback;

function isEmbeddedIdentityHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (GOOGLE_AUTH_HOST_RE.test(host)) return true;
  return EMBEDDED_IDENTITY_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function isDrmIdentityHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  return DRM_IDENTITY_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function isRuntimeIdentityHost(hostname) {
  return isEmbeddedIdentityHost(hostname) || isDrmIdentityHost(hostname);
}

function browserUserAgent() {
  // Chrome's reduced UA always reports <major>.0.0.0; the full Chromium patch
  // version is an unusual value that some browser checks reject.
  const major = String(process.versions.chrome || '').split('.')[0];
  return `Mozilla/5.0 (${platformUserAgentToken()}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
}

function embeddedIdentityUserAgent() {
  const electronVersion = String(process.versions.electron || '').replace(/\+.*$/, '');
  const electronToken = electronVersion ? `Electron/${electronVersion} ` : '';
  return `Mozilla/5.0 (${platformUserAgentToken()}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome} ${electronToken}Safari/537.36`;
}

function usesEmbeddedIdentity(rawUrl) {
  try {
    return isEmbeddedIdentityHost(new URL(rawUrl).hostname);
  } catch {
    return false;
  }
}

function usesRuntimeIdentity(rawUrl) {
  try {
    return isRuntimeIdentityHost(new URL(rawUrl).hostname);
  } catch {
    return false;
  }
}

function userAgentForUrl(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname;
    if (isDrmIdentityHost(host)) return DEFAULT_ELECTRON_USER_AGENT;
    if (isEmbeddedIdentityHost(host)) return embeddedIdentityUserAgent();
  } catch {
    // Fall through to the normal browser UA.
  }
  return browserUserAgent();
}

app.userAgentFallback = browserUserAgent();

// castLabs' Electron gets Google's Widevine CDM from Chromium's component
// updater. A first install can take a while, so wait for it (with a cap) and
// show a setup window instead of opening the browser before DRM is usable.
const WIDEVINE_WAIT_MS = 60000;
let widevineSettled = false;

function startWidevine() {
  if (!components) {
    widevineSettled = true;
    console.warn('[pixel] This Electron build has no Widevine component API.');
    return Promise.resolve();
  }
  const ready = components.whenReady().then(
    () => {
      widevineSettled = true;
      try {
        const status = components.status();
        console.log('[pixel] Widevine ready:', JSON.stringify(status));
      } catch {
        console.log('[pixel] Widevine ready');
      }
    },
    (error) => {
      widevineSettled = true;
      console.warn('[pixel] Widevine unavailable:', error?.message || error);
    },
  );
  return Promise.race([
    ready,
    new Promise((resolve) => {
      setTimeout(resolve, WIDEVINE_WAIT_MS);
    }),
  ]);
}

function createWidevineSplash() {
  const splash = new BrowserWindow({
    width: 470,
    height: 310,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    backgroundColor: '#080810',
    title: 'Pixel',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  splash.setMenuBarVisibility(false);
  splash.loadFile(path.join(__dirname, 'splash.html')).catch((error) => {
    console.warn('[pixel] Could not load Widevine setup window:', error?.message || error);
    if (!splash.isDestroyed()) splash.close();
  });
  splash.once('ready-to-show', () => {
    if (!splash.isDestroyed()) splash.show();
  });
  return splash;
}

function syncEmbeddedIdentity(contents, rawUrl) {
  if (!contents || contents.isDestroyed() || !isHttpUrl(rawUrl)) return;
  const next = userAgentForUrl(rawUrl);
  if (contents.getUserAgent() !== next) contents.setUserAgent(next);
}

function wireEmbeddedIdentity(contents) {
  contents.on('did-start-navigation', (details) => {
    if (!details.isMainFrame || details.isSameDocument) return;
    syncEmbeddedIdentity(contents, details.url);
  });
  contents.on('will-redirect', (details) => {
    if (!details.isMainFrame) return;
    syncEmbeddedIdentity(contents, details.url);
  });
}

function originLabel(rawUrl) {
  try {
    const url = new URL(rawUrl);
    return url.hostname.replace(/^www\./, '') || 'This site';
  } catch {
    return 'This site';
  }
}

function windowForWebContents(webContents) {
  try {
    if (webContents?.hostWebContents) {
      const hostWindow = BrowserWindow.fromWebContents(webContents.hostWebContents);
      if (hostWindow) return hostWindow;
    }
    const ownWindow = webContents ? BrowserWindow.fromWebContents(webContents) : null;
    if (ownWindow) return ownWindow;
  } catch {
    // Ignore and fall back.
  }
  return BrowserWindow.getFocusedWindow() || mainWindow || stageWindow || undefined;
}

// ---------------------------------------------------------------------------
// State & persistence
// ---------------------------------------------------------------------------

function loadStore() {
  store = new PixelStore(path.join(app.getPath('userData'), 'pixel-state.json'));
  downloads = store.data.downloads;
  let dirty = false;
  downloads = downloads.map((download) => {
    if (download.state === 'progressing') {
      dirty = true;
      return { ...download, state: 'interrupted' };
    }
    return download;
  });
  if (dirty) {
    store.data.downloads = downloads;
    store.save();
  }
  shield.enabled = store.data.settings.shieldEnabled !== false;
  pauseLiveSession();
}

function pauseLiveSession() {
  const live = store?.data?.studio?.live;
  if (!live?.running) return;
  const elapsed =
    Math.max(0, Number(live.accumulatedMs) || 0) +
    Math.max(0, Date.now() - Number(live.startedAt || Date.now()));
  store.data.studio.live = { running: false, startedAt: null, accumulatedMs: elapsed };
  store.save();
}

// ---------------------------------------------------------------------------
// Session: identity, permissions, downloads, shield
// ---------------------------------------------------------------------------

function permissionKey(origin, permission) {
  return `${permission}|${origin}`;
}

function permissionDescription(permission, details) {
  if (permission === 'media') {
    const types = Array.isArray(details?.mediaTypes) ? details.mediaTypes : [];
    if (types.length === 1 && types[0] === 'audio') return 'use your microphone';
    if (types.length === 1 && types[0] === 'video') return 'use your camera';
    return 'use your camera and microphone';
  }
  return PERMISSION_LABELS[permission] || 'access a browser feature';
}

async function askPermission(webContents, permission, details) {
  const requestingUrl = details?.requestingUrl || details?.securityOrigin || '';
  const origin = originLabel(requestingUrl);
  const key = permissionKey(origin, permission);
  if (permissionCache.has(key)) return permissionCache.get(key);

  const parent = windowForWebContents(webContents);
  const description = permissionDescription(permission, details);
  const options = {
    type: 'question',
    title: 'Allow site permission?',
    message: `${origin} wants to ${description}.`,
    detail: 'Pixel remembers this choice until you quit. You can change it by restarting the app.',
    buttons: ['Allow', 'Block'],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  };
  const response = parent
    ? await dialog.showMessageBox(parent, options)
    : await dialog.showMessageBox(options);
  const allowed = response.response === 0;
  permissionCache.set(key, allowed);
  return allowed;
}

function setupSession() {
  pixelSession = session.fromPartition(BROWSE_PARTITION);
  session.defaultSession.setUserAgent(browserUserAgent());
  pixelSession.setUserAgent(browserUserAgent());

  // Keep the wire identity in step with the page identity. Google auth and
  // Facebook/Meta sign-in pages use the stripped Electron identity; Netflix
  // keeps the runtime's native Electron UA for DRM; every other host gets the
  // Chrome-shaped UA. One webRequest listener per session is the limit;
  // Pixel does not otherwise use this event.
  pixelSession.webRequest.onBeforeSendHeaders((details, callback) => {
    const next = userAgentForUrl(details.url);
    const headers = details.requestHeaders;
    let replaced = false;
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase() === 'user-agent') {
        headers[key] = next;
        replaced = true;
      }
    }
    if (!replaced) headers['User-Agent'] = next;
    callback({ requestHeaders: headers });
  });

  // Sign-in cookies need to be durable without waiting for a perfect shutdown.
  // Flush shortly after changes so Twitch/YouTube/Kick sessions survive crashes,
  // forced quits and app updates too.
  let cookieFlushTimer = null;
  pixelSession.cookies.on('changed', () => {
    if (cookieFlushTimer) clearTimeout(cookieFlushTimer);
    cookieFlushTimer = setTimeout(() => {
      cookieFlushTimer = null;
      pixelSession?.cookies.flushStore().catch(() => {});
    }, 500);
  });
  if (process.env.PIXEL_DOWNLOADS_DIR) {
    try {
      fs.mkdirSync(process.env.PIXEL_DOWNLOADS_DIR, { recursive: true });
      pixelSession.setDownloadPath(process.env.PIXEL_DOWNLOADS_DIR);
    } catch (error) {
      console.error('[pixel] Could not set download directory:', error.message);
    }
  }

  try {
    const preferred = ['en-US'];
    const available = pixelSession.availableSpellCheckerLanguages || [];
    if (available.includes('en-US')) pixelSession.setSpellCheckerLanguages(preferred);
  } catch {
    // Spellchecker dictionaries are optional.
  }

  pixelSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    if (ALWAYS_ALLOWED_PERMISSIONS.has(permission)) return true;
    if (!PROMPTABLE_PERMISSIONS.has(permission)) return false;
    return permissionCache.get(permissionKey(originLabel(requestingOrigin), permission)) === true;
  });

  pixelSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    if (ALWAYS_ALLOWED_PERMISSIONS.has(permission)) return callback(true);
    // Screen sharing has its own explicit picker window. That picker is the consent step.
    if (permission === 'display-capture') return callback(true);
    if (!PROMPTABLE_PERMISSIONS.has(permission)) return callback(false);

    askPermission(webContents, permission, details)
      .then((allowed) => callback(allowed))
      .catch(() => callback(false));
  });

  pixelSession.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      const source = await chooseScreenSource(request);
      if (!source) {
        callback(null);
        return;
      }
      const streams = { video: source };
      if (request.audioRequested && process.platform === 'win32') streams.audio = 'loopback';
      callback(streams);
    } catch (error) {
      console.error('[pixel] Screen share failed:', error);
      callback(null);
    }
  });

  pixelSession.on('will-download', (_event, item) => {
    const id = randomUUID();
    const downloadDirectory = process.env.PIXEL_DOWNLOADS_DIR || app.getPath('downloads');
    let savePath = '';
    try {
      fs.mkdirSync(downloadDirectory, { recursive: true });
      const filename = sanitizeDownloadFilename(item.getFilename());
      savePath = uniqueDownloadPath(downloadDirectory, filename);
      item.setSavePath(savePath);
    } catch (error) {
      console.error('[pixel] Could not prepare download path:', error.message);
    }

    const record = {
      id,
      filename: savePath ? path.basename(savePath) : sanitizeDownloadFilename(item.getFilename()),
      url: item.getURL(),
      path: savePath || item.getSavePath() || '',
      state: 'progressing',
      receivedBytes: 0,
      totalBytes: item.getTotalBytes(),
      startedAt: Date.now(),
    };

    downloads = [record, ...downloads].slice(0, 100);
    store.data.downloads = downloads;
    broadcastDownloads();

    let lastBroadcast = 0;
    item.on('updated', () => {
      record.receivedBytes = item.getReceivedBytes();
      record.totalBytes = item.getTotalBytes();
      if (!record.path) record.path = item.getSavePath() || '';
      const now = Date.now();
      if (now - lastBroadcast > 450) {
        lastBroadcast = now;
        broadcastDownloads();
      }
    });

    item.once('done', (_downloadEvent, state) => {
      record.receivedBytes = item.getReceivedBytes();
      record.totalBytes = item.getTotalBytes();
      record.path = item.getSavePath() || record.path;
      if (record.path) record.filename = path.basename(record.path);
      record.state = state === 'completed' ? 'completed' : state === 'cancelled' ? 'cancelled' : 'interrupted';
      store.data.downloads = downloads;
      store.save();
      broadcastDownloads();
    });
  });
}

function sanitizeDownloadFilename(rawName) {
  let name = path.basename(String(rawName || 'download'));
  name = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim();
  if (!name || name === '.' || name === '..') name = 'download';
  if (name.length > 180) {
    const extension = path.extname(name).slice(0, 16);
    name = `${name.slice(0, 180 - extension.length)}${extension}`;
  }
  return name;
}

function uniqueDownloadPath(directory, filename) {
  const extension = path.extname(filename);
  const stem = filename.slice(0, filename.length - extension.length) || 'download';
  let candidate = path.join(directory, filename);
  let counter = 1;
  while (fs.existsSync(candidate) && counter < 10000) {
    candidate = path.join(directory, `${stem} (${counter})${extension}`);
    counter += 1;
  }
  return candidate;
}

function broadcastDownloads() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('downloads:changed', downloads);
  }
}

// ---------------------------------------------------------------------------
// Privacy shield (Ghostery / uBlock-compatible filter engine)
// ---------------------------------------------------------------------------

// Some streaming players break when uBlock-style scriptlets instrument their
// page JavaScript. Netflix's ad-tier scriptlets currently cause its React app
// to recurse until it throws NSES-UHX. Keep network tracker blocking, but skip
// cosmetic/scriptlet injection on the affected site.
const SHIELD_SCRIPTLET_EXEMPT_HOSTS = new Set(['netflix.com']);
function isShieldScriptletExempt(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return [...SHIELD_SCRIPTLET_EXEMPT_HOSTS].some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

async function setupShield() {
  try {
    const { ElectronBlocker } = await import('@ghostery/adblocker-electron');
    const cachePath = path.join(app.getPath('userData'), 'shield-engine.bin');
    const caching = {
      path: cachePath,
      read: fs.promises.readFile,
      write: fs.promises.writeFile,
    };

    let blocker;
    try {
      blocker = await ElectronBlocker.fromPrebuiltAdsAndTracking(globalThis.fetch, caching);
    } catch (cacheError) {
      console.warn('[pixel] Using fresh shield lists:', cacheError.message);
      blocker = await ElectronBlocker.fromPrebuiltAdsAndTracking(globalThis.fetch);
    }

    blocker.on('request-blocked', () => {
      shield.blocked += 1;
    });

    const injectCosmetics = blocker.onInjectCosmeticFilters;
    blocker.onInjectCosmeticFilters = async (event, url, msg) => {
      if (isShieldScriptletExempt(url)) return;
      return injectCosmetics(event, url, msg);
    };

    shield.blocker = blocker;
    shield.ready = true;
    shield.error = null;

    if (shield.enabled && !blocker.isBlockingEnabled(pixelSession)) {
      blocker.enableBlockingInSession(pixelSession);
    }
    console.log('[pixel] Privacy shield is ready.');
  } catch (error) {
    shield.ready = false;
    shield.error = error.message;
    console.error('[pixel] Privacy shield could not load:', error.message);
  }
}

function shieldStats() {
  return {
    enabled: shield.enabled,
    ready: shield.ready,
    blocked: shield.blocked,
    error: shield.error,
  };
}

function setShieldEnabled(enabled) {
  shield.enabled = Boolean(enabled);
  store.data.settings = { ...store.data.settings, shieldEnabled: shield.enabled };
  store.save();

  if (shield.blocker) {
    try {
      if (shield.enabled) {
        if (!shield.blocker.isBlockingEnabled(pixelSession)) {
          shield.blocker.enableBlockingInSession(pixelSession);
        }
      } else if (shield.blocker.isBlockingEnabled(pixelSession)) {
        shield.blocker.disableBlockingInSession(pixelSession);
      }
    } catch (error) {
      shield.error = error.message;
      console.error('[pixel] Could not toggle shield:', error.message);
    }
  }
  return shieldStats();
}

// ---------------------------------------------------------------------------
// Screen-share picker
// ---------------------------------------------------------------------------

function closePicker(sessionToClose, result) {
  if (!sessionToClose || sessionToClose.closing) return;
  sessionToClose.closing = true;
  if (pickerSession === sessionToClose) pickerSession = null;
  if (sessionToClose.window && !sessionToClose.window.isDestroyed()) {
    sessionToClose.window.destroy();
  }
  sessionToClose.resolve(result);
}

function chooseScreenSource() {
  if (pickerSession) closePicker(pickerSession, null);

  return new Promise((resolve) => {
    const parent = BrowserWindow.getFocusedWindow() || mainWindow || stageWindow || undefined;
    const picker = new BrowserWindow({
      width: 880,
      height: 640,
      minWidth: 680,
      minHeight: 500,
      parent: parent || undefined,
      modal: Boolean(parent),
      show: false,
      title: 'Share your screen',
      backgroundColor: '#09090f',
      autoHideMenuBar: true,
      webPreferences: {
        preload: PICKER_PRELOAD,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    const sessionToClose = {
      window: picker,
      request: null,
      sources: [],
      resolve,
      closing: false,
    };
    pickerSession = sessionToClose;

    picker.on('closed', () => {
      if (sessionToClose.closing) return;
      sessionToClose.closing = true;
      if (pickerSession === sessionToClose) pickerSession = null;
      resolve(null);
    });

    picker.once('ready-to-show', () => {
      if (!picker.isDestroyed()) picker.show();
    });

    picker.loadFile(path.join(__dirname, 'screen-picker.html')).catch((error) => {
      console.error('[pixel] Could not open screen picker:', error.message);
      closePicker(sessionToClose, null);
    });
  });
}

function setupScreenPickerIpc() {
  ipcMain.handle('picker:get-sources', async (event) => {
    if (!pickerSession || event.sender !== pickerSession.window.webContents) {
      return { sources: [] };
    }
    try {
      const selfWindowId = pickerSession.window.getMediaSourceId();
      const sources = await desktopCapturer.getSources({
        types: ['screen', 'window'],
        thumbnailSize: { width: 512, height: 288 },
        fetchWindowIcons: true,
      });
      const usable = sources.filter((source) => source.id !== selfWindowId);
      pickerSession.sources = usable;
      return {
        sources: usable.map((source) => ({
          id: source.id,
          name: source.name,
          type: source.id.startsWith('screen:') ? 'screen' : 'window',
          thumbnail: source.thumbnail.toDataURL(),
          icon: source.appIcon && !source.appIcon.isEmpty() ? source.appIcon.toDataURL() : null,
        })),
      };
    } catch (error) {
      return { sources: [], error: error.message };
    }
  });

  ipcMain.on('picker:select', (event, sourceId) => {
    if (!pickerSession || event.sender !== pickerSession.window.webContents) return;
    const source = pickerSession.sources.find((candidate) => candidate.id === sourceId);
    if (!source) return;
    closePicker(pickerSession, source);
  });

  ipcMain.on('picker:cancel', (event) => {
    if (!pickerSession || event.sender !== pickerSession.window.webContents) return;
    closePicker(pickerSession, null);
  });
}

// ---------------------------------------------------------------------------
// Browser windows
// ---------------------------------------------------------------------------

function sendNewTabRequest(url, activate = true) {
  if (!isHttpUrl(url)) return;
  if (!mainWindow || mainWindow.isDestroyed()) {
    pendingNewTabs.push({ url, activate });
    focusMainWindow();
    return;
  }

  if (!rendererReady || mainWindow.webContents.isLoadingMainFrame()) {
    pendingNewTabs.push({ url, activate });
    return;
  }

  if (activate) focusMainWindow();
  mainWindow.webContents.send('browser:new-tab', { url, activate });
}

function flushPendingNewTabs() {
  if (!rendererReady || !mainWindow || mainWindow.isDestroyed()) return;
  const queue = pendingNewTabs;
  pendingNewTabs = [];
  for (const request of queue) {
    mainWindow.webContents.send('browser:new-tab', request);
  }
}

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    // While Widevine setup is still running, the initial window is deliberately
    // held back. URL requests are queued and flushed once it opens.
    if (startupInProgress) return;
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function popupDimensions(features) {
  let width = 560;
  let height = 700;
  for (const part of String(features || '').split(',')) {
    const [rawKey, rawValue] = part.trim().split('=');
    const key = rawKey?.trim().toLowerCase();
    const value = Number(rawValue?.trim());
    if (!Number.isFinite(value)) continue;
    if (key === 'width') width = Math.min(1280, Math.max(360, value));
    if (key === 'height') height = Math.min(1000, Math.max(320, value));
  }
  return { width, height };
}

function browserPopupHints(details) {
  if (details.disposition !== 'new-window') return false;
  return /(?:^|,)\s*(?:width|height|popup)\s*=/i.test(details.features || '') || Boolean(details.frameName);
}

function handleWindowOpen(webContents, details) {
  const url = details.url;

  if (!isHttpUrl(url)) {
    if (/^(mailto|tel):/i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  }

  if (browserPopupHints(details)) {
    const dimensions = popupDimensions(details.features);
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        width: dimensions.width,
        height: dimensions.height,
        minWidth: 360,
        minHeight: 320,
        autoHideMenuBar: true,
        backgroundColor: '#0b0b12',
        title: 'Pixel',
        webPreferences: {
          partition: BROWSE_PARTITION,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          webSecurity: true,
        },
      },
    };
  }

  sendNewTabRequest(url, details.disposition !== 'background-tab');
  return { action: 'deny' };
}

function buildContextMenu(contents, window, params) {
  const template = [];

  if (params.linkURL) {
    template.push(
      {
        label: 'Open Link in New Tab',
        click: () => sendNewTabRequest(params.linkURL, true),
      },
      {
        label: 'Open Link in Background Tab',
        click: () => sendNewTabRequest(params.linkURL, false),
      },
      {
        label: 'Copy Link Address',
        click: () => clipboard.writeText(params.linkURL),
      },
      {
        label: 'Save Link As…',
        click: () => contents.downloadURL(params.linkURL),
      },
      { type: 'separator' },
    );
  }

  if (params.mediaType === 'image' && params.srcURL) {
    template.push(
      {
        label: 'Save Image As…',
        click: () => contents.downloadURL(params.srcURL),
      },
      {
        label: 'Copy Image Address',
        click: () => clipboard.writeText(params.srcURL),
      },
      {
        label: 'Open Image in New Tab',
        click: () => sendNewTabRequest(params.srcURL, false),
      },
      { type: 'separator' },
    );
  }

  if (params.isEditable) {
    template.push(
      { role: 'undo' },
      { role: 'redo' },
      { type: 'separator' },
      { role: 'cut' },
      { role: 'copy' },
      { role: 'paste' },
      { role: 'pasteAndMatchStyle' },
      { role: 'selectAll' },
      { type: 'separator' },
    );
  } else if (params.selectionText) {
    const clipped =
      params.selectionText.length > 32 ? `${params.selectionText.slice(0, 32)}…` : params.selectionText;
    template.push(
      { label: 'Copy', click: () => clipboard.writeText(params.selectionText) },
      {
        label: `Search the web for “${clipped.replace(/\s+/g, ' ')}”`,
        click: () => sendNewTabRequest(searchUrl(params.selectionText), true),
      },
      { type: 'separator' },
    );
  }

  template.push(
    {
      label: 'Back',
      enabled: contents.navigationHistory.canGoBack(),
      click: () => contents.navigationHistory.goBack(),
    },
    {
      label: 'Forward',
      enabled: contents.navigationHistory.canGoForward(),
      click: () => contents.navigationHistory.goForward(),
    },
    {
      label: 'Reload',
      click: () => contents.reload(),
    },
    { type: 'separator' },
    { role: 'copy' },
    { type: 'separator' },
    {
      label: 'Inspect Element',
      click: () => {
        contents.inspectElement(params.x, params.y);
      },
    },
  );

  const menu = Menu.buildFromTemplate(template);
  menu.popup({ window });
}

function attachGuestWebContents(contents) {
  contents.setWindowOpenHandler((details) => handleWindowOpen(contents, details));
  wireEmbeddedIdentity(contents);

  contents.on('did-create-window', (childWindow, details) => {
    childWindow.setMenuBarVisibility(false);
    const childContents = childWindow.webContents;
    wireEmbeddedIdentity(childContents);
    const childUrl = details?.url || childContents.getURL();
    syncEmbeddedIdentity(childContents, childUrl);
    let authReloaded = false;
    childContents.on('did-finish-load', () => {
      if (authReloaded || childContents.isDestroyed()) return;
      const current = childContents.getURL();
      if (!usesEmbeddedIdentity(current)) return;
      // A window.open child's first navigation ignores setUserAgent(). Reload
      // once through loadURL so its JavaScript sees the same embedded identity
      // as its request headers; window.opener stays intact for OAuth callbacks.
      authReloaded = true;
      childContents.loadURL(current, { userAgent: embeddedIdentityUserAgent() }).catch(() => {});
    });
    childContents.setWindowOpenHandler((details) => handleWindowOpen(childContents, details));
    childContents.on('context-menu', (_event, params) => {
      buildContextMenu(childContents, childWindow, params);
    });
  });

  contents.on('context-menu', (_event, params) => {
    const window = windowForWebContents(contents) || mainWindow;
    if (window) buildContextMenu(contents, window, params);
  });

  contents.on('will-navigate', (event, url) => {
    if (!isHttpUrl(url)) {
      event.preventDefault();
      if (/^(mailto|tel):/i.test(url)) shell.openExternal(url).catch(() => {});
    }
  });
}

function configureMainWebContents(window) {
  const contents = window.webContents;

  contents.setWindowOpenHandler((details) => {
    if (isHttpUrl(details.url)) {
      sendNewTabRequest(details.url, true);
    } else if (/^(mailto|tel):/i.test(details.url)) {
      shell.openExternal(details.url).catch(() => {});
    }
    return { action: 'deny' };
  });

  contents.on('will-navigate', (event, url) => {
    const allowed = DEV_SERVER_URL
      ? url.startsWith(new URL(DEV_SERVER_URL).origin)
      : url.startsWith('file://');
    if (!allowed) {
      event.preventDefault();
      if (isHttpUrl(url)) sendNewTabRequest(url, true);
      else if (/^(mailto|tel):/i.test(url)) shell.openExternal(url).catch(() => {});
    }
  });

  contents.on('will-attach-webview', (event, webPreferences, params) => {
    if (!isHttpUrl(params.src)) {
      event.preventDefault();
      return;
    }

    // Remote pages never receive Node access. All webviews share Pixel's persistent
    // browser session, preload and sandbox.
    delete webPreferences.preload;
    webPreferences.preload = WEBVIEW_PRELOAD;
    webPreferences.nodeIntegration = false;
    webPreferences.nodeIntegrationInSubFrames = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    webPreferences.webSecurity = true;
    webPreferences.allowRunningInsecureContent = false;
    webPreferences.partition = BROWSE_PARTITION;
    webPreferences.spellcheck = true;
    params.partition = BROWSE_PARTITION;
    // This attribute is applied to the guest before its first request, which
    // matters for sign-in pages and DRM hosts that reject a Chrome-shaped UA.
    // Ordinary tabs inherit the session's Chrome UA, and leaving the attribute
    // unset avoids leaking it into OAuth popups opened by those pages.
    if (usesRuntimeIdentity(params.src)) params.useragent = userAgentForUrl(params.src);
  });

  contents.on('did-attach-webview', (_event, guestContents) => {
    attachGuestWebContents(guestContents);
  });

  contents.on('did-start-loading', () => {
    rendererReady = false;
  });
}

function createMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    focusMainWindow();
    return mainWindow;
  }

  const window = new BrowserWindow({
    width: 1460,
    height: 930,
    minWidth: 1040,
    minHeight: 680,
    show: false,
    backgroundColor: '#09090f',
    title: APP_NAME,
    icon: appIconPath || undefined,
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    titleBarOverlay: isMac
      ? undefined
      : {
          color: '#090910',
          symbolColor: '#d9d6f1',
          height: 42,
        },
    trafficLightPosition: isMac ? { x: 18, y: 13 } : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      spellcheck: true,
    },
  });

  mainWindow = window;
  rendererReady = false;
  window.setMenuBarVisibility(false);
  configureMainWebContents(window);

  window.once('ready-to-show', () => {
    if (window.isDestroyed()) return;
    window.show();
    if (DEV_SERVER_URL) window.webContents.focus();
  });

  window.on('closed', () => {
    if (mainWindow === window) {
      mainWindow = null;
      rendererReady = false;
    }
  });

  if (DEV_SERVER_URL) {
    window.loadURL(DEV_SERVER_URL).catch((error) => {
      console.error('[pixel] Could not load dev UI:', error.message);
    });
  } else {
    window.loadFile(RENDERER_INDEX).catch((error) => {
      console.error('[pixel] Could not load UI:', error.message);
    });
  }

  return window;
}

// ---------------------------------------------------------------------------
// Stage window
// ---------------------------------------------------------------------------

function attachStageContents(window) {
  const contents = window.webContents;

  contents.setWindowOpenHandler((details) => handleWindowOpen(contents, details));

  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;

    // On Windows/Linux the application menu accelerator owns F11. On macOS that
    // accelerator is Ctrl+Cmd+F, so the physical F11 key needs a local handler.
    if (input.key === 'F11' && isMac) {
      event.preventDefault();
      window.setFullScreen(!window.isFullScreen());
      return;
    }

    if (input.key === 'Escape' && window.isFullScreen()) {
      event.preventDefault();
      window.setFullScreen(false);
    }
  });

  contents.on('page-title-updated', (event) => {
    event.preventDefault();
    if (!window.isDestroyed()) window.setTitle('Pixel Stage');
  });


  contents.on('will-navigate', (event, url) => {
    if (!isHttpUrl(url)) {
      event.preventDefault();
      if (/^(mailto|tel):/i.test(url)) shell.openExternal(url).catch(() => {});
    }
  });

  contents.on('context-menu', (_event, params) => {
    const template = [];
    if (params.linkURL) {
      template.push(
        {
          label: 'Open Link in Pixel',
          click: () => sendNewTabRequest(params.linkURL, true),
        },
        {
          label: 'Copy Link Address',
          click: () => clipboard.writeText(params.linkURL),
        },
        { type: 'separator' },
      );
    }
    if (params.isEditable) {
      template.push(
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' },
      );
    } else if (params.selectionText) {
      template.push(
        { label: 'Copy', click: () => clipboard.writeText(params.selectionText) },
        { type: 'separator' },
      );
    }
    template.push(
      {
        label: 'Back',
        enabled: contents.navigationHistory.canGoBack(),
        click: () => contents.navigationHistory.goBack(),
      },
      {
        label: 'Forward',
        enabled: contents.navigationHistory.canGoForward(),
        click: () => contents.navigationHistory.goForward(),
      },
      { label: 'Reload', click: () => contents.reload() },
      { type: 'separator' },
      {
        label: window.isFullScreen() ? 'Exit Full Screen' : 'Enter Full Screen',
        click: () => window.setFullScreen(!window.isFullScreen()),
      },
      { label: 'Close Stage', click: () => window.close() },
    );
    Menu.buildFromTemplate(template).popup({ window });
  });
}

function openStageWindow(url) {
  if (!isHttpUrl(url)) return false;

  if (stageWindow && !stageWindow.isDestroyed()) {
    stageWindow.loadURL(url).catch(() => {});
    if (stageWindow.isMinimized()) stageWindow.restore();
    stageWindow.show();
    stageWindow.focus();
    return true;
  }

  const window = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 480,
    minHeight: 270,
    show: false,
    frame: false,
    autoHideMenuBar: true,
    title: 'Pixel Stage',
    backgroundColor: '#000000',
    webPreferences: {
      partition: BROWSE_PARTITION,
      preload: STAGE_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      backgroundThrottling: false,
    },
  });

  stageWindow = window;
  window.setMenuBarVisibility(false);
  attachStageContents(window);

  window.once('ready-to-show', () => {
    if (!window.isDestroyed()) window.show();
  });

  window.on('closed', () => {
    if (stageWindow === window) stageWindow = null;
  });

  window.loadURL(url).catch((error) => {
    console.error('[pixel] Stage could not load URL:', error.message);
  });

  return true;
}

// ---------------------------------------------------------------------------
// App menu & shortcuts
// ---------------------------------------------------------------------------

function applyContentsAction(contents, action) {
  if (!contents || contents.isDestroyed()) return;
  if (action === 'back') {
    if (contents.navigationHistory.canGoBack()) contents.navigationHistory.goBack();
    return;
  }
  if (action === 'forward') {
    if (contents.navigationHistory.canGoForward()) contents.navigationHistory.goForward();
    return;
  }
  if (action === 'reload') {
    contents.reload();
    return;
  }
  if (action === 'force-reload') {
    contents.reloadIgnoringCache();
    return;
  }
  if (action === 'zoom-in') {
    contents.setZoomFactor(Math.min(3, contents.getZoomFactor() + 0.1));
    return;
  }
  if (action === 'zoom-out') {
    contents.setZoomFactor(Math.max(0.3, contents.getZoomFactor() - 0.1));
    return;
  }
  if (action === 'zoom-reset') {
    contents.setZoomFactor(1);
  }
}

function toggleFocusedFullscreen() {
  const window = BrowserWindow.getFocusedWindow() || mainWindow;
  if (window) window.setFullScreen(!window.isFullScreen());
}

function sendMenuAction(action) {
  if (action === 'toggle-fullscreen') {
    toggleFocusedFullscreen();
    return;
  }

  const focusedWindow = BrowserWindow.getFocusedWindow();
  const isStage = stageWindow && focusedWindow === stageWindow;
  const isPicker = pickerSession?.window && focusedWindow === pickerSession.window;
  const isPopup =
    focusedWindow &&
    focusedWindow !== mainWindow &&
    focusedWindow !== stageWindow &&
    !isPicker &&
    focusedWindow !== pickerSession?.window;

  if ((isStage || isPopup) && POPUP_ACTIONS.has(action)) {
    const contents = focusedWindow.webContents;
    if (action === 'toggle-fullscreen') return;
    applyContentsAction(contents, action);
    return;
  }

  if ((isStage || isPopup) && action === 'close-tab') {
    focusedWindow.close();
    return;
  }

  if (action === 'close-window') {
    const target = BrowserWindow.getFocusedWindow() || mainWindow;
    target?.close();
    return;
  }

  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
  }

  const needsHostFocus = new Set([
    'new-tab',
    'reopen-tab',
    'focus-address',
    'find',
    'open-settings',
    'open-about',
    'open-accounts',
    'open-library',
    'open-downloads',
    'open-split',
    'toggle-studio',
    'toggle-chat',
    'toggle-desk',
    'capture-page',
    'open-command-palette',
    'check-for-updates',
  ]);

  focusMainWindow();

  if (mainWindow && !mainWindow.isDestroyed()) {
    if (needsHostFocus.has(action)) mainWindow.webContents.focus();
    mainWindow.webContents.send('app:menu', action);
  }
}

function buildMenu() {
  const template = [];

  if (isMac) {
    template.push({
      label: APP_NAME,
      submenu: [
        { label: 'About Pixel', click: () => sendMenuAction('open-about') },
        { label: 'Check for Updates…', click: () => sendMenuAction('check-for-updates') },
        { type: 'separator' },
        { label: 'Settings…', accelerator: 'Command+,', click: () => sendMenuAction('open-settings') },
        { label: 'Accounts & Sign-Ins…', click: () => sendMenuAction('open-accounts') },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    });
  }

  template.push({
    label: 'File',
    submenu: [
      { label: 'New Tab', accelerator: 'CmdOrCtrl+T', click: () => sendMenuAction('new-tab') },
      {
        label: 'Focus Address Bar',
        accelerator: 'CmdOrCtrl+L',
        click: () => sendMenuAction('focus-address'),
      },
      { label: 'New Split View', click: () => sendMenuAction('open-split') },
      { type: 'separator' },
      { label: 'Close Tab', accelerator: 'CmdOrCtrl+W', click: () => sendMenuAction('close-tab') },
      {
        label: 'Reopen Closed Tab',
        accelerator: 'CmdOrCtrl+Shift+T',
        click: () => sendMenuAction('reopen-tab'),
      },
      { type: 'separator' },
      {
        label: 'Capture Page',
        accelerator: 'CmdOrCtrl+Shift+E',
        click: () => sendMenuAction('capture-page'),
      },
      {
        label: 'Open Stage Window',
        accelerator: 'CmdOrCtrl+Shift+S',
        click: () => sendMenuAction('open-stage'),
      },
      { type: 'separator' },
      ...(isMac
        ? []
        : [{ label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: () => sendMenuAction('open-settings') }]),
      ...(isMac
        ? []
        : [{ label: 'Accounts & Sign-Ins…', click: () => sendMenuAction('open-accounts') }]),
      ...(isMac
        ? []
        : [{ type: 'separator' }, { label: 'Exit Pixel', role: 'quit' }]),
    ],
  });

  template.push({
    label: 'Edit',
    submenu: [
      { role: 'undo' },
      { role: 'redo' },
      { type: 'separator' },
      { role: 'cut' },
      { role: 'copy' },
      { role: 'paste' },
      ...(isMac ? [{ role: 'pasteAndMatchStyle' }] : []),
      { role: 'delete' },
      { role: 'selectAll' },
      { type: 'separator' },
      { label: 'Find in Page…', accelerator: 'CmdOrCtrl+F', click: () => sendMenuAction('find') },
    ],
  });

  template.push({
    label: 'View',
    submenu: [
      {
        label: 'Command Palette…',
        accelerator: 'CmdOrCtrl+K',
        click: () => sendMenuAction('open-command-palette'),
      },
      { type: 'separator' },
      { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: () => sendMenuAction('reload') },
      {
        label: 'Force Reload',
        accelerator: 'CmdOrCtrl+Shift+R',
        click: () => sendMenuAction('force-reload'),
      },
      { type: 'separator' },
      {
        label: 'Back',
        accelerator: isMac ? 'Command+[' : 'Alt+Left',
        click: () => sendMenuAction('back'),
      },
      {
        label: 'Forward',
        accelerator: isMac ? 'Command+]' : 'Alt+Right',
        click: () => sendMenuAction('forward'),
      },
      { type: 'separator' },
      { label: 'Zoom In', accelerator: 'CmdOrCtrl+=', click: () => sendMenuAction('zoom-in') },
      { label: 'Zoom Out', accelerator: 'CmdOrCtrl+-', click: () => sendMenuAction('zoom-out') },
      {
        label: 'Actual Size',
        accelerator: 'CmdOrCtrl+0',
        click: () => sendMenuAction('zoom-reset'),
      },
      { type: 'separator' },
      {
        label: 'Toggle Full Screen',
        accelerator: isMac ? 'Ctrl+Command+F' : 'F11',
        click: () => sendMenuAction('toggle-fullscreen'),
      },
      {
        label: 'Toggle Studio',
        accelerator: 'CmdOrCtrl+Shift+B',
        click: () => sendMenuAction('toggle-studio'),
      },
      {
        label: 'Toggle Chat Dock',
        accelerator: 'CmdOrCtrl+Shift+K',
        click: () => sendMenuAction('toggle-chat'),
      },
      {
        label: 'Creator Desk',
        accelerator: 'CmdOrCtrl+Shift+D',
        click: () => sendMenuAction('toggle-desk'),
      },
      { type: 'separator' },
      {
        label: 'Go to Tab',
        submenu: [
          ...Array.from({ length: 8 }, (_, index) => ({
            label: `Tab ${index + 1}`,
            accelerator: `CmdOrCtrl+${index + 1}`,
            click: () => sendMenuAction(`select-tab-${index + 1}`),
          })),
          {
            label: 'Last Tab',
            accelerator: 'CmdOrCtrl+9',
            click: () => sendMenuAction('select-tab-9'),
          },
        ],
      },
      {
        label: 'Next Tab',
        accelerator: 'Control+Tab',
        click: () => sendMenuAction('next-tab'),
      },
      {
        label: 'Previous Tab',
        accelerator: 'Control+Shift+Tab',
        click: () => sendMenuAction('prev-tab'),
      },
    ],
  });

  template.push({
    label: 'History',
    submenu: [
      {
        label: 'Show History',
        accelerator: isMac ? 'Command+Y' : 'Control+H',
        click: () => sendMenuAction('open-history'),
      },
      {
        label: 'Show Downloads',
        accelerator: 'CmdOrCtrl+J',
        click: () => sendMenuAction('open-downloads'),
      },
    ],
  });

  template.push({
    label: 'Bookmarks',
    submenu: [
      {
        label: 'Bookmark This Page',
        accelerator: 'CmdOrCtrl+D',
        click: () => sendMenuAction('bookmark'),
      },
      {
        label: 'Show Bookmarks',
        accelerator: 'CmdOrCtrl+Shift+O',
        click: () => sendMenuAction('open-bookmarks'),
      },
    ],
  });

  template.push({
    label: 'Window',
    submenu: [
      { role: 'minimize' },
      { role: 'zoom' },
      ...(isMac ? [{ type: 'separator' }, { role: 'front' }] : []),
      { type: 'separator' },
      {
        label: 'Close Window',
        accelerator: 'CmdOrCtrl+Shift+W',
        click: () => sendMenuAction('close-window'),
      },
    ],
  });

  if (!isMac) {
    template.push({
      label: 'Help',
      submenu: [
        { label: 'Open Studio', click: () => sendMenuAction('toggle-studio') },
        { label: 'Check for Updates…', click: () => sendMenuAction('check-for-updates') },
        { label: 'About Pixel', click: () => sendMenuAction('open-about') },
      ],
    });
  }

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------------------------------------------------------------------------
// IPC
// ---------------------------------------------------------------------------

function setupIpc() {
  ipcMain.handle('app:get-state', () => store.data);

  ipcMain.on('app:renderer-ready', (event) => {
    if (mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents) {
      rendererReady = true;
      flushPendingNewTabs();
    }
  });

  ipcMain.handle('app:save-state', (_event, nextState) => {
    if (!nextState || typeof nextState !== 'object') return { ok: false };
    const saved = store.replace({
      ...nextState,
      // Downloads live in the main process so a renderer save can never erase them.
      downloads: store.data.downloads,
      // A renderer flush during shutdown must not undo the paused live timer.
      ...(appIsQuitting ? { studio: store.data.studio } : {}),
    });
    return { ok: true, state: saved };
  });

  ipcMain.handle('app:info', () => ({
    name: APP_NAME,
    version: app.getVersion(),
    platform: process.platform,
    packaged: app.isPackaged,
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  }));

  ipcMain.handle('overlay:info', () =>
    overlay
      ? {
          baseUrl: overlay.baseUrl,
          port: overlay.port,
          routes: ['bundle', 'timer', 'goal', 'nowplaying', 'alert'],
        }
      : null,
  );

  ipcMain.handle('overlay:update', (_event, studio) => {
    const normalized = normalizeStudio(studio);
    store.data.studio = normalized;
    store.save();
    overlay?.setStudio(normalized);
    return { ok: true };
  });

  ipcMain.handle('overlay:alert', (_event, alert) => {
    const normalized = normalizeStudio(store.data.studio);
    const payload = {
      eyebrow: alert?.eyebrow ?? normalized.alert.eyebrow,
      message: alert?.message ?? normalized.alert.message,
      duration: alert?.duration,
      sound: alert?.sound ?? normalized.alert.sound,
    };
    if (overlay) {
      return { ok: true, alert: overlay.triggerAlert(payload) };
    }
    return { ok: false, alert: null };
  });

  ipcMain.handle('shield:stats', () => shieldStats());
  ipcMain.handle('shield:set', (_event, enabled) => {
    const stats = setShieldEnabled(enabled);
    return stats;
  });

  ipcMain.handle('stage:open', (_event, url) => ({ ok: openStageWindow(url) }));

  ipcMain.handle('browser:picture-in-picture', async (_event, contentsId) => {
    const guest = Number.isInteger(contentsId) ? webContents.fromId(contentsId) : null;
    if (!guest || guest.isDestroyed()) {
      return { ok: false, error: 'No page is ready for picture-in-picture.' };
    }

    const findAndToggle = `(async () => {
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
          return { ok: true, action: 'closed' };
        }
        if (!document.pictureInPictureEnabled) {
          return { ok: false, error: 'Picture-in-picture is not available on this page.' };
        }
        const videos = Array.from(document.querySelectorAll('video'));
        const video =
          videos.find((item) => !item.paused && !item.ended && item.readyState > 0) ||
          videos.find((item) => item.readyState > 0) ||
          videos.find((item) => item.videoWidth > 0) ||
          videos[0];
        if (!video) {
          return { ok: false, noVideo: true, error: 'No video found on this page.' };
        }
        if (video.disablePictureInPicture) {
          return { ok: false, error: 'This video does not allow picture-in-picture.' };
        }
        if (typeof video.requestPictureInPicture !== 'function') {
          return { ok: false, error: 'Picture-in-picture is not supported for this video.' };
        }
        await video.requestPictureInPicture();
        return { ok: true, action: 'opened' };
      } catch (error) {
        return { ok: false, error: error?.message || 'Picture-in-picture could not start.' };
      }
    })()`;

    let lastError = 'No video found on this page.';
    try {
      const frames = guest.mainFrame?.framesInSubtree || [];
      for (const frame of frames) {
        let result;
        try {
          result = await frame.executeJavaScript(findAndToggle, true);
        } catch {
          continue;
        }
        if (result?.ok) return result;
        if (result && !result.noVideo && result.error) lastError = result.error;
      }
      return { ok: false, error: lastError };
    } catch (error) {
      return { ok: false, error: error?.message || 'Picture-in-picture could not start.' };
    }
  });

  ipcMain.handle('browser:capture-page', async (_event, contentsId, title) => {
    const guest = Number.isInteger(contentsId) ? webContents.fromId(contentsId) : null;
    if (!guest || guest.isDestroyed()) {
      return { ok: false, error: 'No page is ready to capture.' };
    }
    try {
      const image = await guest.capturePage();
      if (!image || image.isEmpty()) {
        return { ok: false, error: 'The page could not be captured.' };
      }
      const candidates = [];
      for (const [name, label] of [
        ['pictures', 'Pictures'],
        ['downloads', 'Downloads'],
        ['userData', 'Pixel data'],
      ]) {
        try {
          const folder = app.getPath(name);
          if (folder) candidates.push({ folder, label });
        } catch {
          // Skip an unavailable folder.
        }
      }
      let directory = '';
      let location = '';
      for (const candidate of candidates) {
        try {
          const target = path.join(candidate.folder, 'Pixel Captures');
          fs.mkdirSync(target, { recursive: true });
          directory = target;
          location = candidate.label;
          break;
        } catch {
          // Try the next writable location.
        }
      }
      if (!directory) {
        return { ok: false, error: 'No writable folder was available for the screenshot.' };
      }
      const stamp = new Date()
        .toISOString()
        .replace(/[:.]/g, '-')
        .replace('T', ' ')
        .replace('Z', '');
      const safeTitle =
        String(title || 'page')
          .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 80) || 'page';
      let fileName = `Pixel Capture - ${safeTitle} - ${stamp}.png`;
      let filePath = path.join(directory, fileName);
      let suffix = 2;
      while (fs.existsSync(filePath)) {
        fileName = `Pixel Capture - ${safeTitle} - ${stamp} (${suffix}).png`;
        filePath = path.join(directory, fileName);
        suffix += 1;
      }
      fs.writeFileSync(filePath, image.toPNG());
      let copied = false;
      try {
        await clipboard.write([
          new ClipboardItem({
            'image/png': new Blob([image.toPNG()], { type: 'image/png' }),
          }),
        ]);
        copied = true;
      } catch {
        // Saving the file is the important part.
      }
      return { ok: true, filePath, fileName, directory, location, copied };
    } catch (error) {
      return { ok: false, error: error?.message || 'The page could not be captured.' };
    }
  });

  ipcMain.handle('downloads:list', () => downloads);

  ipcMain.handle('downloads:open', async (_event, id) => {
    const download = downloads.find((item) => item.id === id);
    if (!download) return { ok: false, error: 'That download is no longer in the list.' };
    if (!download.path) return { ok: false, error: 'The file path is not available yet.' };
    if (!fs.existsSync(download.path)) return { ok: false, error: 'The file was moved or deleted.' };
    const error = await shell.openPath(download.path);
    return error ? { ok: false, error } : { ok: true };
  });

  ipcMain.handle('downloads:show', (_event, id) => {
    const download = downloads.find((item) => item.id === id);
    if (!download?.path) return { ok: false };
    shell.showItemInFolder(download.path);
    return { ok: true };
  });

  ipcMain.handle('downloads:remove', (_event, id) => {
    downloads = downloads.filter((item) => item.id !== id);
    store.data.downloads = downloads;
    store.save();
    broadcastDownloads();
    return { ok: true };
  });

  ipcMain.handle('downloads:clear', () => {
    downloads = [];
    store.data.downloads = [];
    store.save();
    broadcastDownloads();
    return { ok: true };
  });

  ipcMain.handle('system:copy', (_event, text) => {
    clipboard.writeText(String(text ?? ''));
    return { ok: true };
  });

  ipcMain.handle('system:open-external', async (_event, url) => {
    if (!/^(https?:|mailto:|tel:)/i.test(String(url || ''))) return { ok: false };
    try {
      await shell.openExternal(url);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  });

  ipcMain.handle('update:state', () => getUpdateState());
  ipcMain.handle('update:check', () => checkForUpdates());
  ipcMain.handle('update:download', () => downloadUpdate());
  ipcMain.handle('update:install', () => installUpdate());
  ipcMain.handle('update:open-release', () => openUpdateRelease());

  ipcMain.handle('privacy:clear', async (event) => {
    const parent = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const options = {
      type: 'warning',
      title: 'Clear browsing data',
      message: 'Clear cookies, site data, cache, history and the downloads list?',
      detail:
        'This signs you out of websites and clears Pixel’s local history. Files you already downloaded stay on your computer. Your open tabs remain open.',
      buttons: ['Cancel', 'Clear data'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    };
    const result = parent
      ? await dialog.showMessageBox(parent, options)
      : await dialog.showMessageBox(options);
    if (result.response !== 1) return { cleared: false };

    try {
      await pixelSession.clearStorageData();
      await pixelSession.clearCache();
      await pixelSession.clearAuthCache();
    } catch (error) {
      console.error('[pixel] Could not clear session data:', error.message);
    }

    permissionCache.clear();
    store.data.history = [];
    store.data.downloads = [];
    downloads = [];
    store.save();
    broadcastDownloads();
    return { cleared: true };
  });

  ipcMain.handle('privacy:clear-sites', async (event) => {
    const parent = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const options = {
      type: 'warning',
      title: 'Sign out of all sites',
      message: 'Sign out of every website on this computer?',
      detail:
        'This clears cookies, site storage and cache, so you will be signed out of Twitch, YouTube, Kick and every other site. History, bookmarks, settings and Studio stay untouched. Open tabs remain open; reload them to finish signing out.',
      buttons: ['Cancel', 'Sign out everywhere'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    };
    const result = parent
      ? await dialog.showMessageBox(parent, options)
      : await dialog.showMessageBox(options);
    if (result.response !== 1) return { cleared: false };

    try {
      await pixelSession.clearStorageData();
      await pixelSession.clearCache();
      await pixelSession.clearAuthCache();
    } catch (error) {
      console.error('[pixel] Could not clear site sign-ins:', error.message);
    }

    permissionCache.clear();
    return { cleared: true };
  });
}

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    const urls = (commandLine || []).filter((argument) => isHttpUrl(argument));
    if (!app.isReady()) {
      for (const url of urls) pendingNewTabs.push({ url, activate: true });
      return;
    }
    if (urls.length > 0) {
      for (const url of urls) sendNewTabRequest(url, true);
    } else {
      focusMainWindow();
    }
  });

  app.on('open-url', (event, url) => {
    event.preventDefault();
    if (!isHttpUrl(url)) return;
    if (app.isReady()) sendNewTabRequest(url, true);
    else pendingNewTabs.push({ url, activate: true });
  });

  app.whenReady().then(async () => {
    startupInProgress = true;
    nativeTheme.themeSource = 'dark';
    const widevineStartup = startWidevine();
    if (process.platform === 'win32') app.setAppUserModelId('com.pixel.browser');

    appIconPath = app.isPackaged
      ? path.join(process.resourcesPath, 'icon.png')
      : path.join(__dirname, '..', 'build', 'icon.png');
    if (!fs.existsSync(appIconPath)) appIconPath = '';

    loadStore();
    setupSession();
    setupScreenPickerIpc();
    setupIpc();
    buildMenu();

    try {
      overlay = await startOverlayServer({
        studio: store.data.studio,
        port: Number(process.env.PIXEL_OVERLAY_PORT) || 4780,
        onAlert: (alert) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('app:alert', {
              ...alert,
              triggeredAt: Date.now(),
            });
          }
        },
      });
      console.log(`[pixel] Overlays ready at ${overlay.baseUrl}/overlay/bundle`);
    } catch (error) {
      console.error('[pixel] Overlay server unavailable:', error.message);
      overlay = null;
    }

    // Launching the app with a URL (Windows/Linux, or "Open with Pixel") opens a tab.
    for (const argument of process.argv) {
      if (isHttpUrl(argument)) pendingNewTabs.push({ url: argument, activate: true });
    }

    void setupShield();
    let widevineSplashTimer = null;
    let widevineSplashWindow = null;
    if (!widevineSettled) {
      // Don't flash a splash during a fast, already-installed startup.
      widevineSplashTimer = setTimeout(() => {
        widevineSplashTimer = null;
        if (!widevineSettled) widevineSplashWindow = createWidevineSplash();
      }, 600);
    }
    await widevineStartup;
    if (widevineSplashTimer) clearTimeout(widevineSplashTimer);
    if (widevineSplashWindow && !widevineSplashWindow.isDestroyed()) widevineSplashWindow.close();
    createMainWindow();
    startupInProgress = false;
    initUpdater({
      onState: (updateState) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('app:update-state', updateState);
        }
      },
    });
  });

  app.on('activate', () => {
    if (startupInProgress) return;
    if (!mainWindow || mainWindow.isDestroyed()) createMainWindow();
    else focusMainWindow();
  });

  app.on('before-quit', (event) => {
    appIsQuitting = true;
    pauseLiveSession();
    if (quitFlushStarted || !pixelSession) return;
    quitFlushStarted = true;
    event.preventDefault();
    Promise.resolve()
      .then(() => {
        pixelSession?.flushStorageData();
        return pixelSession?.cookies.flushStore();
      })
      .catch(() => {})
      .finally(() => {
        app.quit();
      });
  });

  app.on('window-all-closed', () => {
    // While the initial Widevine setup window is preparing the browser, a
    // transient close must not quit the app before the main window exists.
    if (!isMac && !startupInProgress) app.quit();
  });

  app.on('will-quit', () => {
    if (pickerSession) closePicker(pickerSession, null);
    if (overlay) {
      overlay.close().catch(() => {});
      overlay = null;
    }
    // Best-effort persistence for site sessions, including auth cookies and
    // localStorage tokens used by streamer dashboards.
    try {
      pixelSession?.flushStorageData();
    } catch {
      // Ignore.
    }
    pixelSession?.cookies.flushStore().catch(() => {});
    disposeUpdater();
  });
}

// Keep a reference for devtools/debugging in development only.
if (process.env.PIXEL_DEBUG === '1') {
  globalThis.__pixel = {
    get mainWindow() {
      return mainWindow;
    },
    get stageWindow() {
      return stageWindow;
    },
    get overlay() {
      return overlay;
    },
    get store() {
      return store;
    },
    get shield() {
      return shield;
    },
  };
}

