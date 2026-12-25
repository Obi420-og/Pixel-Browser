import {
  ExternalLink,
  Hash,
  LoaderCircle,
  MessageSquare,
  RefreshCw,
  TriangleAlert,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { PixelWebview, Settings } from '../types';
import {
  isValidTwitchChannel,
  normalizeTwitchChannel,
  twitchChatUrl,
} from '../lib/twitch';

interface ChatDockProps {
  settings: Settings;
  onSettingsChange: (patch: Partial<Settings>) => void;
  onClose: () => void;
  onOpenUrl: (url: string) => void;
  onOpenAccounts: () => void;
}

interface ChatFrameProps {
  url: string;
  label: string;
  onOpenInTab: () => void;
}

function ChatFrame({ url, label, onOpenInTab }: ChatFrameProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    setLoading(true);
    setError(null);

    const webview = document.createElement('webview') as unknown as PixelWebview;
    webview.setAttribute('class', 'chat-webview');
    webview.setAttribute('partition', 'persist:pixel');
    webview.setAttribute('allowpopups', '');
    webview.setAttribute('aria-label', label);
    webview.setAttribute('src', url);

    const onStart = () => {
      if (!disposed) setLoading(true);
    };
    const onStop = () => {
      if (!disposed) setLoading(false);
    };
    const onFail = (event: Event) => {
      if (disposed) return;
      const failure = event as Event & {
        errorCode?: number;
        errorDescription?: string;
        isMainFrame?: boolean;
      };
      if (failure.isMainFrame === false) return;
      if (failure.errorCode === -3 || failure.errorCode === 0) return;
      setLoading(false);
      setError(failure.errorDescription || 'Twitch chat could not be loaded.');
    };

    webview.addEventListener('did-start-loading', onStart);
    webview.addEventListener('did-stop-loading', onStop);
    webview.addEventListener('did-fail-load', onFail);
    host.appendChild(webview);

    return () => {
      disposed = true;
      webview.removeEventListener('did-start-loading', onStart);
      webview.removeEventListener('did-stop-loading', onStop);
      webview.removeEventListener('did-fail-load', onFail);
      webview.remove();
    };
  }, [url, label, attempt]);

  return (
    <div className="chat-frame">
      <div ref={hostRef} className="chat-webview-host" />
      {loading && !error && <div className="chat-loading-bar" aria-hidden="true" />}
      {loading && !error && (
        <div className="chat-loading-chip">
          <LoaderCircle size={13} className="spin" />
          Loading chat
        </div>
      )}
      {error && (
        <div className="chat-error" role="alert">
          <span className="chat-error-icon">
            <TriangleAlert size={19} />
          </span>
          <strong>Chat didn&apos;t load</strong>
          <p>{error}</p>
          <div className="chat-error-actions">
            <button type="button" className="button ghost small" onClick={() => setAttempt((v) => v + 1)}>
              <RefreshCw size={13} />
              Try again
            </button>
            <button type="button" className="text-button" onClick={onOpenInTab}>
              Open in tab
              <ExternalLink size={12} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ChatDock({
  settings,
  onSettingsChange,
  onClose,
  onOpenUrl,
  onOpenAccounts,
}: ChatDockProps) {
  const [draft, setDraft] = useState(settings.twitchChannel);
  const [loadedChannel, setLoadedChannel] = useState(() =>
    isValidTwitchChannel(settings.twitchChannel)
      ? normalizeTwitchChannel(settings.twitchChannel)
      : '',
  );
  const [formError, setFormError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);

  const loadChannel = (event?: FormEvent) => {
    event?.preventDefault();
    const next = normalizeTwitchChannel(draft);
    if (!isValidTwitchChannel(next)) {
      setFormError('Use a Twitch channel name with 2–25 letters, numbers or underscores.');
      return;
    }
    setFormError('');
    setDraft(next);
    onSettingsChange({ twitchChannel: next });
    setLoadedChannel(next);
    setReloadToken((value) => value + 1);
  };

  const refresh = () => {
    if (loadedChannel) setReloadToken((value) => value + 1);
  };

  return (
    <aside className="studio chat-dock" aria-label="Live chat">
      <header className="studio-head chat-dock-head">
        <div>
          <p className="eyebrow">STREAM CHAT</p>
          <h2>
            Chat
            {loadedChannel && <span className="chat-channel-tag">#{loadedChannel}</span>}
          </h2>
        </div>
        <div className="chat-head-actions">
          <button
            type="button"
            className="icon-button"
            onClick={refresh}
            disabled={!loadedChannel}
            aria-label="Reload chat"
            title="Reload chat"
          >
            <RefreshCw size={16} />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => loadedChannel && onOpenUrl(twitchChatUrl(loadedChannel))}
            disabled={!loadedChannel}
            aria-label="Open chat in a tab"
            title="Open chat in a tab"
          >
            <ExternalLink size={16} />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close chat"
            title="Close chat"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      <form className="chat-channel-form" onSubmit={loadChannel}>
        <Hash size={14} />
        <input
          className="input"
          value={draft}
          maxLength={60}
          autoFocus={!loadedChannel}
          onChange={(event) => {
            setDraft(event.target.value);
            setFormError('');
            onSettingsChange({ twitchChannel: event.target.value });
          }}
          placeholder="Twitch channel"
          aria-label="Twitch channel"
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" className="chat-load-button">
          Load
        </button>
      </form>
      {formError && <p className="chat-form-error">{formError}</p>}

      <div className="chat-dock-body">
        {loadedChannel ? (
          <ChatFrame
            key={`${loadedChannel}-${reloadToken}`}
            url={twitchChatUrl(loadedChannel)}
            label={`Twitch chat for ${loadedChannel}`}
            onOpenInTab={() => onOpenUrl(twitchChatUrl(loadedChannel))}
          />
        ) : (
          <div className="chat-empty">
            <span className="chat-empty-icon">
              <MessageSquare size={26} />
            </span>
            <h3>Your chat, docked.</h3>
            <p>
              Enter your Twitch channel above. Reading chat works without signing in; sign in
              once to send messages and Pixel will remember your session.
            </p>
            <button type="button" className="button ghost" onClick={onOpenAccounts}>
              <UserRound size={14} />
              Accounts &amp; sign-ins
            </button>
          </div>
        )}
      </div>

      <footer className="chat-dock-foot">
        <span>
          <UserRound size={12} />
          Sending messages uses your Twitch login.
        </span>
        <button
          type="button"
          className="text-button"
          onClick={() => onOpenUrl('https://www.twitch.tv/login')}
        >
          Sign in
        </button>
        <button type="button" className="text-button" onClick={onOpenAccounts}>
          All accounts
        </button>
      </footer>
    </aside>
  );
}
