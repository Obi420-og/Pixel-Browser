import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  Bookmark,
  Clock3,
  CornerDownLeft,
  Globe,
  Info,
  LoaderCircle,
  LockKeyhole,
  Search,
  Shield,
  ShieldCheck,
  Star,
} from 'lucide-react';
import type { Bookmark as BookmarkType, HistoryEntry, Settings, ShieldStats, Tab } from '../types';
import { SEARCH_ENGINES, normalizeInput, prettyPath } from '../lib/navigation';
import { compactNumber } from '../lib/format';

interface AddressBarProps {
  activeTab: Tab;
  settings: Settings;
  bookmarks: BookmarkType[];
  history: HistoryEntry[];
  isBookmarked: boolean;
  shieldStats: ShieldStats;
  focusRequest: number;
  onNavigate: (url: string) => void;
  onToggleBookmark: () => void;
  onOpenShield: () => void;
}

interface Suggestion {
  key: string;
  type: 'search' | 'url' | 'history' | 'bookmark';
  label: string;
  sublabel: string;
  url: string;
}

export function AddressBar({
  activeTab,
  settings,
  bookmarks,
  history,
  isBookmarked,
  shieldStats,
  focusRequest,
  onNavigate,
  onToggleBookmark,
  onOpenShield,
}: AddressBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const currentUrl = activeTab.kind === 'web' ? activeTab.url : '';
  const [value, setValue] = useState(currentUrl);
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const lastTabIdRef = useRef(activeTab.id);
  const lastFocusRequestRef = useRef(focusRequest);
  const engine = SEARCH_ENGINES[settings.searchEngine] || SEARCH_ENGINES.duckduckgo;

  useEffect(() => {
    if (lastTabIdRef.current !== activeTab.id) {
      lastTabIdRef.current = activeTab.id;
      setFocused(false);
      setValue(currentUrl);
      setActiveIndex(-1);
    }
  }, [activeTab.id, currentUrl]);

  useEffect(() => {
    if (!focused) setValue(currentUrl);
  }, [currentUrl, focused]);

  useEffect(() => {
    if (focusRequest === lastFocusRequestRef.current) return;
    lastFocusRequestRef.current = focusRequest;
    setValue(currentUrl);
    setFocused(true);
    setActiveIndex(-1);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }, [focusRequest, currentUrl]);

  const typed = value.trim();

  const suggestions = useMemo<Suggestion[]>(() => {
    if (!focused) return [];
    const engineLabel = engine.label;
    const results: Suggestion[] = [];
    const seen = new Set<string>();

    const add = (item: Suggestion) => {
      if (seen.has(item.url) || results.length >= 7) return;
      seen.add(item.url);
      results.push(item);
    };

    if (!typed) {
      for (const entry of history.slice(0, 6)) {
        add({
          key: `history-empty-${entry.id}`,
          type: 'history',
          label: entry.title || prettyPath(entry.url),
          sublabel: prettyPath(entry.url),
          url: entry.url,
        });
      }
      return results;
    }

    const normalized = normalizeInput(typed, settings.searchEngine);
    if (normalized) {
      if (normalized.kind === 'search') {
        add({
          key: 'search',
          type: 'search',
          label: `Search for “${typed}”`,
          sublabel: engineLabel,
          url: normalized.url,
        });
      } else {
        add({
          key: 'url',
          type: 'url',
          label: typed,
          sublabel: 'Open address',
          url: normalized.url,
        });
      }
    }

    const needle = typed.toLowerCase();
    for (const entry of history) {
      if (!entry.title.toLowerCase().includes(needle) && !entry.url.toLowerCase().includes(needle)) {
        continue;
      }
      add({
        key: `history-${entry.id}`,
        type: 'history',
        label: entry.title || prettyPath(entry.url),
        sublabel: prettyPath(entry.url),
        url: entry.url,
      });
    }

    for (const bookmark of bookmarks) {
      if (
        !bookmark.title.toLowerCase().includes(needle) &&
        !bookmark.url.toLowerCase().includes(needle)
      ) {
        continue;
      }
      add({
        key: `bookmark-${bookmark.id}`,
        type: 'bookmark',
        label: bookmark.title || prettyPath(bookmark.url),
        sublabel: prettyPath(bookmark.url),
        url: bookmark.url,
      });
    }

    return results;
  }, [bookmarks, engine.label, focused, history, settings.searchEngine, typed]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [typed, focused]);

  const commitUrl = (url: string) => {
    setFocused(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
    onNavigate(url);
  };

  const commitTyped = () => {
    if (!typed) return;
    const normalized = normalizeInput(typed, settings.searchEngine);
    if (normalized) commitUrl(normalized.url);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && suggestions.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % suggestions.length);
      return;
    }
    if (event.key === 'ArrowUp' && suggestions.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        commitUrl(suggestions[activeIndex].url);
      } else {
        commitTyped();
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setFocused(false);
      setActiveIndex(-1);
      setValue(currentUrl);
      inputRef.current?.blur();
    }
  };

  const isSecure = activeTab.kind === 'web' && activeTab.url.startsWith('https://');
  const shieldTitle = !shieldStats.ready
    ? 'Privacy Shield is loading'
    : !shieldStats.enabled
      ? 'Privacy Shield is off'
      : `Privacy Shield — ${shieldStats.blocked.toLocaleString()} blocked this session`;

  return (
    <div className="address-wrap">
      <div className={`address-bar ${focused ? 'is-focused' : ''}`}>
        <span
          className="address-leading"
          title={
            activeTab.kind === 'newtab'
              ? 'Search or enter a URL'
              : isSecure
                ? 'Secure connection'
                : 'Not a secure connection'
          }
        >
          {activeTab.kind === 'newtab' ? (
            <Search size={15} />
          ) : focused ? (
            <Search size={15} />
          ) : isSecure ? (
            <LockKeyhole size={15} />
          ) : (
            <Info size={15} />
          )}
        </span>

        <input
          ref={inputRef}
          className="address-input"
          type="text"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label="Address and search"
          placeholder={
            activeTab.kind === 'newtab'
              ? `Search with ${engine.label} or enter a URL`
              : 'Search or enter an address'
          }
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onFocus={(event) => {
            setFocused(true);
            event.currentTarget.select();
          }}
          onBlur={() => {
            setFocused(false);
            setActiveIndex(-1);
            setValue(currentUrl);
          }}
          onKeyDown={handleKeyDown}
        />

        <button
          type="button"
          id="pixel-shield-button"
          className={`address-tool ${shieldStats.enabled ? 'is-on' : ''}`}
          onClick={onOpenShield}
          title={shieldTitle}
          aria-label={shieldTitle}
        >
          {!shieldStats.ready ? (
            <LoaderCircle size={15} className="spin" />
          ) : shieldStats.enabled ? (
            <ShieldCheck size={16} />
          ) : (
            <Shield size={15} />
          )}
          {shieldStats.blocked > 0 && (
            <span className="shield-count">{compactNumber(shieldStats.blocked)}</span>
          )}
        </button>

        <button
          type="button"
          className={`address-tool bookmark-star ${isBookmarked ? 'is-bookmarked' : ''}`}
          onClick={onToggleBookmark}
          disabled={activeTab.kind === 'newtab'}
          title={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
          aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
        >
          <Star size={15} fill={isBookmarked ? 'currentColor' : 'none'} />
        </button>
      </div>

      {focused && suggestions.length > 0 && (
        <div className="suggestion-panel" role="listbox" aria-label="Address suggestions">
          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion.key}
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              className={`suggestion ${index === activeIndex ? 'is-active' : ''}`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => commitUrl(suggestion.url)}
            >
              <span className="suggestion-icon">
                {suggestion.type === 'search' ? (
                  <Search size={15} />
                ) : suggestion.type === 'history' ? (
                  <Clock3 size={15} />
                ) : suggestion.type === 'bookmark' ? (
                  <Bookmark size={15} />
                ) : (
                  <Globe size={15} />
                )}
              </span>
              <span className="suggestion-copy">
                <span className="suggestion-label">{suggestion.label}</span>
                <span className="suggestion-sub">{suggestion.sublabel}</span>
              </span>
              {index === activeIndex && (
                <span className="suggestion-enter">
                  <CornerDownLeft size={13} />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
