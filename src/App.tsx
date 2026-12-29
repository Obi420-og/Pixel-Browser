import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  type CSSProperties,
} from 'react';
import {
  Bookmark as BookmarkIcon,
  Camera,
  Check,
  Clapperboard,
  Columns2,
  Command as CommandIcon,
  Copy,
  Download,
  History as HistoryIcon,
  Info,
  LayoutGrid,
  MessageSquare,
  MonitorUp,
  Music2,
  NotebookPen,
  PictureInPicture2,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Settings as SettingsIcon,
  Shield,
  ShieldCheck,
  TextCursorInput,
  TriangleAlert,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type {
  ActiveAudioTab,
  AppData,
  AppInfo,
  DownloadRecord,
  MediaTabState,
  Note,
  Workspace,
  HistoryEntry,
  NewTabPayload,
  OverlayInfo,
  PixelWebview,
  PopoverState,
  RecentAlert,
  Settings,
  ShieldStats,
  StudioState,
  Tab,
  UpdateState,
  WebviewEvent,
} from './types';
import { hostOf, isHttpUrl, prettyPath } from './lib/navigation';
import { compactNumber, makeId } from './lib/format';
import { accentColorsFromHex, normalizeHexColor } from './lib/colors';
import { TabStrip } from './components/TabStrip';
import { Toolbar } from './components/Toolbar';
import { NewTab } from './components/NewTab';
import { WebPane } from './components/WebPane';
import { Studio } from './components/Studio';
import { ChatDock } from './components/ChatDock';
import {
  DeskPanel,
  type SelectionCapture,
  type WorkspaceResult,
} from './components/DeskPanel';
import { CommandPalette, type CommandEntry } from './components/CommandPalette';
import { UpdateBanner } from './components/UpdateBanner';
import { FindBar } from './components/FindBar';
import { DownloadsPanel } from './components/DownloadsPanel';
import { SettingsModal, type SettingsTab } from './components/SettingsModal';
import { LibraryModal, type LibraryTab } from './components/LibraryModal';
import { Onboarding } from './components/Onboarding';
import { PixelMark, Wordmark } from './components/Logo';
import { SiteIcon } from './components/SiteIcon';

type AnchorKind = 'main' | 'split' | 'shield' | 'downloads';

const RECENT_LIMIT = 600;

function sortPinned(tabs: Tab[]): Tab[] {
  return [...tabs.filter((tab) => tab.pinned), ...tabs.filter((tab) => !tab.pinned)];
}

function createTab(options: { url?: string; title?: string; favicon?: string } = {}): Tab {
  const id = makeId();
  if (options.url && isHttpUrl(options.url)) {
    return {
      id,
      kind: 'web',
      url: options.url,
      initialUrl: options.url,
      title: options.title || hostOf(options.url) || 'New Tab',
      favicon: options.favicon || '',
      pinned: false,
      muted: false,
      loading: true,
      canGoBack: false,
      canGoForward: false,
      error: null,
      zoom: 1,
    };
  }

  return {
    id,
    kind: 'newtab',
    url: '',
    initialUrl: '',
    title: 'New Tab',
    favicon: '',
    pinned: false,
    muted: false,
    loading: false,
    canGoBack: false,
    canGoForward: false,
    error: null,
    zoom: 1,
  };
}

function hydrateTab(raw: Tab): Tab {
  if (raw && raw.kind === 'web' && isHttpUrl(raw.url)) {
    return {
      id: raw.id || makeId(),
      kind: 'web',
      url: raw.url,
      initialUrl: raw.url,
      title: raw.title || hostOf(raw.url),
      favicon: raw.favicon || '',
      pinned: Boolean(raw.pinned),
      muted: Boolean(raw.muted),
      loading: false,
      canGoBack: false,
      canGoForward: false,
      error: null,
      zoom: 1,
    };
  }

  return createTab();
}

function serializeData(data: AppData) {
  return {
    version: data.version,
    tabs: data.tabs.map((tab) => ({
      id: tab.id,
      kind: tab.kind,
      url: tab.kind === 'web' ? tab.url : '',
      initialUrl: tab.kind === 'web' ? tab.url : '',
      title: tab.title,
      favicon: tab.favicon,
      pinned: tab.pinned,
      muted: tab.muted,
    })),
    activeTabId: data.activeTabId,
    splitTabId: data.splitTabId,
    closedTabs: data.closedTabs,
    bookmarks: data.bookmarks,
    history: data.history,
    notes: data.notes,
    workspaces: data.workspaces,
    activeWorkspaceId: data.activeWorkspaceId,
    settings: data.settings,
    studio: data.studio,
  };
}

const MEDIA_SCRIPT = `(() => {
  const media = Array.from(document.querySelectorAll('audio, video'));
  const playing = media.some(
    (item) => !item.paused && !item.ended && item.readyState > 2,
  );
  const metadata = navigator.mediaSession && navigator.mediaSession.metadata;
  return {
    playing,
    title: metadata && metadata.title ? String(metadata.title) : '',
    artist: metadata && metadata.artist ? String(metadata.artist) : '',
    pageTitle: document.title || '',
  };
})()`;

function cleanMediaTitle(value: string): string {
  return String(value || '')
    .replace(/\s*[|\-–—]\s*(YouTube|Twitch|Netflix|Spotify|SoundCloud|Vimeo|Dailymotion|Kick)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

function snapshotTabsForWorkspace(
  tabs: Tab[],
  activeTabId: string,
  splitTabId: string | null,
): Pick<Workspace, 'tabs' | 'activeIndex' | 'splitIndex'> {
  const webTabs = tabs.filter((tab) => tab.kind === 'web').slice(0, 60);
  const activeIndex = Math.max(
    0,
    webTabs.findIndex((tab) => tab.id === activeTabId),
  );
  const splitIndexRaw = webTabs.findIndex((tab) => tab.id === splitTabId);
  return {
    tabs: webTabs.map((tab) => ({
      url: tab.url,
      title: tab.title,
      favicon: tab.favicon,
      pinned: tab.pinned,
      muted: tab.muted,
    })),
    activeIndex: webTabs.length ? Math.min(activeIndex, webTabs.length - 1) : 0,
    splitIndex: splitIndexRaw >= 0 ? splitIndexRaw : null,
  };
}

function tabsFromWorkspace(workspace: Workspace): {
  tabs: Tab[];
  activeTabId: string;
  splitTabId: string | null;
} | null {
  if (!workspace.tabs.length) return null;
  const created = workspace.tabs.map((saved) => {
    const tab = createTab({ url: saved.url, title: saved.title, favicon: saved.favicon });
    return { ...tab, pinned: saved.pinned, muted: saved.muted };
  });
  const ordered = sortPinned(created);
  const active = ordered[workspace.activeIndex] || ordered[0];
  const split = workspace.splitIndex !== null ? ordered[workspace.splitIndex] || null : null;
  return {
    tabs: ordered,
    activeTabId: active.id,
    splitTabId: split && split.id !== active.id ? split.id : null,
  };
}

function uniqueWorkspaceName(workspaces: Workspace[], base: string): string {
  const names = new Set(workspaces.map((workspace) => workspace.name.toLowerCase()));
  if (!names.has(base.toLowerCase())) return base;
  for (let index = 2; index < 1000; index += 1) {
    const candidate = `${base} ${index}`;
    if (!names.has(candidate.toLowerCase())) return candidate;
  }
  return `${base} ${Date.now()}`;
}

function MenuButton({
  icon: Icon,
  label,
  shortcut,
  onClick,
  disabled = false,
  danger = false,
}: {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`menu-item ${danger ? 'is-danger' : ''}`}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon size={15} className="menu-item-icon" />
      <span className="menu-item-label">{label}</span>
      {shortcut && <span className="menu-item-shortcut">{shortcut}</span>}
    </button>
  );
}

function Splash() {
  return (
    <div className="splash">
      <div className="splash-brand">
        <PixelMark size={62} />
        <Wordmark className="splash-wordmark" />
      </div>
      <div className="splash-bars" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <p>Warming up your studio…</p>
    </div>
  );
}

export default function App() {
  const [data, setData] = useState<AppData | null>(null);
  const dataRef = useRef<AppData | null>(null);
  dataRef.current = data;

  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [overlayInfo, setOverlayInfo] = useState<OverlayInfo | null>(null);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [recentAlerts, setRecentAlerts] = useState<RecentAlert[]>([]);
  const [update, setUpdate] = useState<UpdateState | null>(null);
  const [dismissedUpdateVersion, setDismissedUpdateVersion] = useState<string | null>(null);
  const [shieldStats, setShieldStats] = useState<ShieldStats>({
    enabled: true,
    ready: false,
    blocked: 0,
    error: null,
  });
  const [sidebarView, setSidebarView] = useState<'studio' | 'chat' | 'desk' | null>(null);
  const [mediaState, setMediaState] = useState<Record<string, MediaTabState>>({});
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('general');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryTab, setLibraryTab] = useState<LibraryTab>('history');
  const [commandOpen, setCommandOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findResult, setFindResult] = useState<{ activeMatchOrdinal: number; matches: number } | null>(
    null,
  );
  const [findFocusRequest, setFindFocusRequest] = useState(0);
  const [addressFocusRequest, setAddressFocusRequest] = useState(0);
  const [hoverUrl, setHoverUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  const webviewsRef = useRef(new Map<string, PixelWebview>());
  const mediaStateRef = useRef<Record<string, MediaTabState>>({});
  mediaStateRef.current = mediaState;
  const mediaPollingRef = useRef(false);
  const updateEventRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const previousDownloadIdsRef = useRef(new Set<string>());
  const menuRef = useRef<(action: string) => void>(() => {});
  const newTabRef = useRef<(payload: NewTabPayload) => void>(() => {});
  const previousActiveRef = useRef<string | null>(null);

  const activeTab = useMemo(() => {
    if (!data) return null;
    return data.tabs.find((tab) => tab.id === data.activeTabId) || data.tabs[0] || null;
  }, [data]);

  const splitTab = useMemo(() => {
    if (!data || !data.splitTabId) return null;
    return data.tabs.find((tab) => tab.id === data.splitTabId && tab.id !== data.activeTabId) || null;
  }, [data]);

  const audioTabs = useMemo<ActiveAudioTab[]>(() => {
    if (!data) return [];
    const list: ActiveAudioTab[] = [];
    for (const tab of data.tabs) {
      if (tab.kind !== 'web') continue;
      const media = mediaState[tab.id];
      if (!media || (!media.audible && !media.playing)) continue;
      const title =
        media.title.trim() ||
        cleanMediaTitle(media.pageTitle || tab.title) ||
        tab.title ||
        hostOf(tab.url);
      const artist = media.artist.trim();
      if (!title && !artist) continue;
      list.push({
        tabId: tab.id,
        title,
        artist,
        pageTitle: media.pageTitle || tab.title,
        favicon: tab.favicon,
        url: tab.url,
        muted: tab.muted,
        audible: media.audible,
        playing: media.playing,
      });
    }
    const activeId = data.activeTabId;
    return [
      ...list.filter((item) => item.tabId === activeId),
      ...list.filter((item) => item.tabId !== activeId),
    ];
  }, [data?.activeTabId, data?.tabs, mediaState]);

  const audibleTabIds = useMemo(
    () => new Set(audioTabs.filter((tab) => tab.audible).map((tab) => tab.tabId)),
    [audioTabs],
  );

  const platform = window.pixel?.platform || 'web';
  const mac = platform === 'darwin';
  const mod = mac ? '⌘' : 'Ctrl+';
  const shift = mac ? '⇧' : 'Shift+';
  const historyShortcut = mac ? '⌘Y' : 'Ctrl+H';

  const showToast = useCallback((message: string) => {
    setToast({ id: Date.now() + Math.random(), message });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const registerWebview = useCallback((id: string, webview: PixelWebview | null) => {
    if (webview) webviewsRef.current.set(id, webview);
    else webviewsRef.current.delete(id);
  }, []);

  const getActiveTab = (): Tab | null => {
    const current = dataRef.current;
    if (!current) return null;
    return current.tabs.find((tab) => tab.id === current.activeTabId) || current.tabs[0] || null;
  };

  const getActiveWebview = (): PixelWebview | null => {
    const tab = getActiveTab();
    if (!tab || tab.kind !== 'web') return null;
    return webviewsRef.current.get(tab.id) || null;
  };

  const copyText = async (text: string, message: string) => {
    await window.pixel.copyText(text);
    showToast(message);
  };

  // -------------------------------------------------------------------------
  // Boot
  // -------------------------------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      try {
        const raw = await window.pixel.getState();
        if (cancelled) return;

        let tabs = (Array.isArray(raw.tabs) ? raw.tabs : []).map(hydrateTab);
        if (!raw.settings || raw.settings.startup !== 'restore' || tabs.length === 0) {
          tabs = [createTab()];
        }

        const activeTabId =
          tabs.find((tab) => tab.id === raw.activeTabId)?.id || tabs[0].id;
        const splitTabId =
          raw.splitTabId &&
          raw.splitTabId !== activeTabId &&
          tabs.some((tab) => tab.id === raw.splitTabId)
            ? raw.splitTabId
            : null;

        const prepared: AppData = {
          version: raw.version || 1,
          tabs,
          activeTabId,
          splitTabId,
          closedTabs: Array.isArray(raw.closedTabs) ? raw.closedTabs : [],
          bookmarks: Array.isArray(raw.bookmarks) ? raw.bookmarks : [],
          history: Array.isArray(raw.history) ? raw.history : [],
          notes: Array.isArray(raw.notes) ? raw.notes : [],
          workspaces: Array.isArray(raw.workspaces) ? raw.workspaces : [],
          activeWorkspaceId:
            typeof raw.activeWorkspaceId === 'string' &&
            Array.isArray(raw.workspaces) &&
            raw.workspaces.some((workspace) => workspace.id === raw.activeWorkspaceId)
              ? raw.activeWorkspaceId
              : null,
          settings: raw.settings,
          studio: raw.studio,
        };

        setData(prepared);
        setLoaded(true);
        if (!raw.settings.onboardingDone) setOnboardingOpen(true);

        void window.pixel
          .getDownloads()
          .then((list) => {
            if (cancelled) return;
            setDownloads(list);
            previousDownloadIdsRef.current = new Set(list.map((item) => item.id));
          })
          .catch(() => {});

        void window.pixel
          .getOverlayInfo()
          .then((info) => {
            if (!cancelled) setOverlayInfo(info);
          })
          .catch(() => {});

        void window.pixel
          .getAppInfo()
          .then((info) => {
            if (!cancelled) setAppInfo(info);
          })
          .catch(() => {});
      } catch (error) {
        if (cancelled) return;
        setLoadError(error instanceof Error ? error.message : String(error));
      }
    };

    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  // -------------------------------------------------------------------------
  // Tab actions
  // -------------------------------------------------------------------------

  const addTab = (
    url?: string,
    activate = true,
    meta?: { title?: string; favicon?: string },
  ): string => {
    const newTab = createTab({ url, ...meta });
    setData((prev) => {
      if (!prev) return prev;
      const currentIndex = prev.tabs.findIndex((tab) => tab.id === prev.activeTabId);
      const insertAt = currentIndex >= 0 ? currentIndex + 1 : prev.tabs.length;
      const tabs = [...prev.tabs];
      tabs.splice(insertAt, 0, newTab);
      const ordered = sortPinned(tabs);
      let nextActive = prev.activeTabId;
      if (activate || !prev.tabs.some((tab) => tab.id === nextActive)) nextActive = newTab.id;
      return {
        ...prev,
        tabs: ordered,
        activeTabId: nextActive,
        splitTabId: prev.splitTabId === nextActive ? null : prev.splitTabId,
      };
    });
    if (activate && newTab.kind === 'newtab') setAddressFocusRequest((value) => value + 1);
    setPopover(null);
    return newTab.id;
  };

  const activateTab = (id: string) => {
    const current = dataRef.current;
    if (!current) return;
    if (!current.tabs.some((tab) => tab.id === id)) return;
    if (id === current.activeTabId) return;
    setPopover(null);
    if (id === current.splitTabId) {
      setData((prev) => ({
        ...prev!,
        activeTabId: id,
        splitTabId: current.activeTabId,
      }));
    } else {
      setData((prev) => ({ ...prev!, activeTabId: id }));
    }
  };

  const closeTab = (tabId: string) => {
    const current = dataRef.current;
    if (!current) return;
    const index = current.tabs.findIndex((tab) => tab.id === tabId);
    if (index < 0) return;

    const closing = current.tabs[index];
    let remaining = current.tabs.filter((tab) => tab.id !== tabId);
    const closedTabs =
      closing.kind === 'web'
        ? [
            {
              url: closing.url,
              title: closing.title,
              favicon: closing.favicon,
              closedAt: Date.now(),
            },
            ...current.closedTabs,
          ].slice(0, 25)
        : current.closedTabs;

    let nextActive = current.activeTabId;
    let createdFresh = false;

    if (remaining.length === 0) {
      const fresh = createTab();
      remaining = [fresh];
      nextActive = fresh.id;
      createdFresh = true;
    } else if (!remaining.some((tab) => tab.id === nextActive)) {
      for (let i = index + 1; i < current.tabs.length; i += 1) {
        if (remaining.some((tab) => tab.id === current.tabs[i].id)) {
          nextActive = current.tabs[i].id;
          break;
        }
      }
      if (!remaining.some((tab) => tab.id === nextActive)) {
        for (let i = index - 1; i >= 0; i -= 1) {
          if (remaining.some((tab) => tab.id === current.tabs[i].id)) {
            nextActive = current.tabs[i].id;
            break;
          }
        }
      }
      if (!remaining.some((tab) => tab.id === nextActive)) nextActive = remaining[0].id;
    }

    let nextSplit = current.splitTabId;
    if (nextSplit && (nextSplit === tabId || nextSplit === nextActive)) nextSplit = null;
    if (nextSplit && !remaining.some((tab) => tab.id === nextSplit)) nextSplit = null;

    setData((prev) => ({
      ...prev!,
      tabs: remaining,
      activeTabId: nextActive,
      splitTabId: nextSplit,
      closedTabs,
    }));
    if (createdFresh) setAddressFocusRequest((value) => value + 1);
    setPopover(null);
  };

  const startSplitWithNewTab = () => {
    const current = dataRef.current;
    if (!current) return;
    const nextTab = createTab();
    const previousActive = current.activeTabId;
    setData((prev) => {
      if (!prev) return prev;
      const currentIndex = prev.tabs.findIndex((tab) => tab.id === prev.activeTabId);
      const insertAt = currentIndex >= 0 ? currentIndex + 1 : prev.tabs.length;
      const tabs = [...prev.tabs];
      tabs.splice(insertAt, 0, nextTab);
      return {
        ...prev,
        tabs: sortPinned(tabs),
        activeTabId: nextTab.id,
        splitTabId: previousActive,
      };
    });
    setAddressFocusRequest((value) => value + 1);
    setPopover(null);
  };

  const setSplitTab = (tabId: string) => {
    const current = dataRef.current;
    if (!current) return;
    if (tabId === current.activeTabId) return;
    setData((prev) => ({
      ...prev!,
      splitTabId: prev!.splitTabId === tabId ? null : tabId,
    }));
    setPopover(null);
  };

  const closeSplit = () => {
    setData((prev) => (prev ? { ...prev, splitTabId: null } : prev));
    setPopover(null);
  };

  const reorderTabs = (sourceId: string, targetId: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const from = prev.tabs.findIndex((tab) => tab.id === sourceId);
      const to = prev.tabs.findIndex((tab) => tab.id === targetId);
      if (from < 0 || to < 0 || from === to) return prev;
      const tabs = [...prev.tabs];
      const [moved] = tabs.splice(from, 1);
      tabs.splice(to, 0, moved);
      return { ...prev, tabs: sortPinned(tabs) };
    });
  };

  const reopenClosedTab = () => {
    const current = dataRef.current;
    if (!current) return;
    const closed = current.closedTabs[0];
    if (!closed) {
      showToast('Nothing to reopen yet.');
      return;
    }
    const nextTab = createTab({ url: closed.url, title: closed.title, favicon: closed.favicon });
    setData((prev) => {
      if (!prev) return prev;
      const currentIndex = prev.tabs.findIndex((tab) => tab.id === prev.activeTabId);
      const insertAt = currentIndex >= 0 ? currentIndex + 1 : prev.tabs.length;
      const tabs = [...prev.tabs];
      tabs.splice(insertAt, 0, nextTab);
      return {
        ...prev,
        tabs: sortPinned(tabs),
        activeTabId: nextTab.id,
        closedTabs: prev.closedTabs.slice(1),
        splitTabId: prev.splitTabId === nextTab.id ? null : prev.splitTabId,
      };
    });
    setPopover(null);
  };

  const navigateTab = (tabId: string, url: string) => {
    if (!isHttpUrl(url)) return;
    const current = dataRef.current;
    if (!current) return;
    const tab = current.tabs.find((item) => item.id === tabId);
    if (!tab) return;

    if (findOpen) closeFind();

    if (tab.kind === 'web') {
      const webview = webviewsRef.current.get(tabId);
      if (!webview) {
        // A missing guest should not leave the address bar promising a page it can't show.
        addTab(url, tabId === current.activeTabId);
        return;
      }
      setData((prev) => ({
        ...prev!,
        tabs: prev!.tabs.map((item) =>
          item.id === tabId ? { ...item, loading: true, error: null } : item,
        ),
      }));
      try {
        const result = webview.loadURL(url);
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch(() => {});
        }
      } catch {
        // did-fail-load will surface the issue.
      }
    } else {
      setData((prev) => ({
        ...prev!,
        tabs: prev!.tabs.map((item) =>
          item.id === tabId
            ? {
                ...item,
                kind: 'web',
                url,
                initialUrl: url,
                title: hostOf(url),
                favicon: '',
                loading: true,
                canGoBack: false,
                canGoForward: false,
                error: null,
                muted: false,
              }
            : item,
        ),
      }));
    }
    setPopover(null);
  };

  const navigateActive = (url: string) => {
    const current = dataRef.current;
    if (!current) return;
    navigateTab(current.activeTabId, url);
  };

  const goHome = () => {
    const current = dataRef.current;
    if (!current) return;
    const tab = getActiveTab();
    if (!tab) return;
    if (tab.kind === 'newtab') {
      setAddressFocusRequest((value) => value + 1);
      return;
    }
    const fresh = createTab();
    setData((prev) => ({
      ...prev!,
      tabs: prev!.tabs.map((item) =>
        item.id === tab.id ? { ...fresh, id: item.id } : item,
      ),
    }));
    if (findOpen) closeFind();
    setPopover(null);
  };

  const retryTab = (tabId: string) => {
    const current = dataRef.current;
    if (!current) return;
    const tab = current.tabs.find((item) => item.id === tabId);
    if (!tab) return;
    const webview = webviewsRef.current.get(tabId);
    setData((prev) => ({
      ...prev!,
      tabs: prev!.tabs.map((item) =>
        item.id === tabId ? { ...item, loading: true, error: null } : item,
      ),
    }));
    if (webview) {
      try {
        const result = webview.loadURL(tab.url);
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch(() => {});
        }
      } catch {
        // did-fail-load handles the message.
      }
    } else {
      addTab(tab.url, true);
    }
  };

  const reloadActive = () => {
    const tab = getActiveTab();
    if (!tab || tab.kind !== 'web') return;
    const webview = webviewsRef.current.get(tab.id);
    if (!webview) return;
    setData((prev) => ({
      ...prev!,
      tabs: prev!.tabs.map((item) =>
        item.id === tab.id ? { ...item, loading: true, error: null } : item,
      ),
    }));
    webview.reload();
  };

  const stopActive = () => {
    try {
      getActiveWebview()?.stop();
    } catch {
      // Ignore if the guest is gone.
    }
  };

  const goBack = () => {
    const webview = getActiveWebview();
    try {
      if (webview?.canGoBack()) webview.goBack();
    } catch {
      // Ignore.
    }
  };

  const goForward = () => {
    const webview = getActiveWebview();
    try {
      if (webview?.canGoForward()) webview.goForward();
    } catch {
      // Ignore.
    }
  };

  const zoomActive = (direction: 'in' | 'out' | 'reset') => {
    const webview = getActiveWebview();
    if (!webview) return;
    try {
      let factor = webview.getZoomFactor();
      if (direction === 'in') factor = Math.min(3, factor + 0.1);
      else if (direction === 'out') factor = Math.max(0.3, factor - 0.1);
      else factor = 1;
      webview.setZoomFactor(factor);
      showToast(`Zoom ${Math.round(factor * 100)}%`);
    } catch {
      // Ignore.
    }
  };

  const togglePinTab = (tabId: string) => {
    const tab = dataRef.current?.tabs.find((item) => item.id === tabId);
    if (!tab || tab.kind !== 'web') return;
    setData((prev) => {
      if (!prev) return prev;
      const tabs = prev.tabs.map((item) =>
        item.id === tabId ? { ...item, pinned: !item.pinned } : item,
      );
      return { ...prev, tabs: sortPinned(tabs) };
    });
    setPopover(null);
  };

  const toggleMuteTab = (tabId: string) => {
    const tab = dataRef.current?.tabs.find((item) => item.id === tabId);
    if (!tab || tab.kind !== 'web') return;
    const nextMuted = !tab.muted;
    try {
      webviewsRef.current.get(tabId)?.setAudioMuted(nextMuted);
    } catch {
      // The WebPane's muted sync will retry after the next render.
    }
    setData((prev) => ({
      ...prev!,
      tabs: prev!.tabs.map((item) =>
        item.id === tabId ? { ...item, muted: nextMuted } : item,
      ),
    }));
    setPopover(null);
  };

  const togglePictureInPicture = async () => {
    if (!activeTab || activeTab.kind !== 'web') {
      showToast('Open a video page to use picture in picture.');
      return;
    }
    const webview = webviewsRef.current.get(activeTab.id);
    const contentsId = webview?.getWebContentsId();
    if (!contentsId) {
      showToast('No page is ready for picture in picture.');
      return;
    }
    try {
      const result = await window.pixel.togglePictureInPicture(contentsId);
      if (!result.ok) {
        showToast(result.error || 'No video found on this page.');
      }
    } catch {
      showToast('Picture in picture could not start.');
    }
  };

  const duplicateTab = (tabId: string) => {
    const tab = dataRef.current?.tabs.find((item) => item.id === tabId);
    if (!tab) return;
    if (tab.kind === 'web') addTab(tab.url, true, { title: tab.title, favicon: tab.favicon });
    else addTab(undefined, true);
    setPopover(null);
  };

  const toggleBookmark = () => {
    const tab = getActiveTab();
    if (!tab || tab.kind !== 'web') {
      showToast('Open a page to bookmark it.');
      return;
    }
    const current = dataRef.current;
    if (!current) return;
    const existing = current.bookmarks.find((bookmark) => bookmark.url === tab.url);
    if (existing) {
      setData((prev) => ({
        ...prev!,
        bookmarks: prev!.bookmarks.filter((bookmark) => bookmark.id !== existing.id),
      }));
      showToast('Bookmark removed.');
    } else {
      setData((prev) => ({
        ...prev!,
        bookmarks: [
          {
            id: makeId(),
            title: tab.title || hostOf(tab.url),
            url: tab.url,
            favicon: tab.favicon,
            addedAt: Date.now(),
          },
          ...prev!.bookmarks,
        ],
      }));
      showToast('Saved to bookmarks.');
    }
    setPopover(null);
  };

  const closeFind = () => {
    try {
      getActiveWebview()?.stopFindInPage('clearSelection');
    } catch {
      // Ignore.
    }
    setFindOpen(false);
    setFindQuery('');
    setFindResult(null);
  };

  const openFind = () => {
    const tab = getActiveTab();
    if (!tab || tab.kind !== 'web') {
      showToast('Find in Page works on web pages.');
      return;
    }
    setFindOpen(true);
    setFindFocusRequest((value) => value + 1);
  };

  const handleFindChange = (nextQuery: string) => {
    setFindQuery(nextQuery);
    const webview = getActiveWebview();
    if (!webview) return;
    try {
      if (!nextQuery.trim()) {
        webview.stopFindInPage('clearSelection');
        setFindResult(null);
        return;
      }
      webview.findInPage(nextQuery, { forward: true, findNext: false });
    } catch {
      // Ignore.
    }
  };

  const findStep = (forward: boolean) => {
    const query = findQuery.trim();
    const webview = getActiveWebview();
    if (!query || !webview) return;
    try {
      webview.findInPage(query, { forward, findNext: true });
    } catch {
      // Ignore.
    }
  };

  const openStage = async () => {
    const tab = getActiveTab();
    if (!tab || tab.kind !== 'web' || !tab.url) {
      showToast('Open a web page first, then send it to Stage.');
      return;
    }
    const result = await window.pixel.openStage(tab.url).catch(() => ({ ok: false }));
    if (result.ok) showToast('Stage window ready. Capture “Pixel Stage” in OBS.');
    else showToast('Could not open the Stage window.');
    setPopover(null);
  };

  const triggerTestAlert = async () => {
    const current = dataRef.current;
    if (!current) return;
    const result = await window.pixel
      .triggerAlert({
        eyebrow: current.studio.alert.eyebrow,
        message: current.studio.alert.message,
        duration: 3600,
        sound: current.studio.alert.sound,
      })
      .catch(() => ({ ok: false }));
    if (result.ok) showToast('Test alert sent to your overlays.');
    else showToast('Overlay server is not available.');
  };

  // -------------------------------------------------------------------------
  // Webview events
  // -------------------------------------------------------------------------

  const handleWebviewEvent = (tabId: string, event: WebviewEvent) => {
    if (event.type === 'find-result') {
      setFindResult({ activeMatchOrdinal: event.activeMatchOrdinal, matches: event.matches });
      return;
    }
    if (event.type === 'target-url') {
      setHoverUrl(event.url || null);
      return;
    }

    setData((prev) => {
      if (!prev) return prev;
      const currentTab = prev.tabs.find((tab) => tab.id === tabId);
      if (!currentTab) return prev;

      switch (event.type) {
        case 'start-loading':
          return {
            ...prev,
            tabs: prev.tabs.map((tab) =>
              tab.id === tabId ? { ...tab, loading: true, error: null } : tab,
            ),
          };

        case 'stop-loading':
          return {
            ...prev,
            tabs: prev.tabs.map((tab) =>
              tab.id === tabId ? { ...tab, loading: false } : tab,
            ),
          };

        case 'nav-state':
          return {
            ...prev,
            tabs: prev.tabs.map((tab) =>
              tab.id === tabId
                ? { ...tab, canGoBack: event.canGoBack, canGoForward: event.canGoForward }
                : tab,
            ),
          };

        case 'navigate': {
          const url = event.url;
          const tabs = prev.tabs.map((tab) =>
            tab.id === tabId
              ? {
                  ...tab,
                  url,
                  // A page without a <title> should not keep showing the old site's
                  // title forever, so fall back to the host until a title arrives.
                  title: event.inPage ? tab.title : hostOf(url),
                  error: null,
                  favicon: event.inPage
                    ? tab.favicon
                    : prev.history.find((item) => item.url === url)?.favicon || '',
                }
              : tab,
          );
          if (!isHttpUrl(url)) return { ...prev, tabs };

          const existing = prev.history.find((item) => item.url === url);
          const title = existing?.title || hostOf(url);
          const entry: HistoryEntry = {
            id: existing?.id || makeId(),
            title,
            url,
            favicon: existing?.favicon || '',
            visitedAt: Date.now(),
          };
          return {
            ...prev,
            tabs,
            history: [entry, ...prev.history.filter((item) => item.url !== url)].slice(
              0,
              RECENT_LIMIT,
            ),
          };
        }

        case 'title': {
          const title = event.title || currentTab.title;
          const url = currentTab.url;
          return {
            ...prev,
            tabs: prev.tabs.map((tab) => (tab.id === tabId ? { ...tab, title } : tab)),
            history: url
              ? prev.history.map((entry) =>
                  entry.url === url ? { ...entry, title, favicon: currentTab.favicon || entry.favicon } : entry,
                )
              : prev.history,
            bookmarks: url
              ? prev.bookmarks.map((bookmark) =>
                  bookmark.url === url
                    ? { ...bookmark, title, favicon: currentTab.favicon || bookmark.favicon }
                    : bookmark,
                )
              : prev.bookmarks,
          };
        }

        case 'favicon': {
          const icon = event.favicons.find(Boolean) || '';
          if (!icon) return prev;
          const url = currentTab.url;
          return {
            ...prev,
            tabs: prev.tabs.map((tab) => (tab.id === tabId ? { ...tab, favicon: icon } : tab)),
            history: url
              ? prev.history.map((entry) =>
                  entry.url === url ? { ...entry, favicon: icon } : entry,
                )
              : prev.history,
            bookmarks: url
              ? prev.bookmarks.map((bookmark) =>
                  bookmark.url === url ? { ...bookmark, favicon: icon } : bookmark,
                )
              : prev.bookmarks,
          };
        }

        case 'fail':
          return {
            ...prev,
            tabs: prev.tabs.map((tab) =>
              tab.id === tabId
                ? {
                    ...tab,
                    loading: false,
                    error: {
                      code: event.code,
                      description: event.description,
                      url: event.url || currentTab.url,
                    },
                  }
                : tab,
            ),
          };

        case 'crashed':
          return {
            ...prev,
            tabs: prev.tabs.map((tab) =>
              tab.id === tabId
                ? {
                    ...tab,
                    loading: false,
                    error: {
                      code: 0,
                      description: 'The page stopped responding. Reload to try it again.',
                      url: tab.url,
                    },
                  }
                : tab,
            ),
          };

        default:
          return prev;
      }
    });
  };

  menuRef.current = (action: string) => {
    const current = dataRef.current;
    if (!current) return;
    if (onboardingOpen) return;

    setPopover(null);

    const keepModal = new Set([
      'open-settings',
      'open-about',
      'open-accounts',
      'open-library',
      'open-bookmarks',
      'open-history',
    ]);
    if (!keepModal.has(action)) {
      setSettingsOpen(false);
      setLibraryOpen(false);
    }
    if (commandOpen && action !== 'open-command-palette') {
      setCommandOpen(false);
    }

    if (action === 'open-command-palette') {
      if (commandOpen) {
        closeCommandPalette(true);
      } else {
        openCommandPalette();
      }
      return;
    }

    if (action === 'new-tab') {
      addTab();
      return;
    }
    if (action === 'close-tab') {
      const active = getActiveTab();
      if (active) closeTab(active.id);
      return;
    }
    if (action === 'reopen-tab') {
      reopenClosedTab();
      return;
    }
    if (action === 'focus-address') {
      setAddressFocusRequest((value) => value + 1);
      return;
    }
    if (action === 'bookmark') {
      toggleBookmark();
      return;
    }
    if (action === 'back') {
      goBack();
      return;
    }
    if (action === 'forward') {
      goForward();
      return;
    }
    if (action === 'reload') {
      reloadActive();
      return;
    }
    if (action === 'force-reload') {
      const webview = getActiveWebview();
      try {
        webview?.reloadIgnoringCache();
      } catch {
        // Ignore.
      }
      return;
    }
    if (action === 'stop') {
      stopActive();
      return;
    }
    if (action === 'zoom-in') {
      zoomActive('in');
      return;
    }
    if (action === 'zoom-out') {
      zoomActive('out');
      return;
    }
    if (action === 'zoom-reset') {
      zoomActive('reset');
      return;
    }
    if (action === 'find') {
      openFind();
      return;
    }
    if (action === 'open-stage') {
      void openStage();
      return;
    }
    if (action === 'toggle-studio') {
      setSidebarView((view) => (view === 'studio' ? null : 'studio'));
      return;
    }
    if (action === 'toggle-chat') {
      setSidebarView((view) => (view === 'chat' ? null : 'chat'));
      return;
    }
    if (action === 'toggle-desk') {
      toggleDesk();
      return;
    }
    if (action === 'capture-page') {
      void capturePageScreenshot();
      return;
    }
    if (action === 'open-accounts') {
      openSettings('accounts');
      return;
    }
    if (action === 'check-for-updates') {
      void checkUpdates(true);
      return;
    }
    if (action === 'open-settings') {
      openSettings('general');
      return;
    }
    if (action === 'open-about') {
      openSettings('about');
      return;
    }
    if (action === 'open-library' || action === 'open-bookmarks') {
      openLibrary('bookmarks');
      return;
    }
    if (action === 'open-history') {
      openLibrary('history');
      return;
    }
    if (action === 'open-downloads') {
      setPopover({ kind: 'downloads', ...anchorFor('downloads') });
      return;
    }
    if (action === 'open-split') {
      setPopover({ kind: 'split', ...anchorFor('split') });
      return;
    }
    if (action === 'next-tab') {
      if (current.tabs.length < 2) return;
      const index = current.tabs.findIndex((tab) => tab.id === current.activeTabId);
      const next = current.tabs[(index + 1 + current.tabs.length) % current.tabs.length];
      if (next) activateTab(next.id);
      return;
    }
    if (action === 'prev-tab') {
      if (current.tabs.length < 2) return;
      const index = current.tabs.findIndex((tab) => tab.id === current.activeTabId);
      const previous =
        current.tabs[(index - 1 + current.tabs.length) % current.tabs.length];
      if (previous) activateTab(previous.id);
      return;
    }
    if (action.startsWith('select-tab-')) {
      const rawIndex = Number(action.slice('select-tab-'.length));
      if (!Number.isFinite(rawIndex)) return;
      const target =
        rawIndex === 9
          ? current.tabs[current.tabs.length - 1]
          : current.tabs[rawIndex - 1];
      if (target) activateTab(target.id);
    }
  };

  newTabRef.current = (payload: NewTabPayload) => {
    addTab(payload.url, payload.activate);
  };

  // -------------------------------------------------------------------------
  // Settings, library, data and UI helpers
  // -------------------------------------------------------------------------

  const updateSettings = (patch: Partial<Settings>) => {
    setData((prev) => (prev ? { ...prev, settings: { ...prev.settings, ...patch } } : prev));
  };

  const setShield = async (enabled: boolean) => {
    setData((prev) =>
      prev ? { ...prev, settings: { ...prev.settings, shieldEnabled: enabled } } : prev,
    );
    setShieldStats((previous) => ({ ...previous, enabled }));
    try {
      const stats = await window.pixel.setShieldEnabled(enabled);
      setShieldStats(stats);
      showToast(enabled ? 'Privacy Shield is on.' : 'Privacy Shield is paused.');
    } catch {
      showToast('Could not update Privacy Shield.');
    }
  };

  const clearBrowsingData = async () => {
    try {
      const result = await window.pixel.clearBrowsingData();
      if (!result.cleared) return;
      setData((prev) => (prev ? { ...prev, history: [] } : prev));
      setDownloads([]);
      setFindOpen(false);
      setFindQuery('');
      setFindResult(null);
      showToast('Browsing data cleared.');
    } catch {
      showToast('Could not clear browsing data.');
    }
  };

  const openSettings = (tab: SettingsTab) => {
    setLibraryOpen(false);
    setSettingsTab(tab);
    setSettingsOpen(true);
    setPopover(null);
  };

  const openLibrary = (tab: LibraryTab) => {
    setSettingsOpen(false);
    setLibraryTab(tab);
    setLibraryOpen(true);
    setPopover(null);
  };

  const openCommandPalette = () => {
    setPopover(null);
    setSettingsOpen(false);
    setLibraryOpen(false);
    setCommandOpen(true);
  };

  const closeCommandPalette = (restoreFocus = false) => {
    setCommandOpen(false);
    if (!restoreFocus) return;
    window.requestAnimationFrame(() => {
      try {
        const webview = getActiveWebview();
        if (webview) {
          webview.focus();
          return;
        }
        if (getActiveTab()?.kind === 'newtab') {
          document
            .querySelector<HTMLInputElement>('.pane.is-active .newtab-search input')
            ?.focus();
        }
      } catch {
        // Focus restoration is best-effort.
      }
    });
  };

  const removeHistory = (id: string) => {
    setData((prev) =>
      prev ? { ...prev, history: prev.history.filter((entry) => entry.id !== id) } : prev,
    );
  };

  const clearHistory = () => {
    setData((prev) => (prev ? { ...prev, history: [] } : prev));
    showToast('History cleared.');
  };

  const removeBookmark = (id: string) => {
    setData((prev) =>
      prev ? { ...prev, bookmarks: prev.bookmarks.filter((bookmark) => bookmark.id !== id) } : prev,
    );
    showToast('Bookmark removed.');
  };

  const finishOnboarding = () => {
    setOnboardingOpen(false);
    updateSettings({ onboardingDone: true });
  };

  const clearRecentAlerts = () => setRecentAlerts([]);

  const checkUpdates = async (notify = false) => {
    try {
      const next = await window.pixel.checkForUpdates();
      if (!next) {
        if (notify) showToast('Could not check for updates.');
        return;
      }
      setUpdate(next);
      if (!notify) return;
      if (next.status === 'available') {
        showToast(next.version ? `Update ${next.version} is available.` : 'An update is available.');
      } else if (next.status === 'up-to-date') {
        showToast('Pixel is up to date.');
      } else if (next.status === 'unsupported') {
        showToast('This build cannot check for updates. Download the newest release from GitHub.');
      } else if (next.status === 'error') {
        showToast('Could not check for updates.');
      }
    } catch {
      if (notify) showToast('Could not check for updates.');
    }
  };

  const downloadUpdate = async () => {
    try {
      const result = await window.pixel.downloadUpdate();
      if (!result.ok) showToast('Could not start the update download.');
    } catch {
      showToast('Could not start the update download.');
    }
  };

  const installUpdate = async () => {
    try {
      const result = await window.pixel.installUpdate();
      if (!result.ok) showToast('The update is not ready to install yet.');
    } catch {
      showToast('The update is not ready to install yet.');
    }
  };

  const openUpdateRelease = async () => {
    try {
      const result = await window.pixel.openUpdateRelease();
      if (!result.ok) showToast('Could not open the update download.');
    } catch {
      showToast('Could not open the update download.');
    }
  };

  const clearSiteData = async () => {
    try {
      const result = await window.pixel.clearSiteData();
      if (result.cleared) showToast('Signed out of all sites. Reload open tabs to see it.');
    } catch {
      showToast('Could not clear site sign-ins.');
    }
  };

  const toggleStudio = () => {
    setSidebarView((view) => (view === 'studio' ? null : 'studio'));
    setPopover(null);
  };

  const toggleChat = () => {
    setSidebarView((view) => (view === 'chat' ? null : 'chat'));
    setPopover(null);
  };

  const toggleDesk = () => {
    setSidebarView((view) => (view === 'desk' ? null : 'desk'));
    setPopover(null);
  };

  const updateNotes = (notes: Note[]) => {
    setData((prev) => (prev ? { ...prev, notes } : prev));
  };

  const readActiveSelection = async (): Promise<SelectionCapture | null> => {
    const tab = getActiveTab();
    if (!tab || tab.kind !== 'web') return null;
    const webview = getActiveWebview();
    if (!webview) return null;
    try {
      const raw = await webview.executeJavaScript(
        `(() => { const selection = window.getSelection(); return selection ? selection.toString() : ''; })()`,
      );
      const text = String(raw || '').trim().slice(0, 6000);
      return { title: tab.title || hostOf(tab.url), url: tab.url, text };
    } catch {
      return null;
    }
  };

  const saveWorkspace = (rawName: string): WorkspaceResult => {
    const current = dataRef.current;
    if (!current) return { ok: false, error: 'Pixel is still loading.' };
    if (current.tabs.filter((tab) => tab.kind === 'web').length === 0) {
      return { ok: false, error: 'Open at least one web page to save a workspace.' };
    }
    const name = rawName.trim().slice(0, 60);
    if (!name) return { ok: false, error: 'Name this workspace first.' };
    const snapshot = snapshotTabsForWorkspace(current.tabs, current.activeTabId, current.splitTabId);
    const existing = current.workspaces.find(
      (workspace) => workspace.name.toLowerCase() === name.toLowerCase(),
    );
    if (existing) {
      const updated: Workspace = { ...existing, ...snapshot, savedAt: Date.now() };
      setData((prev) =>
        prev
          ? {
              ...prev,
              workspaces: prev.workspaces.map((workspace) =>
                workspace.id === existing.id ? updated : workspace,
              ),
              activeWorkspaceId: existing.id,
            }
          : prev,
      );
      showToast(`Updated workspace “${existing.name}”.`);
      return { ok: true, name: existing.name, updated: true };
    }
    if (current.workspaces.length >= 40) {
      return { ok: false, error: 'You can keep up to 40 workspaces.' };
    }
    const workspace: Workspace = {
      id: makeId(),
      name,
      ...snapshot,
      savedAt: Date.now(),
    };
    setData((prev) =>
      prev
        ? {
            ...prev,
            workspaces: [workspace, ...prev.workspaces],
            activeWorkspaceId: workspace.id,
          }
        : prev,
    );
    showToast(`Saved workspace “${name}”.`);
    return { ok: true, name };
  };

  const openWorkspace = (id: string): WorkspaceResult => {
    const current = dataRef.current;
    if (!current) return { ok: false, error: 'Pixel is still loading.' };
    const target = current.workspaces.find((workspace) => workspace.id === id);
    if (!target) return { ok: false, error: 'That workspace no longer exists.' };
    if (current.activeWorkspaceId === id) {
      return { ok: false, error: 'That workspace is already open.' };
    }
    const preparedTabs = tabsFromWorkspace(target);
    if (!preparedTabs) return { ok: false, error: 'That workspace has no tabs.' };

    const currentWebTabs = current.tabs.filter((tab) => tab.kind === 'web');
    let workspaces = current.workspaces;
    let previousName: string | null = null;
    if (currentWebTabs.length > 0) {
      const snapshot = snapshotTabsForWorkspace(
        current.tabs,
        current.activeTabId,
        current.splitTabId,
      );
      if (current.activeWorkspaceId) {
        const activeWorkspace = workspaces.find(
          (workspace) => workspace.id === current.activeWorkspaceId,
        );
        if (activeWorkspace) {
          workspaces = workspaces.map((workspace) =>
            workspace.id === activeWorkspace.id
              ? { ...workspace, ...snapshot, savedAt: Date.now() }
              : workspace,
          );
          previousName = activeWorkspace.name;
        }
      } else {
        const previousNameUnique = uniqueWorkspaceName(workspaces, 'Previous session');
        const previousWorkspace: Workspace = {
          id: makeId(),
          name: previousNameUnique,
          ...snapshot,
          savedAt: Date.now(),
        };
        workspaces = [previousWorkspace, ...workspaces];
        previousName = previousWorkspace.name;
      }
    }

    if (findOpen) closeFind();
    setData((prev) =>
      prev
        ? {
            ...prev,
            tabs: preparedTabs.tabs,
            activeTabId: preparedTabs.activeTabId,
            splitTabId: preparedTabs.splitTabId,
            workspaces,
            activeWorkspaceId: target.id,
          }
        : prev,
    );
    setPopover(null);
    showToast(
      previousName
        ? `Opened “${target.name}”. Current tabs saved to “${previousName}”.`
        : `Opened “${target.name}”.`,
    );
    return { ok: true, name: target.name, previousName };
  };

  const updateWorkspace = (id: string): WorkspaceResult => {
    const current = dataRef.current;
    if (!current) return { ok: false, error: 'Pixel is still loading.' };
    const workspace = current.workspaces.find((item) => item.id === id);
    if (!workspace) return { ok: false, error: 'That workspace no longer exists.' };
    if (current.tabs.filter((tab) => tab.kind === 'web').length === 0) {
      return { ok: false, error: 'Open at least one web page to update a workspace.' };
    }
    const snapshot = snapshotTabsForWorkspace(current.tabs, current.activeTabId, current.splitTabId);
    setData((prev) =>
      prev
        ? {
            ...prev,
            workspaces: prev.workspaces.map((item) =>
              item.id === id ? { ...item, ...snapshot, savedAt: Date.now() } : item,
            ),
          }
        : prev,
    );
    showToast(`Updated workspace “${workspace.name}”.`);
    return { ok: true, name: workspace.name, updated: true };
  };

  const deleteWorkspace = (id: string) => {
    const current = dataRef.current;
    if (!current) return;
    const workspace = current.workspaces.find((item) => item.id === id);
    if (!workspace) return;
    setData((prev) =>
      prev
        ? {
            ...prev,
            workspaces: prev.workspaces.filter((item) => item.id !== id),
            activeWorkspaceId: prev.activeWorkspaceId === id ? null : prev.activeWorkspaceId,
          }
        : prev,
    );
    showToast(`Deleted workspace “${workspace.name}”.`);
  };

  const capturePageScreenshot = async () => {
    const current = dataRef.current;
    if (!current) return;
    const tab = current.tabs.find((item) => item.id === current.activeTabId) || current.tabs[0];
    if (!tab || tab.kind !== 'web') {
      showToast('Open a web page to capture it.');
      return;
    }
    const webview = webviewsRef.current.get(tab.id);
    if (!webview) {
      showToast('The page is not ready to capture yet.');
      return;
    }
    try {
      const result = await window.pixel.capturePage(
        webview.getWebContentsId(),
        tab.title || hostOf(tab.url),
      );
      if (!result.ok) {
        showToast(result.error || 'The page could not be captured.');
        return;
      }
      showToast(
        result.copied
          ? `Screenshot saved to ${result.location || 'Pixel Captures'} and copied.`
          : `Screenshot saved to ${result.location || 'Pixel Captures'}.`,
      );
    } catch {
      showToast('The page could not be captured.');
    }
  };

  const anchorFor = (kind: AnchorKind) => {
    const ids: Record<AnchorKind, string> = {
      main: 'pixel-menu-button',
      split: 'pixel-split-button',
      shield: 'pixel-shield-button',
      downloads: 'pixel-menu-button',
    };
    const rect = document.getElementById(ids[kind])?.getBoundingClientRect();
    return {
      top: rect ? rect.bottom + 8 : 100,
      right: rect ? Math.max(12, window.innerWidth - rect.right) : 16,
    };
  };

  const togglePopoverAt = (kind: AnchorKind) => {
    setPopover((previous) =>
      previous?.kind === kind ? null : { ...anchorFor(kind), kind },
    );
  };

  const openDownloadFile = async (id: string) => {
    const result = await window.pixel.openDownload(id).catch(() => ({
      ok: false,
      error: 'Could not open that file.',
    }));
    if (!result.ok) showToast(result.error || 'Could not open that file.');
  };

  const showDownloadFile = async (id: string) => {
    await window.pixel.showDownload(id).catch(() => {});
  };

  const removeDownload = async (id: string) => {
    await window.pixel.removeDownload(id).catch(() => {});
  };

  const clearDownloadList = async () => {
    await window.pixel.clearDownloads().catch(() => {});
  };

  const copyObsUrl = () => {
    if (!overlayInfo) {
      showToast('Overlay server is not available.');
      return;
    }
    void copyText(`${overlayInfo.baseUrl}/overlay/bundle`, 'OBS Browser Source URL copied.');
  };

  // -------------------------------------------------------------------------
  // Effects
  // -------------------------------------------------------------------------

  useEffect(() => {
    const offMenu = window.pixel.onMenuAction((action) => menuRef.current(action));
    const offNewTab = window.pixel.onNewTabRequest((payload) => newTabRef.current(payload));
    const offDownloads = window.pixel.onDownloadUpdate((list) => {
      const previous = previousDownloadIdsRef.current;
      const firstNew = list.find((item) => !previous.has(item.id));
      previousDownloadIdsRef.current = new Set(list.map((item) => item.id));
      setDownloads(list);
      if (firstNew) showToast(`Download started: ${firstNew.filename}`);
    });
    const offAlert = window.pixel.onAlert((alert) => {
      setRecentAlerts((previous) => [
        alert,
        ...previous.filter((item) => item.id !== alert.id),
      ].slice(0, 6));
    });

    return () => {
      if (typeof offMenu === 'function') offMenu();
      if (typeof offNewTab === 'function') offNewTab();
      if (typeof offDownloads === 'function') offDownloads();
      if (typeof offAlert === 'function') offAlert();
    };
  }, [showToast]);

  useEffect(() => {
    updateEventRef.current = false;
    const offUpdate = window.pixel.onUpdateState((next) => {
      updateEventRef.current = true;
      setUpdate(next);
    });
    window.pixel
      .getUpdateState()
      .then((next) => {
        if (!updateEventRef.current) setUpdate(next);
      })
      .catch(() => {});
    return () => {
      if (typeof offUpdate === 'function') offUpdate();
    };
  }, []);

  useEffect(() => {
    if (update?.status === 'downloaded' && update.version) {
      setDismissedUpdateVersion((current) => (current === update.version ? null : current));
    }
  }, [update?.status, update?.version]);

  useEffect(() => {
    if (!loaded) return;
    window.pixel.notifyRendererReady();
  }, [loaded]);

  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      if (dataRef.current) void window.pixel.saveState(serializeData(dataRef.current)).catch(() => {});
    }, 250);
    return () => window.clearTimeout(timer);
  }, [loaded, data]);

  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      if (dataRef.current) {
        void window.pixel.updateStudio(dataRef.current.studio).catch(() => {});
      }
    }, 90);
    return () => window.clearTimeout(timer);
  }, [loaded, data?.studio]);

  useEffect(() => {
    if (!loaded) return;
    const flush = () => {
      if (dataRef.current) {
        void window.pixel.saveState(serializeData(dataRef.current)).catch(() => {});
      }
    };
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
    };
  }, [loaded]);

  useEffect(() => {
    const root = document.documentElement;
    const settings = data?.settings;
    const customAccent = normalizeHexColor(settings?.customAccent || '');
    if (customAccent) {
      const colors = accentColorsFromHex(customAccent);
      root.dataset.accent = 'custom';
      root.style.setProperty('--accent', colors.accent);
      root.style.setProperty('--accent-rgb', colors.accentRgb);
      root.style.setProperty('--accent-2', colors.accent2);
      root.style.setProperty('--accent-2-rgb', colors.accent2Rgb);
    } else {
      root.dataset.accent = settings?.accent || 'violet';
      for (const property of ['--accent', '--accent-rgb', '--accent-2', '--accent-2-rgb']) {
        root.style.removeProperty(property);
      }
    }
    root.dataset.reduceMotion = settings?.reduceMotion ? 'true' : 'false';
    root.dataset.compact = settings?.compactMode ? 'true' : 'false';
  }, [
    data?.settings.accent,
    data?.settings.customAccent,
    data?.settings.reduceMotion,
    data?.settings.compactMode,
  ]);

  useEffect(() => {
    if (!activeTab) {
      document.title = 'Pixel';
      return;
    }
    document.title = `${activeTab.kind === 'newtab' ? 'New Tab' : activeTab.title || 'Pixel'} — Pixel`;
  }, [activeTab?.id, activeTab?.kind, activeTab?.title]);

  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const stats = await window.pixel.getShieldStats();
        if (!cancelled) setShieldStats(stats);
      } catch {
        // Ignore transient IPC failures.
      }
    };
    void poll();
    const timer = window.setInterval(poll, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [loaded]);

  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    const poll = async () => {
      if (mediaPollingRef.current) return;
      mediaPollingRef.current = true;
      try {
        const current = dataRef.current;
        if (!current) return;
        const next: Record<string, MediaTabState> = {};
        for (const tab of current.tabs) {
          if (tab.kind !== 'web') continue;
          const webview = webviewsRef.current.get(tab.id);
          if (!webview) continue;
          let audible = false;
          try {
            audible = Boolean(webview.isCurrentlyAudible());
          } catch {
            // Webviews can disappear while iterating.
          }
          const known = mediaStateRef.current[tab.id];
          if (!audible && tab.id !== current.activeTabId && !known) continue;
          let info: any = null;
          try {
            info = await webview.executeJavaScript(MEDIA_SCRIPT);
          } catch {
            // The page may be mid-navigation or use an inaccessible frame.
          }
          if (cancelled) return;
          const playing = Boolean(info?.playing) || audible;
          if (!audible && !playing) continue;
          next[tab.id] = {
            tabId: tab.id,
            audible,
            playing,
            title: String(info?.title || '').slice(0, 160),
            artist: String(info?.artist || '').slice(0, 160),
            pageTitle: String(info?.pageTitle || tab.title || '').slice(0, 300),
          };
        }
        if (cancelled) return;
        if (JSON.stringify(mediaStateRef.current) !== JSON.stringify(next)) {
          setMediaState(next);
        }
      } finally {
        mediaPollingRef.current = false;
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [loaded]);

  useEffect(() => {
    if (!loaded || !data?.settings.autoNowPlaying || audioTabs.length === 0) return;
    const current = dataRef.current;
    if (!current) return;
    const pick =
      audioTabs.find((item) => item.tabId === current.activeTabId) || audioTabs[0];
    if (!pick) return;
    const title = pick.title.trim().slice(0, 140);
    const artist = pick.artist.trim().slice(0, 140);
    if (!title && !artist) return;
    if (title === current.studio.nowPlaying.title && artist === current.studio.nowPlaying.artist) {
      return;
    }
    setData((prev) =>
      prev
        ? {
            ...prev,
            studio: {
              ...prev.studio,
              nowPlaying: { ...prev.studio.nowPlaying, title, artist },
            },
          }
        : prev,
    );
  }, [audioTabs, data?.activeTabId, data?.settings.autoNowPlaying, loaded]);

  useEffect(() => {
    if (!popover) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setPopover(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [popover]);

  useEffect(() => {
    if (!loaded || !activeTab || activeTab.kind !== 'web') return;
    const webview = webviewsRef.current.get(activeTab.id);
    if (!webview) return;
    const timer = window.setTimeout(() => {
      try {
        webview.focus();
      } catch {
        // Ignore if the guest was destroyed.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loaded, activeTab?.id, activeTab?.kind]);

  useEffect(() => {
    if (!loaded) return;
    const previous = previousActiveRef.current;
    previousActiveRef.current = data?.activeTabId || null;
    if (previous && previous !== data?.activeTabId) {
      const webview = webviewsRef.current.get(previous);
      try {
        webview?.stopFindInPage('clearSelection');
      } catch {
        // The guest may already be gone.
      }
      setFindOpen(false);
      setFindQuery('');
      setFindResult(null);
      setHoverUrl(null);
    }
  }, [data?.activeTabId, loaded]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  if (loadError) {
    return (
      <div className={`app platform-${platform}`}>
        <div className="fatal-screen">
          <div className="fatal-icon">
            <TriangleAlert size={28} />
          </div>
          <p className="eyebrow">STARTUP ERROR</p>
          <h1>Pixel couldn&apos;t open its workspace.</h1>
          <p>{loadError}</p>
          <button type="button" className="button primary" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!loaded || !data || !activeTab) {
    return (
      <div className={`app platform-${platform}`}>
        <Splash />
      </div>
    );
  }

  const isBookmarked = data.bookmarks.some(
    (bookmark) => activeTab.kind === 'web' && bookmark.url === activeTab.url,
  );
  const isLive = Boolean(data.studio.live.running);
  const activeId = activeTab.id;
  const showUpdateBanner = Boolean(
    update &&
      update.version &&
      dismissedUpdateVersion !== update.version &&
      ['available', 'downloading', 'downloaded', 'error'].includes(update.status),
  );

  const commandItems: CommandEntry[] = [];
  if (commandOpen) {
    const pushAction = (entry: Omit<CommandEntry, 'group'>) => {
      commandItems.push({ ...entry, group: 'Actions' });
    };

    pushAction({
      id: 'action-new-tab',
      label: 'New tab',
      detail: 'Open a fresh tab',
      shortcut: `${mod}T`,
      icon: <Plus size={15} />,
      run: () => addTab(),
    });
    pushAction({
      id: 'action-toggle-studio',
      label: 'Toggle Studio',
      detail: 'Stream controls, overlays and OBS links',
      shortcut: `${mod}${shift}B`,
      icon: <Clapperboard size={15} />,
      run: toggleStudio,
    });
    pushAction({
      id: 'action-toggle-chat',
      label: 'Toggle chat dock',
      detail: 'Multi-service chat dock',
      shortcut: `${mod}${shift}K`,
      icon: <MessageSquare size={15} />,
      run: toggleChat,
    });
    pushAction({
      id: 'action-toggle-desk',
      label: 'Creator desk',
      detail: 'Notes and saved tab sets',
      shortcut: `${mod}${shift}D`,
      icon: <NotebookPen size={15} />,
      run: toggleDesk,
    });
    pushAction({
      id: 'action-auto-now-playing',
      label: data.settings.autoNowPlaying ? 'Turn off auto now playing' : 'Turn on auto now playing',
      detail: 'Sync Studio with media playing in your tabs',
      icon: <Music2 size={15} />,
      run: () => updateSettings({ autoNowPlaying: !data.settings.autoNowPlaying }),
    });
    pushAction({
      id: 'action-open-stage',
      label: 'Open Stage',
      detail: 'Clean capture window for OBS',
      shortcut: `${mod}${shift}S`,
      icon: <MonitorUp size={15} />,
      run: () => void openStage(),
    });
    pushAction({
      id: 'action-accounts',
      label: 'Accounts & sign-ins',
      detail: 'Twitch, YouTube, Kick and more',
      icon: <UserRound size={15} />,
      keywords: 'login sign in twitch youtube kick google discord x tiktok',
      run: () => openSettings('accounts'),
    });
    pushAction({
      id: 'action-focus-address',
      label: 'Focus address bar',
      detail: 'Type a URL or search',
      shortcut: `${mod}L`,
      icon: <TextCursorInput size={15} />,
      run: () => setAddressFocusRequest((value) => value + 1),
    });
    pushAction({
      id: 'action-find',
      label: 'Find in page',
      detail: 'Search the current page',
      shortcut: `${mod}F`,
      icon: <Search size={15} />,
      run: openFind,
    });
    pushAction({
      id: 'action-new-split',
      label: 'New split view',
      detail: 'Show a second page beside this one',
      icon: <Columns2 size={15} />,
      run: () => setPopover({ kind: 'split', ...anchorFor('split') }),
    });
    pushAction({
      id: 'action-history',
      label: 'History',
      detail: 'Browse and search your history',
      shortcut: historyShortcut,
      icon: <HistoryIcon size={15} />,
      run: () => openLibrary('history'),
    });
    pushAction({
      id: 'action-bookmarks',
      label: 'Bookmarks',
      detail: 'Open your saved pages',
      shortcut: `${mod}${shift}O`,
      icon: <BookmarkIcon size={15} />,
      run: () => openLibrary('bookmarks'),
    });
    pushAction({
      id: 'action-downloads',
      label: 'Downloads',
      detail: 'Recent downloads',
      shortcut: `${mod}J`,
      icon: <Download size={15} />,
      run: () => setPopover({ kind: 'downloads', ...anchorFor('downloads') }),
    });
    pushAction({
      id: 'action-settings',
      label: 'Settings',
      detail: 'General, appearance, accounts and privacy',
      shortcut: `${mod},`,
      icon: <SettingsIcon size={15} />,
      run: () => openSettings('general'),
    });
    pushAction({
      id: 'action-reopen',
      label: 'Reopen closed tab',
      detail: 'Bring back the most recently closed page',
      shortcut: `${mod}${shift}T`,
      icon: <RotateCw size={15} />,
      run: reopenClosedTab,
    });

    if (activeTab.kind === 'web') {
      pushAction({
        id: 'action-bookmark',
        label: isBookmarked ? 'Remove bookmark' : 'Bookmark this page',
        detail: isBookmarked ? 'Remove the current page from bookmarks' : 'Save the current page',
        shortcut: `${mod}D`,
        icon: <BookmarkIcon size={15} />,
        run: toggleBookmark,
      });
      pushAction({
        id: 'action-pin',
        label: activeTab.pinned ? 'Unpin current tab' : 'Pin current tab',
        icon: activeTab.pinned ? <PinOff size={15} /> : <Pin size={15} />,
        run: () => togglePinTab(activeId),
      });
      pushAction({
        id: 'action-mute',
        label: activeTab.muted ? 'Unmute current tab' : 'Mute current tab',
        icon: activeTab.muted ? <Volume2 size={15} /> : <VolumeX size={15} />,
        run: () => toggleMuteTab(activeId),
      });
      pushAction({
        id: 'action-picture-in-picture',
        label: 'Picture in picture',
        detail: 'Float the current video in its own window',
        icon: <PictureInPicture2 size={15} />,
        run: () => void togglePictureInPicture(),
      });
      pushAction({
        id: 'action-capture',
        label: 'Capture page screenshot',
        detail: 'Save a PNG and copy it',
        shortcut: `${mod}${shift}E`,
        icon: <Camera size={15} />,
        run: () => void capturePageScreenshot(),
      });
      pushAction({
        id: 'action-reload',
        label: 'Reload page',
        detail: 'Refresh the current tab',
        shortcut: `${mod}R`,
        icon: <RotateCw size={15} />,
        run: reloadActive,
      });
    }

    pushAction({
      id: 'action-check-updates',
      label: 'Check for updates',
      detail: 'Ask GitHub Releases for a newer build',
      icon: <RefreshCw size={15} />,
      run: () => void checkUpdates(true),
    });
    pushAction({
      id: 'action-about',
      label: 'About Pixel',
      icon: <Info size={15} />,
      run: () => openSettings('about'),
    });

    for (const tab of data.tabs) {
      commandItems.push({
        id: `tab-${tab.id}`,
        group: 'Tabs',
        label: tab.title || (tab.kind === 'newtab' ? 'New Tab' : hostOf(tab.url)),
        detail: tab.kind === 'newtab' ? 'New Tab' : prettyPath(tab.url),
        keywords: tab.url,
        icon: (
          <SiteIcon
            favicon={tab.favicon}
            newTab={tab.kind === 'newtab'}
            error={Boolean(tab.error)}
            size={15}
          />
        ),
        run: () => activateTab(tab.id),
      });
    }

    for (const workspace of data.workspaces) {
      if (workspace.id === data.activeWorkspaceId) continue;
      commandItems.push({
        id: `workspace-${workspace.id}`,
        group: 'Workspaces',
        label: workspace.name,
        detail: `${workspace.tabs.length} ${workspace.tabs.length === 1 ? 'page' : 'pages'}`,
        keywords: 'workspace tab set',
        icon: <LayoutGrid size={15} />,
        run: () => {
          const result = openWorkspace(workspace.id);
          if (!result.ok && result.error) showToast(result.error);
        },
      });
    }

    for (const entry of data.history) {
      commandItems.push({
        id: `history-${entry.id}`,
        group: 'History',
        label: entry.title || hostOf(entry.url),
        detail: prettyPath(entry.url),
        keywords: entry.url,
        icon: <SiteIcon favicon={entry.favicon} size={15} />,
        run: () => addTab(entry.url, true),
      });
    }

    for (const bookmark of data.bookmarks) {
      commandItems.push({
        id: `bookmark-${bookmark.id}`,
        group: 'Bookmarks',
        label: bookmark.title || hostOf(bookmark.url),
        detail: prettyPath(bookmark.url),
        keywords: bookmark.url,
        icon: <SiteIcon favicon={bookmark.favicon} size={15} />,
        run: () => addTab(bookmark.url, true),
      });
    }
  }

  const popoverStyle: CSSProperties | undefined = popover
    ? 'x' in popover
      ? { left: popover.x, top: popover.y }
      : { top: popover.top, right: popover.right }
    : undefined;

  const tabForMenu =
    popover?.kind === 'tab'
      ? data.tabs.find((tab) => tab.id === popover.tabId) || null
      : null;

  const contextTabIsSplit = Boolean(tabForMenu && data.splitTabId === tabForMenu.id);
  const contextTabIsActive = Boolean(tabForMenu && data.activeTabId === tabForMenu.id);

  const renderPopover = () => {
    if (!popover) return null;

    if (popover.kind === 'main') {
      return (
        <div className="popover menu-popover" style={popoverStyle} role="menu" aria-label="Pixel menu">
          <MenuButton
            icon={Plus}
            label="New tab"
            shortcut={`${mod}T`}
            onClick={() => {
              setPopover(null);
              addTab();
            }}
          />
          <MenuButton
            icon={Columns2}
            label="New split view"
            onClick={() => {
              setPopover({ kind: 'split', ...anchorFor('split') });
            }}
          />
          <MenuButton
            icon={CommandIcon}
            label="Command palette"
            shortcut={`${mod}K`}
            onClick={() => openCommandPalette()}
          />
          <div className="menu-sep" />
          <MenuButton
            icon={HistoryIcon}
            label="History"
            shortcut={historyShortcut}
            onClick={() => openLibrary('history')}
          />
          <MenuButton
            icon={BookmarkIcon}
            label="Bookmarks"
            shortcut={`${mod}${shift}O`}
            onClick={() => openLibrary('bookmarks')}
          />
          <MenuButton
            icon={Download}
            label="Downloads"
            shortcut={`${mod}J`}
            onClick={() => setPopover({ kind: 'downloads', ...anchorFor('downloads') })}
          />
          <MenuButton
            icon={Search}
            label="Find in page"
            shortcut={`${mod}F`}
            onClick={() => {
              setPopover(null);
              openFind();
            }}
          />
          <div className="menu-sep" />
          <MenuButton
            icon={Camera}
            label="Capture page"
            shortcut={`${mod}${shift}E`}
            disabled={activeTab.kind !== 'web'}
            onClick={() => {
              setPopover(null);
              void capturePageScreenshot();
            }}
          />
          <MenuButton
            icon={MonitorUp}
            label="Open Stage window"
            shortcut={`${mod}${shift}S`}
            onClick={() => {
              setPopover(null);
              void openStage();
            }}
          />
          <MenuButton
            icon={Clapperboard}
            label="Studio"
            shortcut={`${mod}${shift}B`}
            onClick={() => {
              setPopover(null);
              toggleStudio();
            }}
          />
          <MenuButton
            icon={MessageSquare}
            label="Chat dock"
            shortcut={`${mod}${shift}K`}
            onClick={() => {
              setPopover(null);
              toggleChat();
            }}
          />
          <MenuButton
            icon={NotebookPen}
            label="Creator desk"
            shortcut={`${mod}${shift}D`}
            onClick={() => {
              setPopover(null);
              toggleDesk();
            }}
          />
          <MenuButton
            icon={UserRound}
            label="Accounts"
            onClick={() => openSettings('accounts')}
          />
          <MenuButton
            icon={SettingsIcon}
            label="Settings"
            shortcut={`${mod},`}
            onClick={() => openSettings('general')}
          />
          <div className="menu-sep" />
          <MenuButton
            icon={RefreshCw}
            label="Check for updates"
            onClick={() => {
              setPopover(null);
              void checkUpdates(true);
            }}
          />
          <MenuButton
            icon={Info}
            label="About Pixel"
            onClick={() => openSettings('about')}
          />
        </div>
      );
    }

    if (popover.kind === 'split') {
      const otherTabs = data.tabs.filter((tab) => tab.id !== activeTab.id);
      return (
        <div className="popover split-popover" style={popoverStyle}>
          <div className="popover-head">
            <div>
              <p className="eyebrow">SPLIT VIEW</p>
              <h3>Two pages, one window</h3>
            </div>
            <button
              type="button"
              className="icon-button small"
              onClick={() => setPopover(null)}
              aria-label="Close split menu"
            >
              <X size={15} />
            </button>
          </div>
          {splitTab && (
            <MenuButton
              icon={X}
              label="Close split view"
              onClick={() => {
                closeSplit();
              }}
            />
          )}
          <div className="split-list-label">Choose a tab to show beside this page</div>
          <div className="split-tab-list">
            {otherTabs.length === 0 ? (
              <p className="popover-empty">
                No other tabs open yet. Start with a new tab and type a page for the right side.
              </p>
            ) : (
              otherTabs.map((tab) => {
                const isChosen = data.splitTabId === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    className={`split-tab-row ${isChosen ? 'is-chosen' : ''}`}
                    onClick={() => setSplitTab(tab.id)}
                  >
                    <span className="split-tab-icon">
                      <SiteIcon favicon={tab.favicon} newTab={tab.kind === 'newtab'} size={16} />
                    </span>
                    <span className="split-tab-copy">
                      <span>{tab.title || (tab.kind === 'newtab' ? 'New Tab' : hostOf(tab.url))}</span>
                      <small>{tab.kind === 'newtab' ? 'New Tab' : prettyPath(tab.url)}</small>
                    </span>
                    {isChosen && <Check size={15} className="split-chosen-check" />}
                  </button>
                );
              })
            )}
          </div>
          <div className="menu-sep" />
          <MenuButton
            icon={Plus}
            label="New tab in split view"
            onClick={() => startSplitWithNewTab()}
          />
        </div>
      );
    }

    if (popover.kind === 'shield') {
      return (
        <div className="popover shield-popover" style={popoverStyle}>
          <div className="shield-popover-head">
            <div className="shield-popover-title">
              <span className={`shield-badge ${shieldStats.enabled ? 'is-on' : ''}`}>
                {shieldStats.ready ? <ShieldCheck size={18} /> : <Shield size={18} />}
              </span>
              <div>
                <p className="eyebrow">PRIVACY</p>
                <h3>Shield</h3>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={shieldStats.enabled}
              aria-label="Toggle Privacy Shield"
              className={`switch ${shieldStats.enabled ? 'is-on' : ''}`}
              onClick={() => void setShield(!shieldStats.enabled)}
            >
              <span />
            </button>
          </div>
          <div className="shield-big-number">
            {compactNumber(shieldStats.blocked)}
            <span>blocked this session</span>
          </div>
          <p className="shield-status-line">
            {!shieldStats.ready
              ? 'Loading filter lists…'
              : shieldStats.enabled
                ? 'Ads and trackers are being filtered on every tab.'
                : 'Shield is paused. You can turn it back on any time.'}
          </p>
          {shieldStats.error && (
            <p className="shield-error">Shield failed to load: {shieldStats.error}</p>
          )}
          <div className="shield-popover-foot">
            <span className="shield-engine">Ghostery filter engine</span>
            <button type="button" className="text-button" onClick={() => openSettings('privacy')}>
              Privacy settings
            </button>
          </div>
        </div>
      );
    }

    if (popover.kind === 'downloads') {
      return (
        <div className="popover downloads-popover" style={popoverStyle} onMouseDown={(event) => event.stopPropagation()}>
          <DownloadsPanel
            downloads={downloads}
            onOpen={(id) => void openDownloadFile(id)}
            onShow={(id) => void showDownloadFile(id)}
            onRemove={(id) => void removeDownload(id)}
            onClear={() => void clearDownloadList()}
            onClose={() => setPopover(null)}
          />
        </div>
      );
    }

    if (popover.kind === 'tab' && tabForMenu) {
      return (
        <div className="popover context-popover" style={popoverStyle} role="menu">
          <div className="context-head">
            <span className="context-head-icon">
              <SiteIcon
                favicon={tabForMenu.favicon}
                newTab={tabForMenu.kind === 'newtab'}
                size={16}
              />
            </span>
            <span>{tabForMenu.title || (tabForMenu.kind === 'newtab' ? 'New Tab' : hostOf(tabForMenu.url))}</span>
          </div>
          {tabForMenu.kind === 'web' && (
            <MenuButton
              icon={RotateCw}
              label="Reload"
              onClick={() => {
                try {
                  webviewsRef.current.get(tabForMenu.id)?.reload();
                } catch {
                  // Ignore.
                }
                setPopover(null);
              }}
            />
          )}
          <MenuButton
            icon={Plus}
            label="Duplicate tab"
            onClick={() => duplicateTab(tabForMenu.id)}
          />
          <MenuButton
            icon={tabForMenu.pinned ? PinOff : Pin}
            label={tabForMenu.pinned ? 'Unpin tab' : 'Pin tab'}
            disabled={tabForMenu.kind === 'newtab'}
            onClick={() => togglePinTab(tabForMenu.id)}
          />
          <MenuButton
            icon={tabForMenu.muted ? VolumeX : Volume2}
            label={tabForMenu.muted ? 'Unmute tab' : 'Mute tab'}
            disabled={tabForMenu.kind === 'newtab'}
            onClick={() => toggleMuteTab(tabForMenu.id)}
          />
          <MenuButton
            icon={Columns2}
            label={
              contextTabIsActive
                ? 'Add to split view'
                : contextTabIsSplit
                  ? 'Remove from split view'
                  : 'Add to split view'
            }
            disabled={contextTabIsActive}
            onClick={() => {
              if (contextTabIsSplit) closeSplit();
              else setSplitTab(tabForMenu.id);
            }}
          />
          <MenuButton
            icon={Copy}
            label="Copy page URL"
            disabled={tabForMenu.kind === 'newtab'}
            onClick={() => {
              void copyText(tabForMenu.url, 'Page URL copied.');
              setPopover(null);
            }}
          />
          <div className="menu-sep" />
          <MenuButton
            icon={X}
            label="Close tab"
            danger
            onClick={() => closeTab(tabForMenu.id)}
          />
        </div>
      );
    }

    return null;
  };

  return (
    <div
      className={`app platform-${platform} ${data.settings.reduceMotion ? 'reduce-motion' : ''}`}
    >
      <TabStrip
        tabs={data.tabs}
        activeTabId={activeId}
        splitTabId={splitTab?.id || null}
        audibleTabIds={audibleTabIds}
        live={data.studio.live}
        onSelectTab={activateTab}
        onCloseTab={closeTab}
        onNewTab={() => addTab()}
        onReorder={reorderTabs}
        onContextMenu={(tabId, x, y) => {
          setPopover({
            kind: 'tab',
            tabId,
            x: Math.min(x, window.innerWidth - 250),
            y: Math.min(y, window.innerHeight - 380),
          });
        }}
        onLiveClick={() => {
          setSidebarView('studio');
          setPopover(null);
        }}
      />

      <Toolbar
        activeTab={activeTab}
        settings={data.settings}
        bookmarks={data.bookmarks}
        history={data.history}
        isBookmarked={isBookmarked}
        shieldStats={shieldStats}
        studioOpen={sidebarView === 'studio'}
        chatOpen={sidebarView === 'chat'}
        deskOpen={sidebarView === 'desk'}
        splitOpen={Boolean(splitTab)}
        focusRequest={addressFocusRequest}
        onBack={goBack}
        onForward={goForward}
        onReload={reloadActive}
        onStop={stopActive}
        onHome={goHome}
        onNavigate={navigateActive}
        onToggleBookmark={toggleBookmark}
        onOpenShield={() => togglePopoverAt('shield')}
        onTogglePictureInPicture={() => void togglePictureInPicture()}
        onCapturePage={() => void capturePageScreenshot()}
        onOpenSplit={() => togglePopoverAt('split')}
        onOpenStage={() => void openStage()}
        onToggleChat={toggleChat}
        onToggleStudio={toggleStudio}
        onToggleDesk={toggleDesk}
        onOpenMainMenu={() => togglePopoverAt('main')}
      />

      {showUpdateBanner && update && (
        <UpdateBanner
          update={update}
          onDownload={() => void downloadUpdate()}
          onInstall={() => void installUpdate()}
          onOpenRelease={() => void openUpdateRelease()}
          onDismiss={() => setDismissedUpdateVersion(update.version)}
        />
      )}

      <div className="workspace">
        <main className="content">
          <div className={`content-load-bar ${activeTab.loading ? 'is-loading' : ''}`} />
          {findOpen && (
            <FindBar
              query={findQuery}
              result={findResult}
              focusRequest={findFocusRequest}
              onChange={handleFindChange}
              onNext={() => findStep(true)}
              onPrev={() => findStep(false)}
              onClose={closeFind}
            />
          )}

          {splitTab && (
            <div className="split-banner">
              <span className="split-banner-label">
                <Columns2 size={14} />
                Split view
              </span>
              <span className="split-banner-title">
                {splitTab.title || (splitTab.kind === 'newtab' ? 'New Tab' : hostOf(splitTab.url))}
              </span>
              <div className="split-banner-actions">
                <button
                  type="button"
                  className="text-button"
                  onClick={() => activateTab(splitTab.id)}
                  title="Swap the two panes"
                >
                  Swap
                </button>
                <button
                  type="button"
                  className="split-close"
                  onClick={closeSplit}
                  aria-label="Close split view"
                  title="Close split view"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}

          <div className={`panes ${splitTab ? 'is-split' : ''}`}>
            {data.tabs.map((tab) => {
              const isActive = tab.id === activeId;
              const isSplit = tab.id === splitTab?.id;
              const isVisible = isActive || isSplit;
              return (
                <section
                  key={tab.id}
                  className={`pane ${isVisible ? 'is-visible' : 'is-hidden'} ${isActive ? 'is-active' : ''} ${isSplit ? 'is-split' : ''}`}
                  aria-hidden={!isVisible}
                >
                  {tab.kind === 'web' ? (
                    // Webviews stay mounted when their pane is hidden so tabs keep
                    // their page state, background audio and window.open opener
                    // relationships alive until they are actually closed.
                    <WebPane
                      tab={tab}
                      registerWebview={registerWebview}
                      onEvent={handleWebviewEvent}
                      onOpenTab={(url, activate) => addTab(url, activate)}
                      onHoverUrl={setHoverUrl}
                      onRetry={retryTab}
                    />
                  ) : isVisible ? (
                    <NewTab
                      isActive={isActive}
                      studio={data.studio}
                      overlayInfo={overlayInfo}
                      history={data.history}
                      settings={data.settings}
                      onNavigate={(url, newWindow) => {
                        if (newWindow) addTab(url, true);
                        else navigateTab(tab.id, url);
                      }}
                      onOpenStudio={() => {
                        setSidebarView('studio');
                        setPopover(null);
                      }}
                      onOpenAccounts={() => openSettings('accounts')}
                      onCopyOverlay={copyObsUrl}
                    />
                  ) : null}
                </section>
              );
            })}
          </div>

          {hoverUrl && <div className="hover-url">{hoverUrl}</div>}
        </main>

        {sidebarView === 'studio' && (
          <Studio
            studio={data.studio}
            overlayInfo={overlayInfo}
            settings={data.settings}
            onClose={() => setSidebarView(null)}
            onStudioChange={(studio: StudioState) =>
              setData((prev) => (prev ? { ...prev, studio } : prev))
            }
            onSettingsChange={updateSettings}
            onOpenUrl={(url) => addTab(url, true)}
            onOpenChatDock={() => setSidebarView('chat')}
            onOpenAccounts={() => openSettings('accounts')}
            audioTabs={audioTabs}
            onActivateTab={activateTab}
            onToggleTabMute={toggleMuteTab}
            recentAlerts={recentAlerts}
            onClearRecentAlerts={clearRecentAlerts}
            onCopy={(text, message) => void copyText(text, message)}
            onTestAlert={() => void triggerTestAlert()}
            onToast={showToast}
          />
        )}

        {sidebarView === 'chat' && (
          <ChatDock
            settings={data.settings}
            onSettingsChange={updateSettings}
            onClose={() => setSidebarView(null)}
            onOpenUrl={(url) => addTab(url, true)}
            onOpenAccounts={() => openSettings('accounts')}
          />
        )}

        {sidebarView === 'desk' && (
          <DeskPanel
            notes={data.notes}
            onNotesChange={updateNotes}
            workspaces={data.workspaces}
            activeWorkspaceId={data.activeWorkspaceId}
            activeTab={activeTab}
            currentTabCount={data.tabs.filter((tab) => tab.kind === 'web').length}
            onClose={() => setSidebarView(null)}
            onCaptureSelection={readActiveSelection}
            onSaveWorkspace={saveWorkspace}
            onOpenWorkspace={openWorkspace}
            onUpdateWorkspace={updateWorkspace}
            onDeleteWorkspace={deleteWorkspace}
            onCopy={(text, message) => void copyText(text, message)}
          />
        )}
      </div>

      {popover && (
        <>
          <div
            className="popover-scrim"
            onMouseDown={() => setPopover(null)}
            onContextMenu={(event) => {
              event.preventDefault();
              setPopover(null);
            }}
          />
          {renderPopover()}
        </>
      )}

      {toast && (
        <div className="toast" role="status" key={toast.id}>
          <span className="toast-dot" />
          {toast.message}
        </div>
      )}

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        settings={data.settings}
        shieldStats={shieldStats}
        overlayInfo={overlayInfo}
        appInfo={appInfo}
        onClose={() => setSettingsOpen(false)}
        onSettingsChange={updateSettings}
        onShieldToggle={(enabled) => void setShield(enabled)}
        onClearData={clearBrowsingData}
        onClearSiteData={clearSiteData}
        onOpenUrl={(url) => {
          setSettingsOpen(false);
          addTab(url, true);
        }}
        update={update}
        onCheckUpdate={() => void checkUpdates(true)}
        onDownloadUpdate={() => void downloadUpdate()}
        onInstallUpdate={() => void installUpdate()}
        onOpenUpdateRelease={() => void openUpdateRelease()}
        onCopy={(text, message) => void copyText(text, message)}
      />

      <LibraryModal
        open={libraryOpen}
        initialTab={libraryTab}
        history={data.history}
        bookmarks={data.bookmarks}
        onClose={() => setLibraryOpen(false)}
        onNavigate={(url) => addTab(url, true)}
        onRemoveHistory={removeHistory}
        onRemoveBookmark={removeBookmark}
        onClearHistory={clearHistory}
      />

      {commandOpen && (
        <CommandPalette
          open={commandOpen}
          commands={commandItems}
          searchEngine={data.settings.searchEngine}
          onNavigate={navigateActive}
          onClose={closeCommandPalette}
        />
      )}

      {onboardingOpen && <Onboarding onDone={finishOnboarding} />}

      <div className="sr-only" aria-live="polite">
        {isLive ? 'Stream is live' : 'Stream is offline'}
      </div>
    </div>
  );
}
