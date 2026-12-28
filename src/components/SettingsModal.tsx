import { useEffect, useState } from 'react';
import {
  Check,
  Clapperboard,
  Copy,
  Download,
  Info,
  LoaderCircle,
  Palette,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TriangleAlert,
  UserRound,
  X,
} from 'lucide-react';
import type { AppInfo, OverlayInfo, Settings, ShieldStats, UpdateState } from '../types';
import { ACCENTS, SEARCH_ENGINES } from '../lib/navigation';
import { accentColorsFromHex } from '../lib/colors';
import { PixelMark, Wordmark } from './Logo';
import { AccountsPanel } from './AccountsPanel';

export type SettingsTab = 'general' | 'appearance' | 'accounts' | 'privacy' | 'streaming' | 'about';

interface SettingsModalProps {
  open: boolean;
  initialTab: SettingsTab;
  settings: Settings;
  shieldStats: ShieldStats;
  overlayInfo: OverlayInfo | null;
  appInfo: AppInfo | null;
  onClose: () => void;
  onSettingsChange: (patch: Partial<Settings>) => void;
  onShieldToggle: (enabled: boolean) => void;
  onClearData: () => Promise<void>;
  onClearSiteData: () => Promise<void>;
  onOpenUrl: (url: string) => void;
  update: UpdateState | null;
  onCheckUpdate: () => void;
  onDownloadUpdate: () => void;
  onInstallUpdate: () => void;
  onOpenUpdateRelease: () => void;
  onCopy: (text: string, message: string) => void;
}

const TABS: { id: SettingsTab; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: 'general', label: 'General', icon: SlidersHorizontal },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'accounts', label: 'Accounts', icon: UserRound },
  { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
  { id: 'streaming', label: 'Streaming', icon: Clapperboard },
  { id: 'about', label: 'About', icon: Info },
];

const TAB_COPY: Record<SettingsTab, { title: string; blurb: string }> = {
  general: { title: 'General', blurb: 'How Pixel looks and starts up for you.' },
  appearance: {
    title: 'Appearance',
    blurb: 'Pick an accent that matches your setup and vibe.',
  },
  accounts: {
    title: 'Accounts',
    blurb: 'Stay signed in to the platforms you stream and create with.',
  },
  privacy: { title: 'Privacy', blurb: 'Quiet protection while you browse and stream.' },
  streaming: { title: 'Streaming', blurb: 'A few defaults for your creator workflow.' },
  about: { title: 'About Pixel', blurb: 'Free, open source and built for creators.' },
};

