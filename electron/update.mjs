import { app, shell } from 'electron';
import electronUpdater from 'electron-updater';

const { autoUpdater } = electronUpdater;

// Public GitHub release channel. Change both this value and the `publish`
// section in electron-builder.yml if you fork Pixel.
export const RELEASES_URL = 'https://github.com/Obi420-og/Pixel-Browser/releases/latest';
const REPOSITORY_URL = 'https://github.com/Obi420-og/Pixel-Browser';

const CHECK_DELAY_MS = 8000;
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

let initialized = false;
let notify = null;
let interval = null;
let checkPromise = null;
let installStarted = false;
let canCheck = false;
let canAutoInstall = false;
let state = {
  status: 'idle',
  currentVersion: app.getVersion(),
  version: null,
  percent: null,
  transferred: null,
  total: null,
  canCheck: false,
  canAutoInstall: false,
  releaseUrl: RELEASES_URL,
  platform: process.platform,
  error: null,
  checkedAt: null,
};

function emit() {
  if (typeof notify === 'function') {
    try {
      notify({ ...state });
    } catch {
      // A renderer that is closing should not affect update delivery.
    }
  }
}

function setState(patch) {
  state = { ...state, ...patch };
  emit();
}

function errorMessage(error) {
  if (!error) return 'Update request failed.';
  return String(error.message || error).replace(/\s+/g, ' ').slice(0, 320);
}

function checkedNow(patch = {}) {
  setState({ ...patch, checkedAt: Date.now() });
}

export function getUpdateState() {
  return { ...state };
}

export function initUpdater(options = {}) {
  if (initialized) return getUpdateState();
  initialized = true;
  notify = typeof options.onState === 'function' ? options.onState : null;

  canCheck =
    app.isPackaged &&
    (process.platform !== 'linux' || Boolean(process.env.APPIMAGE));
  canAutoInstall =
    process.platform === 'win32' ||
    (process.platform === 'linux' && Boolean(process.env.APPIMAGE));

  state = {
    ...state,
    currentVersion: app.getVersion(),
    canCheck,
    canAutoInstall,
    releaseUrl: RELEASES_URL,
    platform: process.platform,
    status: canCheck ? 'idle' : 'unsupported',
  };

  if (!canCheck) {
    emit();
    return getUpdateState();
  }

  try {
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.allowPrerelease = false;
    autoUpdater.allowDowngrade = false;

    autoUpdater.on('checking-for-update', () => {
      setState({
        status: 'checking',
        version: null,
        percent: null,
        transferred: null,
        total: null,
        error: null,
      });
    });

    autoUpdater.on('update-available', (info) => {
      console.log(`[pixel] Update available: ${info.version}`);
      checkedNow({
        status: 'available',
        version: info.version,
        percent: null,
        transferred: null,
        total: null,
        error: null,
      });
    });

    autoUpdater.on('update-not-available', () => {
      checkedNow({
        status: 'up-to-date',
        version: null,
        percent: null,
        transferred: null,
        total: null,
        error: null,
      });
    });

    autoUpdater.on('download-progress', (progress) => {
      setState({
        status: 'downloading',
        percent: Math.max(0, Math.min(100, Number(progress.percent) || 0)),
        transferred: Number(progress.transferred) || 0,
        total: Number(progress.total) || 0,
        error: null,
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      console.log(`[pixel] Update downloaded: ${info.version}`);
      checkedNow({
        status: 'downloaded',
        version: info.version || state.version,
        percent: 100,
        error: null,
      });
    });

    autoUpdater.on('error', (error) => {
      console.error('[pixel] Updater error:', errorMessage(error));
      checkedNow({
        status: 'error',
        error: errorMessage(error),
      });
    });
  } catch (error) {
    setState({
      status: 'error',
      error: errorMessage(error),
      checkedAt: Date.now(),
    });
    return getUpdateState();
  }

  emit();

  const firstCheck = setTimeout(() => {
    void checkForUpdates();
  }, CHECK_DELAY_MS);
  firstCheck.unref?.();

  interval = setInterval(() => {
    void checkForUpdates();
  }, CHECK_INTERVAL_MS);
  interval.unref?.();

  return getUpdateState();
}

export async function checkForUpdates() {
  if (!initialized) return getUpdateState();
  if (!canCheck) {
    setState({ status: 'unsupported' });
    return getUpdateState();
  }
  if (checkPromise) return checkPromise;
  if (state.status === 'downloading' || state.status === 'downloaded') {
    return getUpdateState();
  }

  checkPromise = (async () => {
    try {
      await autoUpdater.checkForUpdates();
    } catch (error) {
      checkedNow({
        status: 'error',
        error: errorMessage(error),
      });
    } finally {
      checkPromise = null;
    }
    if (state.status === 'checking') {
      // Some update backends resolve without emitting a terminal event (for
      // example when the platform's auto-updater is disabled). Never leave the
      // UI stuck on "Checking…".
      checkedNow({
        status: 'error',
        error: 'The update service did not respond. Try again in a moment.',
      });
    }
    return getUpdateState();
  })();

  return checkPromise;
}

export async function downloadUpdate() {
  if (!initialized || !canCheck || !canAutoInstall) {
    return { ok: false };
  }
  if (state.status === 'downloading' || state.status === 'downloaded') {
    return { ok: true };
  }
  if (!state.version) return { ok: false };
  setState({ status: 'downloading', percent: 0, transferred: 0, total: 0, error: null });
  try {
    await autoUpdater.downloadUpdate();
    return { ok: true };
  } catch (error) {
    checkedNow({
      status: 'error',
      error: errorMessage(error),
    });
    return { ok: false };
  }
}

export function installUpdate() {
  if (state.status !== 'downloaded' || !canAutoInstall || installStarted) {
    return { ok: false };
  }
  installStarted = true;
  // Give the IPC reply a moment to flush before Electron closes the windows.
  setTimeout(() => {
    try {
      autoUpdater.quitAndInstall(true, true);
    } catch (error) {
      installStarted = false;
      checkedNow({
        status: 'error',
        error: errorMessage(error),
      });
    }
  }, 150);
  return { ok: true };
}

export function getUpdateDownloadUrl() {
  const version = String(state.version || '').replace(/^v/i, '');
  if (process.platform === 'darwin' && version) {
    const arch = process.arch === 'arm64' ? 'arm64' : 'x64';
    // The release workflow names Mac DMGs from the same version/arch template
    // used for the ZIPs: Pixel-<version>-mac-<arch>.dmg.
    return `${REPOSITORY_URL}/releases/download/v${version}/Pixel-${version}-mac-${arch}.dmg`;
  }
  return RELEASES_URL;
}

export async function openUpdateRelease() {
  try {
    await shell.openExternal(getUpdateDownloadUrl());
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export function disposeUpdater() {
  if (interval) {
    clearInterval(interval);
    interval = null;
  }
}
