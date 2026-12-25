import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ALERT_SOUNDS, normalizeStudio } from './defaults.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const overlayDir = path.join(__dirname, 'overlays');
const DEFAULT_PORT = 4780;
const PORT_ATTEMPTS = 20;
const WIDGETS = new Set(['timer', 'goal', 'nowplaying', 'alert', 'bundle']);
const MAX_BODY_BYTES = 64 * 1024;

const WIDGET_MARKUP = `
<main class="stage" id="stage">
  <section class="widget widget-timer" id="widget-timer">
    <div class="timer-head"><span class="live-dot"></span><span id="timer-label">LIVE</span></div>
    <div class="timer-clock" id="timer-clock">00:00:00</div>
  </section>
  <section class="widget widget-goal" id="widget-goal">
    <div class="goal-top">
      <span class="widget-kicker" id="goal-label">Follower goal</span>
      <span class="goal-count"><span id="goal-current">0</span><span class="goal-total">/ <span id="goal-target">100</span></span></span>
    </div>
    <div class="goal-track"><div class="goal-fill" id="goal-fill"></div></div>
    <div class="goal-foot"><span id="goal-percent">0% complete</span><span id="goal-remaining">100 to go</span></div>
  </section>
  <section class="widget widget-now" id="widget-now">
    <div class="eq" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
    <div class="now-copy">
      <div class="widget-kicker">Now playing</div>
      <div class="now-title" id="now-title"></div>
      <div class="now-artist" id="now-artist"></div>
    </div>
  </section>
  <section class="widget widget-alert" id="widget-alert" role="status" aria-live="polite">
    <div class="alert-sparks" id="alert-sparks"></div>
    <div class="alert-card">
      <div class="alert-eyebrow" id="alert-eyebrow"></div>
      <div class="alert-message" id="alert-message"></div>
    </div>
  </section>
</main>`;

function truncate(value, length) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, length);
}

function overlayHtml(widget) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'"
    />
    <title>Pixel overlay · ${widget}</title>
    <link rel="stylesheet" href="/assets/overlay.css" />
  </head>
  <body data-widget="${widget}">
    ${WIDGET_MARKUP}
    <script src="/assets/overlay.js"></script>
  </body>
</html>`;
}

function landingHtml(origin) {
  const links = [
    ['Bundle — all widgets', '/overlay/bundle', '1920 × 1080'],
    ['Stream timer', '/overlay/timer', '320 × 170'],
    ['Goal bar', '/overlay/goal', '500 × 150'],
    ['Now playing', '/overlay/nowplaying', '500 × 140'],
    ['Alerts', '/overlay/alert', '1280 × 720'],
  ];
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Pixel overlays</title>
    <style>
      :root { color-scheme: dark; }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; padding: 48px 24px; background: #08080f; color: #f4f2ff; font-family: "Avenir Next", "Segoe UI", Arial, sans-serif; }
      .wrap { max-width: 780px; margin: 0 auto; }
      .brand { display: flex; align-items: center; gap: 12px; margin-bottom: 28px; }
      .mark { width: 34px; height: 34px; border-radius: 10px; background: conic-gradient(from 210deg, #8b5cf6, #22d3ee, #f472b6, #8b5cf6); box-shadow: 0 0 30px rgba(139, 92, 246, .5); }
      .brand span { font-size: 20px; font-weight: 800; letter-spacing: -0.02em; }
      h1 { margin: 0 0 10px; font-size: 34px; letter-spacing: -0.035em; }
      p { margin: 0 0 28px; color: #a7a4c2; line-height: 1.6; }
      .links { display: grid; gap: 10px; }
      a.row { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 16px 18px; border: 1px solid rgba(255,255,255,.11); border-radius: 14px; background: rgba(255,255,255,.035); color: inherit; text-decoration: none; }
      a.row:hover { border-color: rgba(139,92,246,.65); background: rgba(139,92,246,.1); }
      .meta { color: #9793b5; font-size: 13px; white-space: nowrap; }
      .url { margin-top: 26px; padding: 16px; border-radius: 12px; background: #11111c; color: #c9bcff; font: 13px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace; word-break: break-all; }
      .note { margin-top: 22px; font-size: 13px; color: #7e7b9d; }
      code { color: #d8d4f4; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="brand"><div class="mark"></div><span>pixel overlays</span></div>
      <h1>Your overlays are live.</h1>
      <p>Add one of these as an OBS Browser Source. The bundle is easiest — it combines the timer, goal bar, now playing and alerts. Keep Pixel open while you stream.</p>
      <div class="links">
        ${links
          .map(
            ([label, href, size]) =>
              `<a class="row" href="${href}" target="_blank" rel="noreferrer"><span>${label}</span><span class="meta">${size}</span></a>`,
          )
          .join('\n        ')}
      </div>
      <div class="url">Browser Source URL base: ${origin}/overlay/bundle</div>
      <p class="note">Alerts can also be triggered locally: <code>POST ${origin}/api/alert</code> with a JSON body like <code>{"message":"Raid incoming!","eyebrow":"RAID","sound":"chime"}</code>.</p>
    </div>
  </body>
</html>`;
}

async function listenOnPort(server, host, port) {
  await new Promise((resolve, reject) => {
    const onError = (error) => {
      server.off('listening', onListening);
      reject(error);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body is too large'), { statusCode: 413 }));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(Object.assign(new Error('Body must be valid JSON'), { statusCode: 400 }));
      }
    });
    request.on('error', reject);
  });
}

function sendJson(response, statusCode, body) {
  const payload = JSON.stringify(body);
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
  response.end(payload);
}

