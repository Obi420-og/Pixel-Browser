import { useEffect, useRef } from 'react';
import { RotateCw, TriangleAlert } from 'lucide-react';
import type { PixelWebview, Tab, WebviewEvent } from '../types';

interface WebPaneProps {
  tab: Tab;
  registerWebview: (id: string, webview: PixelWebview | null) => void;
  onEvent: (id: string, event: WebviewEvent) => void;
  onOpenTab: (url: string, activate: boolean) => void;
  onHoverUrl: (url: string | null) => void;
  onRetry: (id: string) => void;
}

export function WebPane({
  tab,
  registerWebview,
  onEvent,
  onOpenTab,
  onHoverUrl,
  onRetry,
}: WebPaneProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const webviewRef = useRef<PixelWebview | null>(null);
  const mutedRef = useRef(tab.muted);
  mutedRef.current = tab.muted;

  const registerRef = useRef(registerWebview);
  registerRef.current = registerWebview;
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;
  const onOpenTabRef = useRef(onOpenTab);
  onOpenTabRef.current = onOpenTab;
  const onHoverUrlRef = useRef(onHoverUrl);
  onHoverUrlRef.current = onHoverUrl;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // Build the <webview> imperatively. Attributes such as allowpopups have to
    // be present when Electron creates the guest, before any content can call
    // window.open. React's boolean prop mapping does not guarantee that.
    const webview = document.createElement('webview') as unknown as PixelWebview;
    webview.className = 'webview';
    webview.setAttribute('partition', 'persist:pixel');
    webview.setAttribute('allowpopups', '');
    webview.setAttribute('allowfullscreen', '');
    webviewRef.current = webview;

    const send = (event: WebviewEvent) => onEventRef.current(tab.id, event);
    const listeners: { name: string; handler: (event: any) => void }[] = [];
    const listen = (name: string, handler: (event: any) => void) => {
      webview.addEventListener(name, handler as EventListener);
      listeners.push({ name, handler });
    };

    const reportNavState = () => {
      try {
        send({
          type: 'nav-state',
          canGoBack: Boolean(webview.canGoBack()),
          canGoForward: Boolean(webview.canGoForward()),
        });
      } catch {
        // The guest may already be gone.
      }
    };

    listen('did-start-loading', () => send({ type: 'start-loading' }));

    listen('did-stop-loading', () => {
      send({ type: 'stop-loading' });
      reportNavState();
    });

    listen('did-navigate', (event) => {
      if (event.isMainFrame === false) return;
      send({ type: 'navigate', url: event.url });
      reportNavState();
    });

    listen('did-navigate-in-page', (event) => {
      if (event.isMainFrame === false) return;
      send({ type: 'navigate', url: event.url, inPage: true });
      reportNavState();
    });

    listen('page-title-updated', (event) => {
      if (typeof event.title === 'string') send({ type: 'title', title: event.title });
    });

    listen('page-favicon-updated', (event) => {
      if (Array.isArray(event.favicons)) send({ type: 'favicon', favicons: event.favicons });
    });

    listen('did-fail-load', (event) => {
      if (event.isMainFrame === false) return;
      if (event.errorCode === -3) return;
      send({
        type: 'fail',
        code: event.errorCode,
        description: event.errorDescription || 'The page could not be loaded.',
        url: event.validatedURL || event.url || '',
      });
    });

    listen('render-process-gone', (event) => {
      send({ type: 'crashed', reason: event.details?.reason || 'unknown' });
    });

    listen('update-target-url', (event) => {
      onHoverUrlRef.current(event.url || null);
    });

    listen('ipc-message', (event) => {
      if (event.channel !== 'pixel:open-tab') return;
      const payload = event.args?.[0];
      if (payload && typeof payload.url === 'string') {
        onOpenTabRef.current(payload.url, Boolean(payload.activate));
      }
    });

    listen('found-in-page', (event) => {
      const result = event.result;
      if (!result) return;
      send({
        type: 'find-result',
        activeMatchOrdinal: result.activeMatchOrdinal || 0,
        matches: result.matches || 0,
      });
    });

    listen('dom-ready', () => {
      try {
        webview.setAudioMuted(Boolean(mutedRef.current));
      } catch {
        // Audio muting is best-effort.
      }
    });

    const clearHover = () => onHoverUrlRef.current(null);
    webview.addEventListener('mouseleave', clearHover);

    host.appendChild(webview);
    registerRef.current(tab.id, webview);
    webview.setAttribute('src', tab.initialUrl);

    return () => {
      for (const { name, handler } of listeners) {
        webview.removeEventListener(name, handler as EventListener);
      }
      webview.removeEventListener('mouseleave', clearHover);
      registerRef.current(tab.id, null);
      webviewRef.current = null;
      onHoverUrlRef.current(null);
      if (webview.parentNode === host) host.removeChild(webview);
    };
    // The lifetime of a webview is tied to the tab id. Callbacks are kept fresh via refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab.id]);

  useEffect(() => {
    const webview = webviewRef.current;
    if (!webview) return;
    try {
      webview.setAudioMuted(Boolean(tab.muted));
    } catch {
      // Ignore if the guest is not ready.
    }
  }, [tab.muted]);

  return (
    <div className="web-pane">
      <div ref={hostRef} className="webview-host" />

      {tab.error && (
        <div className="web-error" role="alert">
          <div className="web-error-card">
            <div className="web-error-icon">
              <TriangleAlert size={24} />
            </div>
            <p className="eyebrow">PAGE UNAVAILABLE</p>
            <h2>This page couldn&apos;t load.</h2>
            <p className="web-error-copy">
              {tab.error.description || 'The site may be offline, or the address may be incorrect.'}
            </p>
            <p className="web-error-url" title={tab.error.url}>
              {tab.error.url}
            </p>
            <div className="web-error-actions">
              <button type="button" className="button primary" onClick={() => onRetry(tab.id)}>
                <RotateCw size={15} />
                Try again
              </button>
              <button
                type="button"
                className="button ghost"
                onClick={() => {
                  const webview = webviewRef.current;
                  if (!webview) return;
                  if (webview.canGoBack()) webview.goBack();
                  else onRetry(tab.id);
                }}
              >
                Go back
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
