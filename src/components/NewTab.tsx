import {
  ChevronRight,
  CirclePlay,
  Clapperboard,
  Clock3,
  Copy,
  Gauge,
  History as HistoryIcon,
  MessagesSquare,
  MonitorPlay,
  Radio,
  Search,
  Sparkles,
  UserRound,
  Zap,
} from 'lucide-react';
import type { CSSProperties, FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { HistoryEntry, OverlayInfo, Settings, StudioState } from '../types';
import { SEARCH_ENGINES, normalizeInput, prettyPath } from '../lib/navigation';
import { formatDuration, liveElapsed } from '../lib/format';
import { useNow } from '../lib/hooks';
import { PixelMark, Wordmark } from './Logo';
import { SiteIcon } from './SiteIcon';

interface NewTabProps {
  studio: StudioState;
  isActive: boolean;
  overlayInfo: OverlayInfo | null;
  history: HistoryEntry[];
  settings: Settings;
  onNavigate: (url: string, newTab?: boolean) => void;
  onOpenStudio: () => void;
  onOpenAccounts: () => void;
  onCopyOverlay: () => void;
}

interface QuickSite {
  label: string;
  url: string;
  Icon: LucideIcon;
  color: string;
}

const QUICK_SITES: QuickSite[] = [
  {
    label: 'Twitch',
    url: 'https://www.twitch.tv/directory/following',
    Icon: Radio,
    color: '#a970ff',
  },
  {
    label: 'YouTube',
    url: 'https://www.youtube.com/feed/subscriptions',
    Icon: CirclePlay,
    color: '#ff4d6d',
  },
  {
    label: 'Kick',
    url: 'https://kick.com/following',
    Icon: Zap,
    color: '#53fc18',
  },
  {
    label: 'Discord',
    url: 'https://discord.com/channels/@me',
    Icon: MessagesSquare,
    color: '#7c8cff',
  },
  {
    label: 'OBS',
    url: 'https://obsproject.com',
    Icon: MonitorPlay,
    color: '#a1a1aa',
  },
  {
    label: 'Dashboard',
    url: 'https://dashboard.twitch.tv',
    Icon: Gauge,
    color: '#8b5cf6',
  },
];

export function NewTab({
  studio,
  isActive,
  overlayInfo,
  history,
  settings,
  onNavigate,
  onOpenStudio,
  onOpenAccounts,
  onCopyOverlay,
}: NewTabProps) {
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const now = useNow(true);
  const live = studio.live;
  const elapsedNow = useNow(Boolean(live.running));
  const engine = SEARCH_ENGINES[settings.searchEngine] || SEARCH_ENGINES.duckduckgo;

  const clock = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(now);
  const date = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(now);

  const goalTarget = Math.max(1, studio.goal.target || 1);
  const goalPercent = Math.min(100, Math.max(0, (studio.goal.current / goalTarget) * 100));
  const number = new Intl.NumberFormat();

  useEffect(() => {
    if (!isActive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        // "/" is a familiar quick-search shortcut on many start pages.
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const input = query.trim();
    if (!input) return;
    const normalized = normalizeInput(input, settings.searchEngine);
    if (!normalized) return;
    setQuery('');
    onNavigate(normalized.url);
  };

  const recent = history.slice(0, 3);

  return (
    <div className="newtab">
      <div className="newtab-glow newtab-glow-one" aria-hidden="true" />
      <div className="newtab-glow newtab-glow-two" aria-hidden="true" />
      <div className="newtab-scroll">
        <header className="newtab-head">
          <div className="newtab-brand">
            <PixelMark size={30} />
            <Wordmark />
            <span className="edition-pill">creator edition</span>
          </div>
          <div className="newtab-clock">
            <strong>{clock}</strong>
            <span>{date}</span>
          </div>
        </header>

        <section className="newtab-hero">
          <div className="newtab-kicker">
            <Sparkles size={13} />
            Streaming starts here
          </div>
          <h1>
            Browse like a <span>creator.</span>
          </h1>
          <p className="newtab-sub">
            A calm, fast browser that helps you plan, research and go live — all in one place.
          </p>

          <form className="newtab-search" onSubmit={submitSearch}>
            <Search size={20} className="newtab-search-icon" />
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search with ${engine.label} or type a URL`}
              aria-label="Search the web"
              spellCheck={false}
              autoComplete="off"
            />
            <kbd>↵</kbd>
          </form>

          <div className="quick-sites" aria-label="Quick links">
            {QUICK_SITES.map((site) => {
              const { Icon } = site;
              return (
                <button
                  key={site.label}
                  type="button"
                  className="quick-site"
                  style={{ '--site-color': site.color } as CSSProperties}
                  onClick={(event) => onNavigate(site.url, event.metaKey || event.ctrlKey)}
                >
                  <span className="quick-site-icon">
                    <Icon size={18} />
                  </span>
                  <span>{site.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              className="quick-site"
              style={{ '--site-color': '#c4b5fd' } as CSSProperties}
              onClick={onOpenAccounts}
              title="Sign in to Twitch, YouTube, Kick and more"
            >
              <span className="quick-site-icon">
                <UserRound size={18} />
              </span>
              <span>Accounts</span>
            </button>
          </div>
        </section>

        <div className="newtab-dashboard">
          <section className="newtab-card recent-card">
            <div className="newtab-card-head">
              <div>
                <p className="eyebrow">JUMP BACK IN</p>
                <h2>Recent pages</h2>
              </div>
              <span className="newtab-card-icon">
                <HistoryIcon size={17} />
              </span>
            </div>

            {recent.length === 0 ? (
              <div className="recent-empty">
                <div className="recent-empty-icon">
                  <Clock3 size={19} />
                </div>
                <div>
                  <strong>Nothing here yet</strong>
                  <p>Pages you visit will show up here for a quick return trip.</p>
                </div>
              </div>
            ) : (
              <div className="recent-list">
                {recent.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className="recent-row"
                    onClick={(event) => onNavigate(entry.url, event.metaKey || event.ctrlKey)}
                  >
                    <span className="recent-favicon">
                      <SiteIcon favicon={entry.favicon} size={16} />
                    </span>
                    <span className="recent-copy">
                      <span className="recent-title">{entry.title || prettyPath(entry.url)}</span>
                      <span className="recent-url">{prettyPath(entry.url)}</span>
                    </span>
                    <ChevronRight size={15} className="recent-arrow" />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className={`newtab-card stream-card ${live.running ? 'is-live' : ''}`}>
            <div className="newtab-card-head">
              <div>
                <p className="eyebrow">STREAM KIT</p>
                <h2>{live.running ? 'You’re on the air' : 'Ready when you are'}</h2>
              </div>
              <span className={`stream-state-pill ${live.running ? 'is-live' : ''}`}>
                <span className="live-dot" />
                {live.running ? 'LIVE' : 'OFF AIR'}
              </span>
            </div>

            <div className="stream-metrics">
              <div className="stream-metric">
                <span>STREAM TIMER</span>
                <strong>{live.running ? formatDuration(liveElapsed(live, elapsedNow)) : '00:00:00'}</strong>
              </div>
              <div className="stream-metric goal-metric">
                <span>{studio.goal.label || 'GOAL'}</span>
                <strong>
                  {number.format(studio.goal.current)}
                  <small> / {number.format(goalTarget)}</small>
                </strong>
              </div>
            </div>

            <div className="mini-progress" aria-hidden="true">
              <span style={{ width: `${goalPercent}%` }} />
            </div>

            <p className="stream-copy">
              Build your overlays, start the timer and capture a spotless view with the Stage window.
              It all lives one click away.
            </p>

            <div className="stream-actions">
              <button type="button" className="button primary" onClick={onOpenStudio}>
                <Clapperboard size={15} />
                Open Studio
              </button>
              <button
                type="button"
                className="button ghost"
                onClick={onCopyOverlay}
                disabled={!overlayInfo}
                title={
                  overlayInfo
                    ? 'Copy the OBS Browser Source URL'
                    : 'Overlay server is unavailable'
                }
              >
                <Copy size={14} />
                Copy OBS URL
              </button>
            </div>
          </section>
        </div>

        <footer className="newtab-footer">
          <div className="newtab-footer-notes">
            <span>Free forever</span>
            <i />
            <span>Open source</span>
            <i />
            <span>No Pixel account needed</span>
          </div>
          <span className="newtab-tip">
            <kbd>Ctrl/⌘ L</kbd> address bar · <kbd>Ctrl/⌘ K</kbd> commands
          </span>
        </footer>
      </div>
    </div>
  );
}