export async function startOverlayServer({ studio, port = DEFAULT_PORT, host = '127.0.0.1', onAlert }) {
  const state = { studio: normalizeStudio(studio) };
  const clients = new Set();

  let css = '';
  let js = '';
  try {
    [css, js] = await Promise.all([
      fs.readFile(path.join(overlayDir, 'overlay.css'), 'utf8'),
      fs.readFile(path.join(overlayDir, 'overlay.js'), 'utf8'),
    ]);
  } catch (error) {
    console.error('[pixel] Overlay assets could not be loaded:', error.message);
  }

  const htmlCache = new Map();
  for (const widget of WIDGETS) htmlCache.set(widget, overlayHtml(widget));

  function getOrigin(request) {
    return `http://${request.headers.host || `${host}:${assignedPort}`}`;
  }

  function writeEvent(response, event, payload) {
    try {
      response.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    } catch {
      clients.delete(response);
    }
  }

  function broadcast(event, payload) {
    for (const response of clients) writeEvent(response, event, payload);
  }

  function triggerAlert(input = {}) {
    const sound = ALERT_SOUNDS.includes(input.sound) ? input.sound : state.studio.alert.sound;
    const alert = {
      id: randomUUID(),
      eyebrow: truncate(input.eyebrow ?? state.studio.alert.eyebrow, 40) || 'ALERT',
      message: truncate(input.message ?? state.studio.alert.message, 160) || 'Hello from Pixel!',
      duration: Math.min(15000, Math.max(1200, Number(input.duration) || 5000)),
      sound: sound || 'none',
    };
    broadcast('alert', alert);
    if (typeof onAlert === 'function') {
      try {
        onAlert(alert);
      } catch (error) {
        console.error('[pixel] Alert callback failed:', error.message);
      }
    }
    return alert;
  }

  function setStudio(nextStudio) {
    state.studio = normalizeStudio(nextStudio);
    broadcast('studio', { studio: state.studio, serverTime: Date.now() });
    return state.studio;
  }

  async function handleRequest(request, response) {
    const url = new URL(request.url || '/', getOrigin(request));
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const origin = getOrigin(request);

    if (request.method === 'GET' || request.method === 'HEAD') {
      if (pathname === '/') {
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        response.end(request.method === 'HEAD' ? undefined : landingHtml(origin));
        return;
      }

      if (pathname === '/assets/overlay.css') {
        response.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-store' });
        response.end(request.method === 'HEAD' ? undefined : css);
        return;
      }

      if (pathname === '/assets/overlay.js') {
        response.writeHead(200, {
          'Content-Type': 'text/javascript; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        response.end(request.method === 'HEAD' ? undefined : js);
        return;
      }

      if (pathname === '/favicon.ico') {
        response.writeHead(204);
        response.end();
        return;
      }

      const overlayMatch = pathname.match(/^\/overlay\/([a-z]+)$/);
      if (overlayMatch && WIDGETS.has(overlayMatch[1])) {
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        response.end(request.method === 'HEAD' ? undefined : htmlCache.get(overlayMatch[1]));
        return;
      }

      if (pathname === '/api/health') {
        sendJson(response, 200, { ok: true, name: 'Pixel overlays', serverTime: Date.now() });
        return;
      }

      if (pathname === '/api/state') {
        sendJson(response, 200, { studio: state.studio, serverTime: Date.now() });
        return;
      }

      if (pathname === '/api/events') {
        response.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        });
        response.write('retry: 1000\n\n');
        clients.add(response);
        writeEvent(response, 'studio', { studio: state.studio, serverTime: Date.now() });
        response.on('close', () => clients.delete(response));
        return;
      }
    }

    if (pathname === '/api/alert' && request.method === 'POST') {
      const contentType = String(request.headers['content-type'] || '');
      if (!contentType.toLowerCase().includes('application/json')) {
        sendJson(response, 415, { error: 'Content-Type must be application/json' });
        return;
      }
      try {
        const body = await readJsonBody(request);
        const alert = triggerAlert(body);
        sendJson(response, 200, { ok: true, alert });
      } catch (error) {
        sendJson(response, error.statusCode || 400, { error: error.message || 'Invalid request' });
      }
      return;
    }

    if (pathname === '/api/alert') {
      sendJson(response, 405, { error: 'Use POST with an application/json body' });
      return;
    }

    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
  }

  const server = http.createServer((request, response) => {
    handleRequest(request, response).catch((error) => {
      console.error('[pixel] Overlay request failed:', error);
      if (!response.headersSent) {
        response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      response.end('Overlay server error');
    });
  });

  let assignedPort = null;
  let lastError = null;
  for (let attempt = 0; attempt < PORT_ATTEMPTS; attempt += 1) {
    const candidate = port + attempt;
    try {
      await listenOnPort(server, host, candidate);
      assignedPort = candidate;
      break;
    } catch (error) {
      lastError = error;
      if (error?.code !== 'EADDRINUSE' && error?.code !== 'EACCES') break;
    }
  }

  if (!assignedPort) {
    throw new Error(`Could not start overlay server: ${lastError?.message || 'no available port'}`);
  }

  const heartbeat = setInterval(() => {
    for (const response of clients) {
      try {
        response.write(': keep-alive\n\n');
      } catch {
        clients.delete(response);
      }
    }
  }, 15000);
  heartbeat.unref?.();

  const baseUrl = `http://${host}:${assignedPort}`;

  return {
    baseUrl,
    port: assignedPort,
    setStudio,
    triggerAlert,
    getStudio: () => state.studio,
    close: () =>
      new Promise((resolve) => {
        clearInterval(heartbeat);
        for (const response of clients) {
          try {
            response.end();
          } catch {
            // Ignore closed connections.
          }
        }
        clients.clear();
        server.closeAllConnections?.();
        server.close(() => resolve());
      }),
  };
}
