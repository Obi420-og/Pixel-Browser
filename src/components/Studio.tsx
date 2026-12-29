import {
  AudioLines,
  BellRing,
  Clapperboard,
  Copy,
  ExternalLink,
  ListMusic,
  MessageSquare,
  Radio,
  RotateCcw,
  Rows3,
  Square,
  Target,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ActiveAudioTab, OverlayInfo, RecentAlert, Settings, StudioState } from '../types';
import { formatDuration, formatRelativeTime, liveElapsed } from '../lib/format';
import { hostOf } from '../lib/navigation';
import { ALERT_SOUND_OPTIONS, playAlertSound } from '../lib/alertSound';
import { useNow } from '../lib/hooks';
import { SEARCH_ENGINES } from '../lib/navigation';
import {
  isValidTwitchChannel,
  normalizeTwitchChannel,
  twitchChatUrl,
} from '../lib/twitch';
import { SiteIcon } from './SiteIcon';

interface StudioProps {
  studio: StudioState;
  overlayInfo: OverlayInfo | null;
  settings: Settings;
  onClose: () => void;
  onStudioChange: (studio: StudioState) => void;
  onSettingsChange: (patch: Partial<Settings>) => void;
  onOpenUrl: (url: string) => void;
  onOpenChatDock: () => void;
  onOpenAccounts: () => void;
  audioTabs: ActiveAudioTab[];
  onActivateTab: (tabId: string) => void;
  onToggleTabMute: (tabId: string) => void;
  recentAlerts: RecentAlert[];
  onClearRecentAlerts: () => void;
  onCopy: (text: string, message: string) => void;
  onTestAlert: () => void;
  onToast: (message: string) => void;
}

const ALERT_PRESETS: { label: string; eyebrow: string; message: string }[] = [
  { label: 'Follow', eyebrow: 'NEW FOLLOWER', message: 'Thanks for hanging out!' },
  { label: 'Sub', eyebrow: 'NEW SUBSCRIBER', message: 'Welcome to the crew!' },
  { label: 'Raid', eyebrow: 'RAID INCOMING', message: 'The squad just rolled in!' },
  { label: 'Gift', eyebrow: 'GIFT SUB', message: 'Someone shared the love!' },
];