function SettingsSwitch({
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
      className={`switch ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export function SettingsModal({
  open,
  initialTab,
  settings,
  shieldStats,
  overlayInfo,
  appInfo,
  onClose,
  onSettingsChange,
  onShieldToggle,
  onClearData,
  onClearSiteData,
  onOpenUrl,
  update,
  onCheckUpdate,
  onDownloadUpdate,
  onInstallUpdate,
  onOpenUpdateRelease,
  onCopy,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [clearing, setClearing] = useState(false);
  const customAccentColors = accentColorsFromHex(settings.customAccent || '#8b5cf6');

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const copy = TAB_COPY[tab];
  const platformName =
    appInfo?.platform === 'darwin'
      ? 'macOS'
      : appInfo?.platform === 'win32'
        ? 'Windows'
        : appInfo?.platform === 'linux'
          ? 'Linux'
          : appInfo?.platform || '—';

  const handleClear = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      await onClearData();
    } finally {
      setClearing(false);
    }
  };

  return (
    <div
      className="modal-layer"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="settings-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Pixel settings"
      >
        <aside className="settings-nav">
          <div className="settings-brand">
            <PixelMark size={26} />
            <Wordmark />
          </div>
          <nav aria-label="Settings sections">
            {TABS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`settings-nav-item ${tab === item.id ? 'is-active' : ''}`}
                  onClick={() => setTab(item.id)}
                >
                  <Icon size={16} />
                  {item.label}
                </button>
              );
            })}
          </nav>
          <div className="settings-nav-foot">
            <span>Version {appInfo?.version || '0.4.0'}</span>
            <span className="free-badge">FREE FOREVER</span>
          </div>
        </aside>

        <div className="settings-main">
          <header className="modal-head">
            <div>
              <p className="eyebrow">SETTINGS</p>
              <h2>{copy.title}</h2>
              <p className="modal-blurb">{copy.blurb}</p>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={onClose}
              aria-label="Close settings"
              title="Close (Esc)"
            >
              <X size={18} />
            </button>
          </header>

          <div className="settings-scroll">
            {tab === 'general' && (
              <>
                <section className="settings-group">
                  <div className="settings-group-head">
                    <h3>Search engine</h3>
                    <p>Used when you search from the address bar or a new tab.</p>
                  </div>
                  <label className="select-wrap">
                    <Search size={15} />
                    <select
                      value={settings.searchEngine}
                      onChange={(event) =>
                        onSettingsChange({
                          searchEngine: event.target.value as Settings['searchEngine'],
                        })
                      }
                      aria-label="Search engine"
                    >
                      {(Object.keys(SEARCH_ENGINES) as Settings['searchEngine'][]).map((id) => (
                        <option key={id} value={id}>
                          {SEARCH_ENGINES[id].label}
                        </option>
                      ))}
                    </select>
                  </label>
                </section>

                <section className="settings-group">
                  <div className="settings-group-head">
                    <h3>When Pixel opens</h3>
                    <p>Choose how your workspace greets you each session.</p>
                  </div>
                  <div className="choice-grid" role="radiogroup" aria-label="Startup behaviour">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={settings.startup === 'restore'}
                      className={`choice-card ${settings.startup === 'restore' ? 'is-selected' : ''}`}
                      onClick={() => onSettingsChange({ startup: 'restore' })}
                    >
                      <span className="choice-radio" />
                      <strong>Restore my tabs</strong>
                      <span>Pick up exactly where you left off.</span>
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={settings.startup === 'newtab'}
                      className={`choice-card ${settings.startup === 'newtab' ? 'is-selected' : ''}`}
                      onClick={() => onSettingsChange({ startup: 'newtab' })}
                    >
                      <span className="choice-radio" />
                      <strong>Start fresh</strong>
                      <span>Open a clean Pixel new tab.</span>
                    </button>
                  </div>
                </section>

                <div className="settings-note">
                  <Sparkles size={15} />
                  <p>
                    Tip: press <kbd>Ctrl/⌘ L</kbd> for the address bar,{' '}
                    <kbd>Ctrl/⌘ K</kbd> for the command palette, or <kbd>Ctrl/⌘ ⇧ S</kbd> to
                    send the current page to the Stage window.
                  </p>
                </div>
              </>
            )}

            {tab === 'appearance' && (
              <>
                <section className="settings-group">
                  <div className="settings-group-head">
                    <h3>Accent colour</h3>
                    <p>This colour flows through buttons, links and highlights.</p>
                  </div>
                  <div className="accent-grid">
                    {ACCENTS.map((accent) => (
                      <button
                        key={accent.id}
                        type="button"
                        className={`accent-card ${settings.accent === accent.id && !settings.customAccent ? 'is-selected' : ''}`}
                        onClick={() => onSettingsChange({ accent: accent.id, customAccent: '' })}
                        title={accent.label}
                      >
                        <span
                          className="accent-swatch"
                          style={{
                            background: `linear-gradient(135deg, ${accent.from}, ${accent.to})`,
                          }}
                        />
                        <span>{accent.label}</span>
                        {settings.accent === accent.id && !settings.customAccent && (
                          <span className="accent-check">
                            <Check size={12} />
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                  <div className={`accent-custom-row ${settings.customAccent ? 'is-selected' : ''}`}>
                    <label className="accent-custom-picker" title="Choose a custom accent colour">
                      <input
                        type="color"
                        value={customAccentColors.accent}
                        onChange={(event) => onSettingsChange({ customAccent: event.target.value })}
                        aria-label="Custom accent colour"
                      />
                      <span
                        className="accent-custom-preview"
                        style={{
                          background: `linear-gradient(135deg, ${customAccentColors.accent}, ${customAccentColors.accent2})`,
                        }}
                      />
                    </label>
                    <div className="accent-custom-copy">
                      <strong>Custom accent</strong>
                      <p>Pick your own colour for buttons, links and highlights.</p>
                    </div>
                    {settings.customAccent && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => onSettingsChange({ customAccent: '' })}
                      >
                        Use a preset
                      </button>
                    )}
                  </div>
                </section>

                <section className="settings-group settings-toggle-row">
                  <div>
                    <h3>Reduce motion</h3>
                    <p>Limit animated transitions and background movement.</p>
                  </div>
                  <SettingsSwitch
                    checked={settings.reduceMotion}
                    onChange={(reduceMotion) => onSettingsChange({ reduceMotion })}
                    label="Reduce motion"
                  />
                </section>

                <section className="settings-group settings-toggle-row">
                  <div>
                    <h3>Compact UI</h3>
                    <p>Shorter tabs and a slimmer toolbar give pages more room.</p>
                  </div>
                  <SettingsSwitch
                    checked={settings.compactMode}
                    onChange={(compactMode) => onSettingsChange({ compactMode })}
                    label="Compact UI"
                  />
                </section>

                <div className="theme-preview">
                  <div className="theme-preview-glow" />
                  <div className="theme-preview-copy">
                    <p className="eyebrow">MIDNIGHT THEME</p>
                    <h3>Made for late-night sessions.</h3>
                    <p>
                      Pixel stays dark so your browser sits comfortably next to OBS, your game and
                      the rest of your streaming stack.
                    </p>
                  </div>
                  <PixelMark size={54} />
                </div>
              </>
            )}

            {tab === 'accounts' && (
              <AccountsPanel
                onOpenUrl={onOpenUrl}
                onClearSiteData={onClearSiteData}
              />
            )}

            {tab === 'privacy' && (
              <>
                <section className="shield-card">
                  <div className="shield-card-top">
                    <span className={`shield-badge ${shieldStats.enabled ? 'is-on' : ''}`}>
                      {shieldStats.ready ? <ShieldCheck size={20} /> : <LoaderCircle size={20} className="spin" />}
                    </span>
                    <div className="shield-card-copy">
                      <h3>Privacy Shield</h3>
                      <p>
                        Blocks ads and trackers across every tab using Ghostery&apos;s
                        open-source, uBlock-compatible filter engine.
                      </p>
                    </div>
                    <SettingsSwitch
                      checked={settings.shieldEnabled}
                      onChange={onShieldToggle}
                      label="Enable Privacy Shield"
                    />
                  </div>
                  <div className="shield-stats">
                    <div>
                      <span>STATUS</span>
                      <strong>
                        {!shieldStats.ready
                          ? 'Loading filters…'
                          : shieldStats.enabled
                            ? 'Active'
                            : 'Paused'}
                      </strong>
                    </div>
                    <div>
                      <span>BLOCKED THIS SESSION</span>
                      <strong>{shieldStats.blocked.toLocaleString()}</strong>
                    </div>
                  </div>
                  <p className="shield-compat-note">
                    <strong>Netflix compatibility.</strong> Scriptlet injection is paused on Netflix
                    so its player can load; network tracker blocking stays on.
                  </p>
                  {shieldStats.error && (
                    <p className="settings-error">Shield could not load: {shieldStats.error}</p>
                  )}
                </section>

                <section className="settings-group settings-toggle-row">
                  <div>
                    <h3>Clear browsing data</h3>
                    <p>
                      Remove cookies, site data, cache, history and the downloads list. Your actual
                      downloaded files and open tabs stay put.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="button danger-ghost"
                    onClick={handleClear}
                    disabled={clearing}
                  >
                    {clearing ? <LoaderCircle size={15} className="spin" /> : <Trash2 size={15} />}
                    Clear data
                  </button>
                </section>

                <div className="settings-note">
                  <Shield size={15} />
                  <p>
                    Camera, microphone, notification and clipboard prompts are asked per site.
                    Those choices reset when you quit Pixel. Screen sharing always opens a picker.
                  </p>
                </div>
              </>
            )}

            {tab === 'streaming' && (
              <>
                <section className="settings-group">
                  <div className="settings-group-head">
                    <h3>Default Twitch channel</h3>
                    <p>
                      Used by Studio&apos;s chat shortcuts. The docked Chat panel can hold multiple
                      Twitch, Kick and YouTube chats. Reading works without an account; sign in
                      under Accounts to send messages.
                    </p>
                  </div>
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
                </section>

                <section className="settings-group">
                  <div className="settings-group-head">
                    <h3>Overlay server</h3>
                    <p>
                      OBS Browser Sources read from this local address. It is only reachable from
                      this computer.
                    </p>
                  </div>
                  {overlayInfo ? (
                    <>
                      <div className="copy-url">
                        <code>{overlayInfo.baseUrl}/overlay/bundle</code>
                        <button
                          type="button"
                          className="button ghost small"
                          onClick={() =>
                            onCopy(`${overlayInfo.baseUrl}/overlay/bundle`, 'OBS URL copied.')
                          }
                        >
                          <Copy size={14} />
                          Copy
                        </button>
                      </div>
                      <div className="overlay-links settings-overlay-links">
                        {['timer', 'goal', 'nowplaying', 'alert'].map((route) => (
                          <button
                            key={route}
                            type="button"
                            className="overlay-link"
                            onClick={() =>
                              onCopy(
                                `${overlayInfo.baseUrl}/overlay/${route}`,
                                `${route === 'nowplaying' ? 'Now playing' : route} OBS URL copied.`,
                              )
                            }
                          >
                            <span>{route === 'nowplaying' ? 'Now playing' : route[0].toUpperCase() + route.slice(1)}</span>
                            <Copy size={13} />
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="studio-warning">
                      <Info size={17} />
                      <div>
                        <strong>Overlay server unavailable</strong>
                        <p>Restart Pixel to try starting it again.</p>
                      </div>
                    </div>
                  )}
                </section>

                <div className="settings-note">
                  <Clapperboard size={15} />
                  <p>
                    The Stage window is frameless and appears as <strong>Pixel Stage</strong> in
                    OBS Window Capture. Press F11 for full screen and Esc to leave it.
                  </p>
                </div>
              </>
            )}

            {tab === 'about' && (
              <>
                <div className="about-hero">
                  <div className="about-brand">
                    <PixelMark size={58} />
                    <div>
                      <Wordmark className="about-wordmark" />
                      <p>Browse like a creator.</p>
                    </div>
                  </div>
                  <span className="free-badge large">FREE FOREVER</span>
                </div>

                <p className="about-copy">
                  Pixel is a free, open-source desktop browser built for people who stream. It
                  gives you a private, fast browser plus the little production studio that usually
                  means five other apps.
                </p>

                <div className="about-stats">
                  <div>
                    <span>VERSION</span>
                    <strong>{appInfo?.version || '0.4.0'}</strong>
                  </div>
                  <div>
                    <span>LICENSE</span>
                    <strong>MIT</strong>
                  </div>
                  <div>
                    <span>PLATFORM</span>
                    <strong>{platformName}</strong>
                  </div>
                  <div>
                    <span>CHROMIUM</span>
                    <strong>{appInfo?.chrome?.split('.')[0] || '—'}</strong>
                  </div>
                </div>

                <section className="settings-group update-section">
                  <div className="settings-group-head">
                    <h3>Updates</h3>
                    <p>
                      Pixel checks GitHub Releases for newer builds after launch and every few
                      hours. You choose when to download and restart.
                    </p>
                  </div>
                  <div className={`update-settings-card is-${update?.status || 'idle'}`}>
                    <span className="update-settings-icon">
                      {update?.status === 'checking' || update?.status === 'downloading' ? (
                        <LoaderCircle size={18} className="spin" />
                      ) : update?.status === 'available' ? (
                        <Download size={18} />
                      ) : update?.status === 'downloaded' ? (
                        <RefreshCw size={18} />
                      ) : update?.status === 'error' ? (
                        <TriangleAlert size={18} />
                      ) : update?.status === 'up-to-date' ? (
                        <Check size={18} />
                      ) : (
                        <Info size={18} />
                      )}
                    </span>
                    <div className="update-settings-copy">
                      <strong>
                        {update?.status === 'checking'
                          ? 'Checking for updates…'
                          : update?.status === 'available'
                            ? `Update ${update.version} is available`
                            : update?.status === 'downloading'
                              ? `Downloading Pixel ${update.version}`
                              : update?.status === 'downloaded'
                                ? `Pixel ${update.version} is ready`
                                : update?.status === 'up-to-date'
                                  ? 'Pixel is up to date'
                                  : update?.status === 'error'
                                    ? update.version
                                      ? 'Update download failed'
                                      : 'Update check failed'
                                    : update?.status === 'unsupported'
                                      ? 'Manual updates only'
                                      : 'Update checks are ready'}
                      </strong>
                      <span>
                        {update?.status === 'checking'
                          ? 'Contacting GitHub Releases.'
                          : update?.status === 'available'
                            ? update.canAutoInstall
                              ? 'Download it now; you can restart when it is ready.'
                              : 'Download the newest Mac build from GitHub and install it over this one.'
                            : update?.status === 'downloading'
                              ? `${Math.round(update.percent ?? 0)}% downloaded`
                              : update?.status === 'downloaded'
                                ? 'Restart Pixel to finish installing.'
                                : update?.status === 'up-to-date'
                                  ? `Version ${update.currentVersion} is the latest release.`
                                  : update?.status === 'error'
                                    ? update.error || 'Try again in a moment.'
                                    : update?.status === 'unsupported'
                                      ? 'This build cannot check for updates. Download the newest release from GitHub.'
                                      : 'Check GitHub Releases for a newer build.'}
                      </span>
                    </div>
                    {(update?.status === 'available' || update?.status === 'checking' ||
                      update?.status === 'downloading' || update?.status === 'downloaded' ||
                      update?.status === 'idle' || update?.status === 'up-to-date' ||
                      (update?.status === 'error' && !(update.version && update.canAutoInstall))) && (
                      <>
                        {update?.status === 'available' && update.canAutoInstall && (
                          <button
                            type="button"
                            className="button primary small"
                            onClick={onDownloadUpdate}
                          >
                            <Download size={13} />
                            Download update
                          </button>
                        )}
                        {update?.status === 'available' && !update.canAutoInstall && (
                          <button
                            type="button"
                            className="button primary small"
                            onClick={onOpenUpdateRelease}
                          >
                            <Download size={13} />
                            Download update
                          </button>
                        )}
                        {update?.status === 'downloaded' && (
                          <button
                            type="button"
                            className="button primary small"
                            onClick={onInstallUpdate}
                          >
                            <RefreshCw size={13} />
                            Restart to update
                          </button>
                        )}
                        {(update?.status === 'checking' || update?.status === 'downloading') && (
                          <button type="button" className="button ghost small" disabled>
                            <LoaderCircle size={13} className="spin" />
                            {update.status === 'checking' ? 'Checking' : 'Downloading'}
                          </button>
                        )}
                        {(update?.status === 'idle' || update?.status === 'up-to-date') && (
                          <button type="button" className="button ghost small" onClick={onCheckUpdate}>
                            <RefreshCw size={13} />
                            Check now
                          </button>
                        )}
                        {update?.status === 'error' && !(update.version && update.canAutoInstall) && (
                          <button type="button" className="button ghost small" onClick={onCheckUpdate}>
                            <RefreshCw size={13} />
                            Try again
                          </button>
                        )}
                      </>
                    )}
                    {update?.status === 'error' && update.version && update.canAutoInstall && (
                      <button
                        type="button"
                        className="button primary small"
                        onClick={onDownloadUpdate}
                      >
                        <RefreshCw size={13} />
                        Retry download
                      </button>
                    )}
                  </div>
                  {update?.status === 'error' && update.version && update.canAutoInstall && (
                    <p className="settings-error">{update.error || 'The update could not be downloaded.'}</p>
                  )}
                  {update?.status === 'available' && !update.canAutoInstall && (
                    <p className="settings-note update-signing-note">
                      <Info size={15} />
                      <span>
                        This Mac test build is not Developer ID signed, so it cannot replace
                        itself in place. The Download button fetches the latest drag-to-install
                        DMG.
                      </span>
                    </p>
                  )}
                  {update?.status === 'available' && update.canAutoInstall && (
                    <p className="studio-hint">
                      Download once, then choose Restart to update. Your tabs and Studio state are
                      preserved.
                    </p>
                  )}
                </section>

                <div className="settings-note about-credit">
                  <Sparkles size={15} />
                  <p>
                    Built with Electron, React, Vite, Lucide icons and the Ghostery adblocker
                    engine. No Pixel account, no telemetry, no paid tiers — just a better place to
                    go live.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
