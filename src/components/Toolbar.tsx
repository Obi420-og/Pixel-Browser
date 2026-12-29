import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Clapperboard,
  Columns2,
  Ellipsis,
  House,
  MessageSquare,
  MonitorUp,
  NotebookPen,
  PictureInPicture2,
  RotateCw,
  X,
} from 'lucide-react';
import type { Bookmark, HistoryEntry, Settings, ShieldStats, Tab } from '../types';
import { AddressBar } from './AddressBar';

interface ToolbarProps {
  activeTab: Tab;
  settings: Settings;
  bookmarks: Bookmark[];
  history: HistoryEntry[];
  isBookmarked: boolean;
  shieldStats: ShieldStats;
  studioOpen: boolean;
  chatOpen: boolean;
  deskOpen: boolean;
  splitOpen: boolean;
  focusRequest: number;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onStop: () => void;
  onHome: () => void;
  onNavigate: (url: string) => void;
  onToggleBookmark: () => void;
  onOpenShield: () => void;
  onTogglePictureInPicture: () => void;
  onCapturePage: () => void;
  onOpenSplit: () => void;
  onOpenStage: () => void;
  onToggleChat: () => void;
  onToggleStudio: () => void;
  onToggleDesk: () => void;
  onOpenMainMenu: () => void;
}

export function Toolbar({
  activeTab,
  settings,
  bookmarks,
  history,
  isBookmarked,
  shieldStats,
  studioOpen,
  chatOpen,
  deskOpen,
  splitOpen,
  focusRequest,
  onBack,
  onForward,
  onReload,
  onStop,
  onHome,
  onNavigate,
  onToggleBookmark,
  onOpenShield,
  onTogglePictureInPicture,
  onCapturePage,
  onOpenSplit,
  onOpenStage,
  onToggleChat,
  onToggleStudio,
  onToggleDesk,
  onOpenMainMenu,
}: ToolbarProps) {
  const canGoBack = activeTab.kind === 'web' && Boolean(activeTab.canGoBack);
  const canGoForward = activeTab.kind === 'web' && Boolean(activeTab.canGoForward);
  const loading = Boolean(activeTab.loading);
  const isWeb = activeTab.kind === 'web';
  const isMac = window.pixel.platform === 'darwin';
  const mod = isMac ? '⌘' : 'Ctrl+';
  const shift = isMac ? '⇧' : 'Shift+';

  return (
    <div className="toolbar">
      <div className="nav-cluster">
        <button
          type="button"
          className="icon-button"
          onClick={onBack}
          disabled={!canGoBack}
          title={`Back (${isMac ? '⌘[' : 'Alt+←'})`}
          aria-label="Back"
        >
          <ArrowLeft size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={onForward}
          disabled={!canGoForward}
          title={`Forward (${isMac ? '⌘]' : 'Alt+→'})`}
          aria-label="Forward"
        >
          <ArrowRight size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={loading ? onStop : onReload}
          disabled={!isWeb}
          title={loading ? 'Stop loading' : `Reload (${mod}R)`}
          aria-label={loading ? 'Stop loading' : 'Reload'}
        >
          {loading ? <X size={17} /> : <RotateCw size={17} />}
        </button>
        <button
          type="button"
          className="icon-button home-button"
          onClick={onHome}
          title="New tab home"
          aria-label="Home"
        >
          <House size={17} />
        </button>
      </div>

      <AddressBar
        activeTab={activeTab}
        settings={settings}
        bookmarks={bookmarks}
        history={history}
        isBookmarked={isBookmarked}
        shieldStats={shieldStats}
        focusRequest={focusRequest}
        onNavigate={onNavigate}
        onToggleBookmark={onToggleBookmark}
        onOpenShield={onOpenShield}
      />

      <div className="toolbar-cluster">
        <button
          type="button"
          className="icon-button"
          onClick={onCapturePage}
          disabled={!isWeb}
          title={`Capture page (${mod}${shift}E)`}
          aria-label="Capture page"
        >
          <Camera size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={onTogglePictureInPicture}
          disabled={!isWeb}
          title="Picture in picture"
          aria-label="Picture in picture"
        >
          <PictureInPicture2 size={18} />
        </button>
        <button
          type="button"
          id="pixel-split-button"
          className={`icon-button ${splitOpen ? 'is-active' : ''}`}
          onClick={onOpenSplit}
          title="Split view"
          aria-label="Split view"
        >
          <Columns2 size={18} />
        </button>
        <button
          type="button"
          className="icon-button stage-button"
          onClick={onOpenStage}
          title="Open clean Stage window for OBS"
          aria-label="Open Stage window"
        >
          <MonitorUp size={18} />
          <span className="stage-button-label">Stage</span>
        </button>
        <button
          type="button"
          className={`chat-button ${chatOpen ? 'is-active' : ''}`}
          onClick={onToggleChat}
          title={`Chat dock (${mod}${shift}K)`}
          aria-label="Toggle chat dock"
        >
          <MessageSquare size={17} />
          <span className="chat-button-label">Chat</span>
        </button>
        <button
          type="button"
          className={`studio-button ${studioOpen ? 'is-active' : ''}`}
          onClick={onToggleStudio}
          title={`Studio (${mod}${shift}B)`}
          aria-label="Toggle Studio"
        >
          <Clapperboard size={17} />
          <span>Studio</span>
        </button>
        <button
          type="button"
          className={`icon-button desk-button ${deskOpen ? 'is-active' : ''}`}
          onClick={onToggleDesk}
          title={`Creator desk (${mod}${shift}D)`}
          aria-label="Toggle creator desk"
        >
          <NotebookPen size={18} />
        </button>
        <button
          type="button"
          id="pixel-menu-button"
          className="icon-button"
          onClick={onOpenMainMenu}
          title="Menu"
          aria-label="Open menu"
        >
          <Ellipsis size={20} />
        </button>
      </div>
    </div>
  );
}
