import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark as BookmarkIcon,
  History as HistoryIcon,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Bookmark, HistoryEntry } from '../types';
import { formatRelativeTime, historyGroup, prettyDate } from '../lib/format';
import { prettyPath } from '../lib/navigation';
import { SiteIcon } from './SiteIcon';

export type LibraryTab = 'history' | 'bookmarks';

interface LibraryModalProps {
  open: boolean;
  initialTab: LibraryTab;
  history: HistoryEntry[];
  bookmarks: Bookmark[];
  onClose: () => void;
  onNavigate: (url: string) => void;
  onRemoveHistory: (id: string) => void;
  onRemoveBookmark: (id: string) => void;
  onClearHistory: () => void;
}

const GROUP_ORDER = ['Today', 'Yesterday', 'Earlier this week', 'Older'] as const;

export function LibraryModal({
  open,
  initialTab,
  history,
  bookmarks,
  onClose,
  onNavigate,
  onRemoveHistory,
  onRemoveBookmark,
  onClearHistory,
}: LibraryModalProps) {
  const [tab, setTab] = useState<LibraryTab>(initialTab);
  const [query, setQuery] = useState('');
  const [confirmingClear, setConfirmingClear] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setQuery('');
    setConfirmingClear(false);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (confirmingClear) setConfirmingClear(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmingClear, onClose, open]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredHistory = useMemo(
    () =>
      history.filter((entry) => {
        if (!normalizedQuery) return true;
        return (
          entry.title.toLowerCase().includes(normalizedQuery) ||
          entry.url.toLowerCase().includes(normalizedQuery)
        );
      }),
    [history, normalizedQuery],
  );

  const filteredBookmarks = useMemo(
    () =>
      bookmarks.filter((bookmark) => {
        if (!normalizedQuery) return true;
        return (
          bookmark.title.toLowerCase().includes(normalizedQuery) ||
          bookmark.url.toLowerCase().includes(normalizedQuery)
        );
      }),
    [bookmarks, normalizedQuery],
  );

  const groupedHistory = useMemo(() => {
    const groups = new Map<string, HistoryEntry[]>();
    for (const entry of filteredHistory) {
      const group = historyGroup(entry.visitedAt);
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group)?.push(entry);
    }
    return GROUP_ORDER.filter((group) => groups.has(group)).map((group) => ({
      label: group,
      entries: groups.get(group) || [],
    }));
  }, [filteredHistory]);

  if (!open) return null;

  const openItem = (url: string) => {
    onNavigate(url);
    onClose();
  };

  return (
    <div
      className="modal-layer"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="library-modal" role="dialog" aria-modal="true" aria-label="Library">
        <header className="library-head">
          <div>
            <p className="eyebrow">LIBRARY</p>
            <h2>Your corner of the web</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close library"
            title="Close (Esc)"
          >
            <X size={18} />
          </button>
        </header>

        <div className="library-toolbar">
          <div className="library-tabs" role="tablist" aria-label="Library sections">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'history'}
              className={`library-tab ${tab === 'history' ? 'is-active' : ''}`}
              onClick={() => {
                setTab('history');
                setConfirmingClear(false);
              }}
            >
              <HistoryIcon size={15} />
              History
              <span className="library-tab-count">{history.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'bookmarks'}
              className={`library-tab ${tab === 'bookmarks' ? 'is-active' : ''}`}
              onClick={() => {
                setTab('bookmarks');
                setConfirmingClear(false);
              }}
            >
              <BookmarkIcon size={15} />
              Bookmarks
              <span className="library-tab-count">{bookmarks.length}</span>
            </button>
          </div>

          <label className="library-search">
            <Search size={15} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={tab === 'history' ? 'Search history' : 'Search bookmarks'}
              aria-label={tab === 'history' ? 'Search history' : 'Search bookmarks'}
              spellCheck={false}
            />
            {query && (
              <button
                type="button"
                className="library-search-clear"
                onClick={() => setQuery('')}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </label>

          {tab === 'history' && (
            <button
              type="button"
              className="button ghost small library-clear"
              onClick={() => setConfirmingClear(true)}
              disabled={history.length === 0}
            >
              <Trash2 size={14} />
              Clear history
            </button>
          )}
        </div>

        {confirmingClear && tab === 'history' && (
          <div className="library-confirm">
            <span>Clear all browsing history? This can&apos;t be undone.</span>
            <div>
              <button type="button" className="button ghost small" onClick={() => setConfirmingClear(false)}>
                Keep it
              </button>
              <button
                type="button"
                className="button danger small"
                onClick={() => {
                  onClearHistory();
                  setConfirmingClear(false);
                }}
              >
                Clear all
              </button>
            </div>
          </div>
        )}

        <div className="library-body">
          {tab === 'history' ? (
            filteredHistory.length === 0 ? (
              <div className="library-empty">
                <div className="library-empty-icon">
                  <HistoryIcon size={24} />
                </div>
                <h3>{history.length ? 'No matches' : 'Your history is a clean slate'}</h3>
                <p>
                  {history.length
                    ? 'Try another search or head back to the full list.'
                    : 'Pages you visit will collect here so you can retrace your steps.'}
                </p>
              </div>
            ) : (
              groupedHistory.map((group) => (
                <section key={group.label} className="history-group">
                  <h3 className="history-group-title">{group.label}</h3>
                  <div className="library-list">
                    {group.entries.map((entry) => (
                      <div key={entry.id} className="library-row">
                        <button
                          type="button"
                          className="library-row-main"
                          onClick={() => openItem(entry.url)}
                        >
                          <span className="library-favicon">
                            <SiteIcon favicon={entry.favicon} size={17} />
                          </span>
                          <span className="library-row-copy">
                            <span className="library-row-title">{entry.title || prettyPath(entry.url)}</span>
                            <span className="library-row-meta">
                              {prettyPath(entry.url)} <i /> {formatRelativeTime(entry.visitedAt)}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          className="row-action"
                          onClick={() => onRemoveHistory(entry.id)}
                          title="Remove from history"
                          aria-label={`Remove ${entry.title || entry.url} from history`}
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ))
            )
          ) : filteredBookmarks.length === 0 ? (
            <div className="library-empty">
              <div className="library-empty-icon">
                <Star size={24} />
              </div>
              <h3>{bookmarks.length ? 'No matches' : 'No bookmarks yet'}</h3>
              <p>
                {bookmarks.length
                  ? 'Try another search or head back to the full list.'
                  : 'Tap the star in the address bar — or press Ctrl/⌘ D — to save a page here.'}
              </p>
            </div>
          ) : (
            <div className="library-list bookmarks-list">
              {filteredBookmarks.map((bookmark) => (
                <div key={bookmark.id} className="library-row">
                  <button
                    type="button"
                    className="library-row-main"
                    onClick={() => openItem(bookmark.url)}
                  >
                    <span className="library-favicon">
                      <SiteIcon favicon={bookmark.favicon} size={17} />
                    </span>
                    <span className="library-row-copy">
                      <span className="library-row-title">{bookmark.title || prettyPath(bookmark.url)}</span>
                      <span className="library-row-meta">
                        {prettyPath(bookmark.url)} <i /> Saved {prettyDate(bookmark.addedAt)}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="row-action"
                    onClick={() => onRemoveBookmark(bookmark.id)}
                    title="Remove bookmark"
                    aria-label={`Remove ${bookmark.title || bookmark.url} bookmark`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
