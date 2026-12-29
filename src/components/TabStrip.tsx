import { useRef } from 'react';
import { LoaderCircle, Plus, Volume2, VolumeX, X } from 'lucide-react';
import type { StudioState, Tab } from '../types';
import { formatDuration, liveElapsed } from '../lib/format';
import { useNow } from '../lib/hooks';
import { PixelMark } from './Logo';
import { SiteIcon } from './SiteIcon';

interface TabStripProps {
  tabs: Tab[];
  activeTabId: string;
  splitTabId: string | null;
  audibleTabIds: Set<string>;
  live: StudioState['live'];
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: () => void;
  onReorder: (sourceId: string, targetId: string) => void;
  onContextMenu: (tabId: string, x: number, y: number) => void;
  onLiveClick: () => void;
}

export function TabStrip({
  tabs,
  activeTabId,
  splitTabId,
  audibleTabIds,
  live,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onReorder,
  onContextMenu,
  onLiveClick,
}: TabStripProps) {
  const now = useNow(Boolean(live.running));
  const dragIdRef = useRef<string | null>(null);
  const isMac = window.pixel.platform === 'darwin';

  return (
    <header className="titlebar">
      <div className="titlebar-brand" aria-hidden="true">
        <PixelMark size={22} />
      </div>

      <div className="tab-strip" role="tablist" aria-label="Open tabs">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const isSplit = tab.id === splitTabId;
          const title = tab.title || (tab.kind === 'newtab' ? 'New Tab' : tab.url);

          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              className={[
                'tab',
                isActive ? 'is-active' : '',
                tab.pinned ? 'is-pinned' : '',
                isSplit ? 'is-split' : '',
                tab.loading ? 'is-loading' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              title={title}
              draggable
              onClick={() => onSelectTab(tab.id)}
              onAuxClick={(event) => {
                if (event.button === 1) {
                  event.preventDefault();
                  onCloseTab(tab.id);
                }
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                onContextMenu(tab.id, event.clientX, event.clientY);
              }}
              onDragStart={(event) => {
                dragIdRef.current = tab.id;
                event.dataTransfer.setData('text/plain', tab.id);
                event.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(event) => {
                if (dragIdRef.current && dragIdRef.current !== tab.id) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                const sourceId = event.dataTransfer.getData('text/plain') || dragIdRef.current;
                dragIdRef.current = null;
                if (sourceId && sourceId !== tab.id) onReorder(sourceId, tab.id);
              }}
              onDragEnd={() => {
                dragIdRef.current = null;
              }}
            >
              <span className="tab-favicon">
                {tab.loading ? (
                  <LoaderCircle size={14} className="spin" />
                ) : (
                  <SiteIcon
                    favicon={tab.favicon}
                    size={15}
                    newTab={tab.kind === 'newtab'}
                    error={Boolean(tab.error)}
                  />
                )}
              </span>
              {!tab.pinned && (
                <>
                  <span className="tab-title">{title}</span>
                  {isSplit && <span className="tab-split-dot" title="Open in split view" />}
                  {tab.muted ? (
                    <span className="tab-muted-icon" title="Tab is muted">
                      <VolumeX size={12} />
                    </span>
                  ) : (
                    audibleTabIds.has(tab.id) && (
                      <span className="tab-audio-icon" title="Tab is playing audio">
                        <Volume2 size={12} />
                      </span>
                    )
                  )}
                  <button
                    type="button"
                    className="tab-close"
                    aria-label={`Close ${title}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                  >
                    <X size={13} />
                  </button>
                </>
              )}
              {tab.pinned && tab.muted && <span className="tab-muted-dot" />}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="new-tab-button no-drag"
        onClick={onNewTab}
        aria-label="New tab"
        title={`New tab (${isMac ? '⌘T' : 'Ctrl+T'})`}
      >
        <Plus size={17} />
      </button>

      <div className="titlebar-spacer" onDoubleClick={onNewTab} />

      {live.running && (
        <button type="button" className="live-pill no-drag" onClick={onLiveClick} title="Open Studio">
          <span className="live-dot" />
          <span className="live-pill-label">LIVE</span>
          <span className="live-pill-time">{formatDuration(liveElapsed(live, now))}</span>
        </button>
      )}

      <div className="titlebar-window-space" aria-hidden="true" />
    </header>
  );
}
