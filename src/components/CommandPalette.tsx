import { Command as CommandIcon, CornerDownLeft, Globe, Search } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import type { SearchEngine } from '../types';
import { normalizeInput, prettyPath, SEARCH_ENGINES } from '../lib/navigation';

export interface CommandEntry {
  id: string;
  group: string;
  label: string;
  detail?: string;
  shortcut?: string;
  keywords?: string;
  icon?: ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  commands: CommandEntry[];
  searchEngine: SearchEngine;
  onNavigate: (url: string) => void;
  onClose: (restoreFocus?: boolean) => void;
}

interface CommandGroup {
  name: string;
  items: CommandEntry[];
}

const GROUP_LIMITS = {
  empty: { Actions: 12, Tabs: 8, History: 4, Bookmarks: 4 } as Record<string, number>,
  search: { Actions: 16, Tabs: 12, History: 8, Bookmarks: 8 } as Record<string, number>,
};

function matchesQuery(command: CommandEntry, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const haystack = [command.label, command.detail, command.keywords, command.group]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

export function CommandPalette({
  open,
  commands,
  searchEngine,
  onNavigate,
  onClose,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const trimmed = query.trim();
  const engine = SEARCH_ENGINES[searchEngine] || SEARCH_ENGINES.duckduckgo;
  const normalized = trimmed ? normalizeInput(trimmed, searchEngine) : null;

  const groups = useMemo<CommandGroup[]>(() => {
    const tokens = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
    const limits = tokens.length > 0 ? GROUP_LIMITS.search : GROUP_LIMITS.empty;
    const byGroup = new Map<string, CommandEntry[]>();

    for (const command of commands) {
      if (!matchesQuery(command, tokens)) continue;
      const max = limits[command.group] || limits.Actions;
      const bucket = byGroup.get(command.group) || [];
      if (bucket.length < max) {
        bucket.push(command);
        byGroup.set(command.group, bucket);
      }
    }

    if (normalized) {
      const searchEntry: CommandEntry =
        normalized.kind === 'url'
          ? {
              id: 'command-open-url',
              group: 'Search',
              label: `Open ${prettyPath(normalized.url)}`,
              detail: normalized.url,
              icon: <Globe size={15} />,
              run: () => onNavigate(normalized.url),
            }
          : {
              id: 'command-web-search',
              group: 'Search',
              label: `Search for “${trimmed}”`,
              detail: `with ${engine.label}`,
              icon: <Search size={15} />,
              run: () => onNavigate(normalized.url),
            };
      byGroup.set('Search', [searchEntry]);
    }

    return Array.from(byGroup.entries()).map(([name, items]) => ({ name, items }));
  }, [commands, trimmed, normalized, engine.label, onNavigate]);

  const flat = useMemo(() => groups.flatMap((group) => group.items), [groups]);

  useEffect(() => {
    if (flat.length === 0) {
      setActiveIndex(0);
      return;
    }
    setActiveIndex((index) => Math.min(index, flat.length - 1));
  }, [flat.length]);

  useEffect(() => {
    if (!open) return;
    const node = document.getElementById(`command-option-${activeIndex}`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  if (!open) return null;

  const execute = (entry: CommandEntry) => {
    onClose(false);
    entry.run();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (flat.length > 0 ? (index + 1) % flat.length : 0));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) =>
        flat.length > 0 ? (index - 1 + flat.length) % flat.length : 0,
      );
      return;
    }
    if (event.key === 'PageDown') {
      event.preventDefault();
      setActiveIndex((index) => (flat.length > 0 ? Math.min(flat.length - 1, index + 6) : 0));
      return;
    }
    if (event.key === 'PageUp') {
      event.preventDefault();
      setActiveIndex((index) => (flat.length > 0 ? Math.max(0, index - 6) : 0));
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(Math.max(0, flat.length - 1));
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      setActiveIndex((index) =>
        flat.length > 0
          ? (index + (event.shiftKey ? -1 : 1) + flat.length) % flat.length
          : 0,
      );
      return;
    }
    if (event.key === 'Enter') {
      const entry = flat[activeIndex];
      if (entry) {
        event.preventDefault();
        execute(entry);
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose(true);
    }
  };

  return (
    <div
      className="command-layer"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault();
          onClose(true);
        }
      }}
    >
      <section
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <div className="command-input-row">
          <CommandIcon size={18} />
          <input
            ref={inputRef}
            className="command-input"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Jump to a tab, run an action, or search the web"
            aria-label="Command palette"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-results"
            aria-activedescendant={
              flat[activeIndex] ? `command-option-${activeIndex}` : undefined
            }
            spellCheck={false}
            autoComplete="off"
          />
          <kbd>Esc</kbd>
        </div>

        <div className="command-results" id="command-results" role="listbox">
          {flat.length === 0 ? (
            <div className="command-empty">Nothing matched that. Try another word.</div>
          ) : (
            flat.map((entry, index) => {
              const previous = flat[index - 1];
              const showGroup = !previous || previous.group !== entry.group;
              const isActive = index === activeIndex;
              return (
                <div key={entry.id}>
                  {showGroup && <div className="command-group-label">{entry.group}</div>}
                  <button
                    type="button"
                    id={`command-option-${index}`}
                    role="option"
                    aria-selected={isActive}
                    className={`command-item ${isActive ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => execute(entry)}
                  >
                    <span className="command-icon">{entry.icon ?? <CommandIcon size={15} />}</span>
                    <span className="command-copy">
                      <strong>{entry.label}</strong>
                      {entry.detail && <small>{entry.detail}</small>}
                    </span>
                    {entry.shortcut && <kbd className="command-shortcut">{entry.shortcut}</kbd>}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <footer className="command-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd>
            navigate
          </span>
          <span>
            <kbd>
              <CornerDownLeft size={11} />
            </kbd>
            open
          </span>
          <span>
            <kbd>Esc</kbd>
            close
          </span>
          <span className="command-foot-brand">
            <CommandIcon size={11} />
            Pixel
          </span>
        </footer>
      </section>
    </div>
  );
}

