import {
  CirclePlay,
  ExternalLink,
  LoaderCircle,
  MessageSquare,
  Radio,
  RefreshCw,
  TriangleAlert,
  UserRound,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ChatProvider, ChatSource, PixelWebview, Settings } from '../types';
import {
  CHAT_PROVIDERS,
  MAX_CHAT_SOURCES,
  chatProviderInfo,
  chatSourceLabel,
  chatSourceUrl,
  parseChatTarget,
} from '../lib/chat';
import { makeId } from '../lib/format';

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
  serviceLabel: string;
  onOpenInTab: () => void;
}

const PROVIDER_ICONS: Record<ChatProvider, typeof MessageSquare> = {
  twitch: Radio,
  kick: Zap,
  youtube: CirclePlay,
};

function ChatFrame({ url, label, serviceLabel, onOpenInTab }: ChatFrameProps) {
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
      setError(failure.errorDescription || `${serviceLabel} could not be loaded.`);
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
  }, [url, label, serviceLabel, attempt]);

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

interface ChatSourceCardProps {
  source: ChatSource;
  reloadToken: number;
  onRefresh: () => void;
  onRemove: () => void;
  onOpenInTab: () => void;
}

function ChatSourceCard({
  source,
  reloadToken,
  onRefresh,
  onRemove,
  onOpenInTab,
}: ChatSourceCardProps) {
  const info = chatProviderInfo(source.provider);
  const Icon = PROVIDER_ICONS[source.provider] || MessageSquare;

  return (
    <section className="chat-source" aria-label={chatSourceLabel(source)}>
      <header className="chat-source-head">
        <span className={`chat-source-provider provider-${source.provider}`} aria-hidden="true">
          <Icon size={13} />
        </span>
        <div className="chat-source-copy">
          <strong>{info.label}</strong>
          <span>{source.target}</span>
        </div>
        <div className="chat-source-actions">
          <button
            type="button"
            onClick={onRefresh}
            aria-label={`Reload ${info.label} chat`}
            title="Reload chat"
          >
            <RefreshCw size={14} />
          </button>
          <button
            type="button"
            onClick={onOpenInTab}
            aria-label={`Open ${info.label} chat in a tab`}
            title="Open in a tab"
          >
            <ExternalLink size={14} />
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${info.label} chat`}
            title="Remove chat"
          >
            <X size={14} />
          </button>
        </div>
      </header>
      <ChatFrame
        key={`${source.id}:${reloadToken}`}
        url={chatSourceUrl(source)}
        label={`${info.label} chat for ${source.target}`}
        serviceLabel={`${info.label} chat`}
        onOpenInTab={onOpenInTab}
      />
    </section>
  );
}

export function ChatDock({
  settings,
  onSettingsChange,
  onClose,
  onOpenUrl,
  onOpenAccounts,
}: ChatDockProps) {
  const sources = settings.chatSources ?? [];
  const [provider, setProvider] = useState<ChatProvider>('twitch');
  const [draft, setDraft] = useState('');
  const [formError, setFormError] = useState('');
  const [reloadTokens, setReloadTokens] = useState<Record<string, number>>({});
  const info = chatProviderInfo(provider);
  const ProviderIcon = PROVIDER_ICONS[provider];

  const addSource = (event: FormEvent) => {
    event.preventDefault();
    const target = parseChatTarget(provider, draft);
    if (!target) {
      setFormError(info.error);
      return;
    }
    if (sources.some((source) => source.provider === provider && source.target === target)) {
      setFormError('That chat is already in the dock.');
      return;
    }
    if (sources.length >= MAX_CHAT_SOURCES) {
      setFormError(`You can keep up to ${MAX_CHAT_SOURCES} chats in the dock.`);
      return;
    }

    const nextSource: ChatSource = { id: makeId(), provider, target };
    const patch: Partial<Settings> = { chatSources: [...sources, nextSource] };
    if (provider === 'twitch' && !parseChatTarget('twitch', settings.twitchChannel)) {
      patch.twitchChannel = target;
    }
    onSettingsChange(patch);
    setDraft('');
    setFormError('');
  };

  const removeSource = (id: string) => {
    onSettingsChange({ chatSources: sources.filter((source) => source.id !== id) });
  };

  const refreshSource = (id: string) => {
    setReloadTokens((previous) => ({ ...previous, [id]: (previous[id] || 0) + 1 }));
  };

  const refreshAll = () => {
    setReloadTokens((previous) => {
      const next = { ...previous };
      for (const source of sources) next[source.id] = (next[source.id] || 0) + 1;
      return next;
    });
  };

  return (
    <aside className="studio chat-dock" aria-label="Live chat">
      <header className="studio-head chat-dock-head">
        <div>
          <p className="eyebrow">STREAM CHAT</p>
          <h2>
            Chat
            {sources.length > 0 && (
              <span className="chat-channel-tag">
                {sources.length} {sources.length === 1 ? 'chat' : 'chats'}
              </span>
            )}
          </h2>
        </div>
        <div className="chat-head-actions">
          <button
            type="button"
            className="icon-button"
            onClick={refreshAll}
            disabled={sources.length === 0}
            aria-label="Reload all chats"
            title="Reload all chats"
          >
            <RefreshCw size={16} />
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

      <form className="chat-channel-form chat-add-form" onSubmit={addSource}>
        <ProviderIcon size={15} />
        <select
          className="chat-provider-select"
          value={provider}
          onChange={(event) => {
            setProvider(event.target.value as ChatProvider);
            setDraft('');
            setFormError('');
          }}
          aria-label="Chat service"
        >
          {CHAT_PROVIDERS.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>
        <input
          className="input"
          value={draft}
          maxLength={200}
          onChange={(event) => {
            setDraft(event.target.value);
            setFormError('');
          }}
          placeholder={info.placeholder}
          aria-label={info.inputLabel}
          title={info.hint}
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" className="chat-load-button">
          Add
        </button>
      </form>
      {formError && <p className="chat-form-error">{formError}</p>}

      <div className="chat-dock-body chat-dock-sources">
        {sources.length > 0 ? (
          sources.map((source) => (
            <ChatSourceCard
              key={source.id}
              source={source}
              reloadToken={reloadTokens[source.id] || 0}
              onRefresh={() => refreshSource(source.id)}
              onRemove={() => removeSource(source.id)}
              onOpenInTab={() => onOpenUrl(chatSourceUrl(source))}
            />
          ))
        ) : (
          <div className="chat-empty">
            <span className="chat-empty-icon">
              <MessageSquare size={26} />
            </span>
            <h3>Your chats, docked.</h3>
            <p>
              Add a Twitch or Kick channel, or a YouTube live video above. You can stack up to
              {' '}
              {MAX_CHAT_SOURCES} chats here.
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
          Reading works without an account. Sign in to send messages.
        </span>
        <button type="button" className="text-button" onClick={onOpenAccounts}>
          Accounts &amp; sign-ins
        </button>
      </footer>
    </aside>
  );
}
