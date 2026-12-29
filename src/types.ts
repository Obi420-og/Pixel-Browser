export type SearchEngine = 'duckduckgo' | 'google' | 'brave' | 'startpage' | 'youtube';
export type Accent = 'violet' | 'cyan' | 'pink' | 'lime';
export type StartupMode = 'restore' | 'newtab';
export type AlertSound = 'none' | 'chime' | 'pop' | 'riser';
export type ChatProvider = 'twitch' | 'kick' | 'youtube';

export interface ChatSource {
  id: string;
  provider: ChatProvider;
  target: string;
}
export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'up-to-date'
  | 'error'
  | 'unsupported';

export interface TabError {
  code: number;
  description: string;
  url: string;
}

export interface Tab {
  id: string;
  kind: 'web' | 'newtab';
  url: string;
  initialUrl: string;
  title: string;
  favicon: string;
  pinned: boolean;
  muted: boolean;
  // Runtime-only fields (never persisted by the main process).
  loading?: boolean;
  canGoBack?: boolean;
  canGoForward?: boolean;
  error?: TabError | null;
  zoom?: number;
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  favicon: string;
  addedAt: number;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  favicon: string;
  visitedAt: number;
}

export interface ClosedTab {
  url: string;
  title: string;
  favicon: string;
  closedAt: number;
}

export interface Note {
  id: string;
  title: string;
  body: string;
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceTab {
  url: string;
  title: string;
  favicon: string;
  pinned: boolean;
  muted: boolean;
}

export interface Workspace {
  id: string;
  name: string;
  tabs: WorkspaceTab[];
  activeIndex: number;
  splitIndex: number | null;
  savedAt: number;
}

export interface MediaTabState {
  tabId: string;
  audible: boolean;
  playing: boolean;
  title: string;
  artist: string;
  pageTitle: string;
}

export interface ActiveAudioTab {
  tabId: string;
  title: string;
  artist: string;
  pageTitle: string;
  favicon: string;
  url: string;
  muted: boolean;
  audible: boolean;
  playing: boolean;
}

export interface DownloadRecord {
  id: string;
  filename: string;
  url: string;
  path: string;
  state: 'progressing' | 'completed' | 'cancelled' | 'interrupted';
  receivedBytes: number;
  totalBytes: number;
  startedAt: number;
}

export interface Settings {
  searchEngine: SearchEngine;
  startup: StartupMode;
  accent: Accent;
  customAccent: string;
  compactMode: boolean;
  reduceMotion: boolean;
  autoNowPlaying: boolean;
  shieldEnabled: boolean;
  twitchChannel: string;
  chatSources: ChatSource[];
  onboardingDone: boolean;
}

export interface UpdateState {
  status: UpdateStatus;
  currentVersion: string;
  version: string | null;
  percent: number | null;
  transferred: number | null;
  total: number | null;
  canCheck: boolean;
  canAutoInstall: boolean;
  releaseUrl: string;
  platform: string;
  error: string | null;
  checkedAt: number | null;
}

export interface RecentAlert {
  id: string;
  eyebrow: string;
  message: string;
  duration: number;
  sound: AlertSound;
  triggeredAt: number;
}

export interface StudioState {
  live: {
    running: boolean;
    startedAt: number | null;
    accumulatedMs: number;
  };
  timer: {
    label: string;
    visible: boolean;
  };
  goal: {
    label: string;
    current: number;
    target: number;
    visible: boolean;
  };
  nowPlaying: {
    title: string;
    artist: string;
    visible: boolean;
  };
  alert: {
    eyebrow: string;
    message: string;
    sound: AlertSound;
  };
}

export interface AppData {
  version: number;
  tabs: Tab[];
  activeTabId: string;
  splitTabId: string | null;
  closedTabs: ClosedTab[];
  bookmarks: Bookmark[];
  history: HistoryEntry[];
  notes: Note[];
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  settings: Settings;
  studio: StudioState;
}

export interface OverlayInfo {
  baseUrl: string;
  port: number;
  routes: string[];
}

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  packaged: boolean;
  electron: string;
  chrome: string;
  node: string;
}

export interface ShieldStats {
  enabled: boolean;
  ready: boolean;
  blocked: number;
  error: string | null;
}

export interface NewTabPayload {
  url: string;
  activate: boolean;
}

export type MenuAction = string;