const OVERLAY_LINKS: { route: string; label: string; hint: string }[] = [
  { route: 'bundle', label: 'All-in-one', hint: '1920 × 1080 · timer, goal, now playing + alerts' },
  { route: 'timer', label: 'Timer', hint: '320 × 170' },
  { route: 'goal', label: 'Goal', hint: '500 × 150' },
  { route: 'nowplaying', label: 'Now playing', hint: '500 × 140' },
  { route: 'alert', label: 'Alerts', hint: '1280 × 720' },
];

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      className={`switch ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

function NumberField({
  value,
  min,
  max,
  label,
  onCommit,
}: {
  value: number;
  min: number;
  max: number;
  label: string;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const parsed = Math.min(max, Math.max(min, Number(draft.replace(/[^\d]/g, '')) || 0));
    setDraft(String(parsed));
    if (parsed !== value) onCommit(parsed);
  };

  return (
    <input
      className="input number-input"
      inputMode="numeric"
      aria-label={label}
      value={draft}
      onChange={(event) => setDraft(event.target.value.replace(/[^\d]/g, ''))}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
    />
  );
}

function OverlayPreview({
  studio,
  elapsed,
  alertVisible,
}: {
  studio: StudioState;
  elapsed: number;
  alertVisible: boolean;
}) {
  const live = studio.live;
  const target = Math.max(1, studio.goal.target || 1);
  const current = Math.max(0, studio.goal.current || 0);
  const percent = Math.min(100, Math.max(0, (current / target) * 100));
  const number = new Intl.NumberFormat();
  const nowTitle = studio.nowPlaying.title.trim();
  const artist = studio.nowPlaying.artist.trim();
  const goalVisible = studio.goal.visible !== false;

  return (
    <div className="overlay-preview" aria-label="Live overlay preview">
      {studio.timer.visible !== false && (
        <div className="preview-timer">
          <span className="preview-timer-label">
            <span className={`live-dot ${live.running ? '' : 'is-off'}`} />
            {studio.timer.label || 'LIVE'}
          </span>
          <strong>{formatDuration(elapsed)}</strong>
        </div>
      )}

      <span className="preview-tag">
        <span className={`live-dot ${live.running ? '' : 'is-off'}`} />
        PREVIEW
      </span>

      {goalVisible && (
        <div className="preview-goal">
          <div className="preview-goal-top">
            <span>{studio.goal.label || 'Goal'}</span>
            <strong>
              {number.format(current)}
              <small> / {number.format(target)}</small>
            </strong>
          </div>
          <div className="preview-goal-track">
            <i style={{ width: `${percent}%` }} />
          </div>
        </div>
      )}

      {studio.nowPlaying.visible !== false && nowTitle && (
        <div className="preview-now">
          <span className="preview-eq" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span className="preview-now-copy">
            <small>NOW PLAYING</small>
            <strong>{nowTitle}</strong>
            {artist && <span>{artist}</span>}
          </span>
        </div>
      )}

      {alertVisible && (
        <div className="preview-alert">
          <small>{studio.alert.eyebrow || 'ALERT'}</small>
          <strong>{studio.alert.message || 'Hello from Pixel!'}</strong>
        </div>
      )}
    </div>
  );
}

function Panel({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="studio-panel">
      <div className="studio-panel-head">
        <h3>
          <span className="studio-panel-icon">{icon}</span>
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Studio({
  studio,
  overlayInfo,
  settings,
  onClose,
  onStudioChange,
  onSettingsChange,
  onOpenUrl,
  onOpenChatDock,
  onOpenAccounts,
  audioTabs,
  onActivateTab,
  onToggleTabMute,
  recentAlerts,
  onClearRecentAlerts,
  onCopy,
  onTestAlert,
  onToast,
}: StudioProps) {
  const now = useNow(Boolean(studio.live.running));
  const [previewAlert, setPreviewAlert] = useState(false);
  const previewAlertTimer = useRef<number | null>(null);
  const live = studio.live;
  const elapsed = liveElapsed(live, now);
  const baseUrl = overlayInfo?.baseUrl || '';
  const engine = SEARCH_ENGINES[settings.searchEngine] || SEARCH_ENGINES.duckduckgo;

  useEffect(() => {
    return () => {
      if (previewAlertTimer.current) window.clearTimeout(previewAlertTimer.current);
    };
  }, []);

  const handleTestAlert = () => {
    onTestAlert();
    setPreviewAlert(true);
    if (previewAlertTimer.current) window.clearTimeout(previewAlertTimer.current);
    previewAlertTimer.current = window.setTimeout(() => setPreviewAlert(false), 3600);
  };

  const updateLive = (patch: Partial<StudioState['live']>) =>
    onStudioChange({ ...studio, live: { ...studio.live, ...patch } });

  const updateAlert = (patch: Partial<StudioState['alert']>) =>
    onStudioChange({ ...studio, alert: { ...studio.alert, ...patch } });

  const toggleLive = () => {
    if (live.running) {
      updateLive({ running: false, accumulatedMs: liveElapsed(live, Date.now()), startedAt: null });
    } else {
      updateLive({ running: true, startedAt: Date.now() });
    }
  };

  const resetLive = () => {
    updateLive({ running: false, startedAt: null, accumulatedMs: 0 });
  };

  const copyOverlay = (route: string, label: string) => {
    if (!baseUrl) {
      onToast('Overlay server is not available.');
      return;
    }
    onCopy(`${baseUrl}/overlay/${route}`, `${label} OBS URL copied.`);
  };

  const copyChannel = normalizeTwitchChannel(settings.twitchChannel);
  const openTwitchChat = () => {
    if (!copyChannel) {
      onToast('Add your Twitch channel first.');
      return;
    }
    if (!isValidTwitchChannel(copyChannel)) {
      onToast('That Twitch channel name looks off. Use 2–25 letters, numbers or underscores.');
      return;
    }
    onOpenUrl(twitchChatUrl(copyChannel));
    onToast('Opening Twitch chat in a new tab.');
  };

  return (
    <aside className="studio" aria-label="Pixel Studio">
      <header className="studio-head">
        <div>
          <p className="eyebrow">STREAM CONTROL</p>
          <h2>Studio</h2>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close Studio" title="Close Studio">
          <X size={18} />
        </button>
      </header>

      <div className="studio-scroll">
        <section className={`air-card ${live.running ? 'is-live' : ''}`}>
          <div className="air-card-top">
            <span className="air-status">
              <span className="live-dot" />
              {live.running ? 'ON AIR' : 'OFF AIR'}
            </span>
            <span className="air-caption">
              {live.running ? 'Overlays are counting up' : 'Your stage is quiet'}
            </span>
          </div>
          <div className="air-time">{formatDuration(elapsed)}</div>
          <div className="air-actions">
            <button
              type="button"
              className={`button ${live.running ? 'danger' : 'primary'} air-button`}
              onClick={toggleLive}
            >
              {live.running ? <Square size={14} fill="currentColor" /> : <Radio size={15} />}
              {live.running ? 'End stream' : 'Go live'}
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={resetLive}
              title="Reset stream timer"
              aria-label="Reset stream timer"
              disabled={!live.running && live.accumulatedMs === 0}
            >
              <RotateCcw size={16} />
            </button>
          </div>

          <div className="air-timer-config">
            <label className="field compact-field">
              <span>Timer label</span>
              <input
                className="input"
                value={studio.timer.label}
                maxLength={32}
                onChange={(event) =>
                  onStudioChange({
                    ...studio,
                    timer: { ...studio.timer, label: event.target.value },
                  })
                }
                placeholder="LIVE"
              />
            </label>
            <Switch
              checked={studio.timer.visible}
              label="Show timer in overlays"
              onChange={(visible) =>
                onStudioChange({ ...studio, timer: { ...studio.timer, visible } })
              }
            />
          </div>
        </section>

        <section className="studio-preview-section">
          <div className="studio-section-head">
            <div>
              <p className="eyebrow">OBS BROWSER SOURCE</p>
              <h3>Live overlays</h3>
            </div>
            {baseUrl && (
              <button
                type="button"
                className="text-button"
                onClick={() => onOpenUrl(`${baseUrl}/overlay/bundle`)}
              >
                Open
                <ExternalLink size={13} />
              </button>
            )}
          </div>

          {overlayInfo ? (
            <>
              <OverlayPreview studio={studio} elapsed={elapsed} alertVisible={previewAlert} />
              <p className="studio-hint">
                Transparent and local to this computer. Add one of these URLs as an OBS Browser Source.
                {baseUrl && <span className="overlay-base">{baseUrl.replace(/^https?:\/\//, '')}</span>}
              </p>
              <div className="overlay-links">
                {OVERLAY_LINKS.map((link) => (
                  <button
                    key={link.route}
                    type="button"
                    className="overlay-link"
                    onClick={() => copyOverlay(link.route, link.label)}
                    title={`Copy ${link.route === 'bundle' ? 'all-in-one' : link.label.toLowerCase()} browser source URL (${link.hint})`}
                  >
                    <span>{link.label}</span>
                    <Copy size={13} />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="studio-warning">
              <BellRing size={17} />
              <div>
                <strong>Overlay server unavailable</strong>
                <p>Restart Pixel. If port 4780 is busy, Pixel will try nearby ports automatically.</p>
              </div>
            </div>
          )}
        </section>

        <Panel
          title="Goal bar"
          icon={<Target size={16} />}
          action={
            <Switch
              checked={studio.goal.visible}
              label="Show goal in overlays"
              onChange={(visible) =>
                onStudioChange({ ...studio, goal: { ...studio.goal, visible } })
              }
            />
          }
        >
          <label className="field">
            <span>Label</span>
            <input
              className="input"
              value={studio.goal.label}
              maxLength={60}
              onChange={(event) =>
                onStudioChange({ ...studio, goal: { ...studio.goal, label: event.target.value } })
              }
              placeholder="Follower goal"
            />
          </label>
          <div className="field-grid">
            <label className="field">
              <span>Current</span>
              <NumberField
                value={studio.goal.current}
                min={0}
                max={1_000_000_000}
                label="Current goal value"
                onCommit={(current) =>
                  onStudioChange({ ...studio, goal: { ...studio.goal, current } })
                }
              />
            </label>
            <label className="field">
              <span>Target</span>
              <NumberField
                value={studio.goal.target}
                min={1}
                max={1_000_000_000}
                label="Goal target"
                onCommit={(target) =>
                  onStudioChange({ ...studio, goal: { ...studio.goal, target } })
                }
              />
            </label>
          </div>
        </Panel>

        <Panel
          title="Now playing"
          icon={<ListMusic size={16} />}
          action={
            <Switch
              checked={studio.nowPlaying.visible}
              label="Show now playing in overlays"
              onChange={(visible) =>
                onStudioChange({
                  ...studio,
                  nowPlaying: { ...studio.nowPlaying, visible },
                })
              }
            />
          }
        >
          <div className="now-playing-auto-row">
            <div className="now-playing-auto-copy">
              <strong>Auto now playing</strong>
              <span>
                {settings.autoNowPlaying
                  ? audioTabs.length
                    ? `Reading ${audioTabs.length} playing tab${audioTabs.length === 1 ? '' : 's'}`
                    : 'Waiting for a tab to play media'
                  : 'Manual mode'}
              </span>
            </div>
            <Switch
              checked={settings.autoNowPlaying}
              label="Auto now playing from tabs"
              onChange={(autoNowPlaying) => onSettingsChange({ autoNowPlaying })}
            />
          </div>
          <label className="field">
            <span>Track</span>
            <input
              className="input"
              value={studio.nowPlaying.title}
              maxLength={140}
              disabled={settings.autoNowPlaying}
              onChange={(event) =>
                onStudioChange({
                  ...studio,
                  nowPlaying: { ...studio.nowPlaying, title: event.target.value },
                })
              }
              placeholder="Song or stream title"
            />
          </label>
          <label className="field">
            <span>Artist</span>
            <input
              className="input"
              value={studio.nowPlaying.artist}
              maxLength={140}
              disabled={settings.autoNowPlaying}
              onChange={(event) =>
                onStudioChange({
                  ...studio,
                  nowPlaying: { ...studio.nowPlaying, artist: event.target.value },
                })
              }
              placeholder="Artist"
            />
          </label>
          <p className="studio-hint">
            {settings.autoNowPlaying
              ? 'Track titles come from the media session of a tab that is playing audio. Turn the switch off to edit manually.'
              : 'The now playing card hides automatically when the track field is empty. Turn on Auto now playing to follow your tabs.'}
          </p>
        </Panel>

        <Panel
          title="Active audio"
          icon={<AudioLines size={16} />}
          action={
            <span className="audio-count">
              {audioTabs.length} playing
            </span>
          }
        >
          {audioTabs.length === 0 ? (
            <p className="studio-hint">
              No tabs are playing audio right now. Start a video, stream or playlist and it will
              appear here with a quick mute button.
            </p>
          ) : (
            <div className="audio-tab-list">
              {audioTabs.map((tab) => (
                <div key={tab.tabId} className="audio-tab-row">
                  <button
                    type="button"
                    className="audio-tab-main"
                    onClick={() => onActivateTab(tab.tabId)}
                    title={`Switch to ${tab.title}`}
                  >
                    <span className="audio-tab-favicon">
                      <SiteIcon favicon={tab.favicon} size={16} />
                    </span>
                    <span className="audio-tab-copy">
                      <strong>{tab.title}</strong>
                      <small>{tab.artist || tab.pageTitle || hostOf(tab.url)}</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`icon-button small audio-tab-mute ${tab.muted ? 'is-muted' : ''}`}
                    onClick={() => onToggleTabMute(tab.tabId)}
                    aria-label={tab.muted ? `Unmute ${tab.title}` : `Mute ${tab.title}`}
                    title={tab.muted ? 'Unmute tab' : 'Mute tab'}
                  >
                    {tab.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="Alerts"
          icon={<BellRing size={16} />}
          action={
            <button
              type="button"
              className="text-button"
              onClick={() => copyOverlay('alert', 'Alerts')}
              title="Copy alerts overlay URL"
            >
              Copy URL
              <Copy size={13} />
            </button>
          }
        >
          <label className="field">
            <span>Eyebrow</span>
            <input
              className="input"
              value={studio.alert.eyebrow}
              maxLength={40}
              onChange={(event) => updateAlert({ eyebrow: event.target.value })}
              placeholder="NEW FOLLOWER"
            />
          </label>
          <label className="field">
            <span>Message</span>
            <input
              className="input"
              value={studio.alert.message}
              maxLength={160}
              onChange={(event) => updateAlert({ message: event.target.value })}
              placeholder="Thanks for hanging out!"
            />
          </label>
          <div className="alert-presets" aria-label="Alert presets">
            <span className="alert-presets-label">Presets</span>
            {ALERT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="alert-preset"
                onClick={() => updateAlert({ eyebrow: preset.eyebrow, message: preset.message })}
                title={`${preset.eyebrow} — ${preset.message}`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <label className="field">
            <span>Alert sound</span>
            <div className="alert-sound-row">
              <select
                className="input"
                value={studio.alert.sound}
                onChange={(event) =>
                  updateAlert({ sound: event.target.value as StudioState['alert']['sound'] })
                }
                aria-label="Alert sound"
              >
                {ALERT_SOUND_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="button ghost small"
                onClick={() => playAlertSound(studio.alert.sound)}
                disabled={studio.alert.sound === 'none'}
                title="Preview alert sound in Pixel"
                aria-label="Preview alert sound"
              >
                <Volume2 size={14} />
                Preview
              </button>
            </div>
          </label>
          <div className="alert-test-row">
            <button type="button" className="button ghost" onClick={handleTestAlert}>
              <BellRing size={14} />
              Test alert
            </button>
            <span className="studio-hint inline-hint">
              Also trigger with <code>POST /api/alert</code>.
            </span>
          </div>
          <p className="studio-hint alert-queue-hint">
            Burst alerts queue up and play one at a time. Sound plays from the overlay source;
            use Preview to audition it here.
          </p>
          <div className="alert-recent">
            <div className="alert-recent-head">
              <span>Recent alerts · this session</span>
              {recentAlerts.length > 0 && (
                <button type="button" className="text-button" onClick={onClearRecentAlerts}>
                  Clear
                </button>
              )}
            </div>
            {recentAlerts.length === 0 ? (
              <p className="studio-hint">Alerts from Test alert or the local API will show up here.</p>
            ) : (
              <ul className="alert-recent-list">
                {recentAlerts.map((alert) => (
                  <li key={alert.id} className="alert-recent-item">
                    <span className="alert-recent-dot" aria-hidden="true" />
                    <div className="alert-recent-copy">
                      <strong>{alert.eyebrow}</strong>
                      <span>{alert.message}</span>
                    </div>
                    <time title={new Date(alert.triggeredAt).toLocaleString()}>
                      {formatRelativeTime(alert.triggeredAt)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>

        <Panel title="Stream chat" icon={<MessageSquare size={16} />}>
          <label className="field">
            <span>Twitch channel</span>
            <input
              className="input"
              value={settings.twitchChannel}
              maxLength={60}
              onChange={(event) => onSettingsChange({ twitchChannel: event.target.value })}
              placeholder="your_channel"
            />
          </label>
          <div className="chat-actions">
            <button type="button" className="button ghost" onClick={openTwitchChat}>
              <MessageSquare size={14} />
              Open tab
            </button>
            <button type="button" className="button ghost" onClick={onOpenChatDock}>
              <MessageSquare size={14} />
              Dock chat
            </button>
          </div>
          <div className="chat-links">
            <button
              type="button"
              className="text-button"
              onClick={() => onOpenUrl('https://dashboard.twitch.tv')}
            >
              Creator dashboard
              <ExternalLink size={13} />
            </button>
            <button type="button" className="text-button" onClick={onOpenAccounts}>
              <UserRound size={13} />
              Accounts &amp; sign-ins
            </button>
          </div>
        </Panel>

        <details className="obs-guide">
          <summary>
            <span>
              <Clapperboard size={15} />
              OBS quick start
            </span>
            <span className="obs-guide-more">3 steps</span>
          </summary>
          <ol>
            <li>
              <span className="step-no">1</span>
              <div>
                <strong>Add the overlay</strong>
                <p>
                  In OBS, add a <em>Browser Source</em>, paste the all-in-one URL and set it to
                  1920 × 1080. It sits on top of your scene.
                </p>
              </div>
            </li>
            <li>
              <span className="step-no">2</span>
              <div>
                <strong>Capture the page</strong>
                <p>
                  Use <em>Window Capture</em> and choose <em>Pixel Stage</em>. Click Stage in
                  Pixel&apos;s toolbar to send the active page there. Press F11 to go full
                  screen (Ctrl+⌘F on macOS).
                </p>
              </div>
            </li>
            <li>
              <span className="step-no">3</span>
              <div>
                <strong>Go live</strong>
                <p>
                  Hit <em>Go live</em> above. The timer starts on every overlay instantly. Alerts
                  and widgets stay in sync while Pixel is open.
                </p>
              </div>
            </li>
          </ol>
          <p className="obs-guide-foot">
            On stage: <kbd>F11</kbd> full screen (<kbd>Ctrl ⌘ F</kbd> on macOS), <kbd>Esc</kbd>{' '}
            leaves full screen, <kbd>Ctrl/⌘ W</kbd> closes it.
          </p>
        </details>

        <div className="studio-footnote">
          <span>
            <Rows3 size={13} /> {engine.label} · {engine.url.replace('https://', '').split('/')[0]}
          </span>
          <span>Local-first. Nothing leaves your machine.</span>
        </div>
      </div>
    </aside>
  );
}