export interface PixelWebview extends HTMLElement {
  src: string;
  loadURL(url: string): Promise<void> | void;
  reload(): void;
  reloadIgnoringCache(): void;
  stop(): void;
  goBack(): void;
  goForward(): void;
  canGoBack(): boolean;
  canGoForward(): boolean;
  getURL(): string;
  getTitle(): string;
  setAudioMuted(muted: boolean): void;
  isAudioMuted(): boolean;
  isCurrentlyAudible(): boolean;
  executeJavaScript(code: string, userGesture?: boolean): Promise<unknown>;
  setZoomFactor(factor: number): void;
  getZoomFactor(): number;
  focus(): void;
  getWebContentsId(): number;
  findInPage(
    text: string,
    options?: { forward?: boolean; findNext?: boolean; matchCase?: boolean },
  ): number;
  stopFindInPage(action: 'clearSelection' | 'keepSelection' | 'activateSelection'): void;
}

export interface PixelAPI {
  platform: string;
  versions: { electron: string; chrome: string; node: string };
  getState: () => Promise<AppData>;
  saveState: (state: unknown) => Promise<{ ok: boolean }>;
  getAppInfo: () => Promise<AppInfo>;
  notifyRendererReady: () => void;
  updateStudio: (studio: StudioState) => Promise<{ ok: boolean }>;
  triggerAlert: (alert: {
    eyebrow?: string;
    message?: string;
    duration?: number;
    sound?: AlertSound;
  }) => Promise<{ ok: boolean }>;
  getOverlayInfo: () => Promise<OverlayInfo | null>;
  getShieldStats: () => Promise<ShieldStats>;
  setShieldEnabled: (enabled: boolean) => Promise<ShieldStats>;
  openStage: (url: string) => Promise<{ ok: boolean }>;
  togglePictureInPicture: (
    webContentsId: number,
  ) => Promise<{ ok: boolean; action?: 'opened' | 'closed'; error?: string }>;
  capturePage: (
    webContentsId: number,
    title: string,
  ) => Promise<{ ok: boolean; filePath?: string; fileName?: string; directory?: string; location?: string; copied?: boolean; error?: string }>;
  getDownloads: () => Promise<DownloadRecord[]>;
  openDownload: (id: string) => Promise<{ ok: boolean; error?: string }>;
  showDownload: (id: string) => Promise<{ ok: boolean }>;
  clearDownloads: () => Promise<{ ok: boolean }>;
  removeDownload: (id: string) => Promise<{ ok: boolean }>;
  copyText: (text: string) => Promise<{ ok: boolean }>;
  openExternal: (url: string) => Promise<{ ok: boolean }>;
  clearBrowsingData: () => Promise<{ cleared: boolean }>;
  clearSiteData: () => Promise<{ cleared: boolean }>;
  getUpdateState: () => Promise<UpdateState>;
  checkForUpdates: () => Promise<UpdateState>;
  downloadUpdate: () => Promise<{ ok: boolean }>;
  installUpdate: () => Promise<{ ok: boolean }>;
  openUpdateRelease: () => Promise<{ ok: boolean }>;
  onMenuAction: (callback: (action: MenuAction) => void) => () => void;
  onNewTabRequest: (callback: (payload: NewTabPayload) => void) => () => void;
  onDownloadUpdate: (callback: (downloads: DownloadRecord[]) => void) => () => void;
  onAlert: (callback: (alert: RecentAlert) => void) => () => void;
  onUpdateState: (callback: (state: UpdateState) => void) => () => void;
}

export type WebviewEvent =
  | { type: 'start-loading' }
  | { type: 'stop-loading' }
  | { type: 'navigate'; url: string; inPage?: boolean }
  | { type: 'title'; title: string }
  | { type: 'favicon'; favicons: string[] }
  | { type: 'nav-state'; canGoBack: boolean; canGoForward: boolean }
  | { type: 'fail'; code: number; description: string; url: string }
  | { type: 'crashed'; reason: string }
  | { type: 'find-result'; activeMatchOrdinal: number; matches: number }
  | { type: 'target-url'; url: string };

export type PopoverState =
  | { kind: 'main'; top: number; right: number }
  | { kind: 'split'; top: number; right: number }
  | { kind: 'shield'; top: number; right: number }
  | { kind: 'downloads'; top: number; right: number }
  | { kind: 'tab'; tabId: string; x: number; y: number };
