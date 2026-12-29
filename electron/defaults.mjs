import { randomUUID } from 'node:crypto';

export const ALERT_SOUNDS = ['none', 'chime', 'pop', 'riser'];
export const MAX_CHAT_SOURCES = 4;

export const DEFAULT_SETTINGS = {
  searchEngine: 'duckduckgo',
  startup: 'restore',
  accent: 'violet',
  customAccent: '',
  compactMode: false,
  reduceMotion: false,
  autoNowPlaying: false,
  shieldEnabled: true,
  twitchChannel: '',
  chatSources: [],
  onboardingDone: false,
};

export const DEFAULT_STUDIO = {
  live: {
    running: false,
    startedAt: null,
    accumulatedMs: 0,
  },
  timer: {
    label: 'LIVE',
    visible: true,
  },
  goal: {
    label: 'Follower goal',
    current: 0,
    target: 100,
    visible: true,
  },
  nowPlaying: {
    title: '',
    artist: '',
    visible: true,
  },
  alert: {
    eyebrow: 'NEW FOLLOWER',
    message: 'Thanks for hanging out!',
    sound: 'none',
  },
};

export function defaultState() {
  return {
    version: 1,
    tabs: [],
    activeTabId: null,
    splitTabId: null,
    closedTabs: [],
    bookmarks: [],
    history: [],
    notes: [],
    workspaces: [],
    activeWorkspaceId: null,
    settings: { ...DEFAULT_SETTINGS },
    studio: structuredClone(DEFAULT_STUDIO),
    downloads: [],
  };
}

export function normalizeStudio(value) {
  const fallback = DEFAULT_STUDIO;
  const source = value && typeof value === 'object' ? value : {};
  const live = source.live && typeof source.live === 'object' ? source.live : {};
  const timer = source.timer && typeof source.timer === 'object' ? source.timer : {};
  const goal = source.goal && typeof source.goal === 'object' ? source.goal : {};
  const nowPlaying =
    source.nowPlaying && typeof source.nowPlaying === 'object' ? source.nowPlaying : {};
  const alert = source.alert && typeof source.alert === 'object' ? source.alert : {};

  const number = (input, fallbackValue, min = 0, max = 1_000_000_000) => {
    const parsed = Number(input);
    if (!Number.isFinite(parsed)) return fallbackValue;
    return Math.min(max, Math.max(min, parsed));
  };

  const allowedSounds = new Set(ALERT_SOUNDS);

  return {
    live: {
      running: Boolean(live.running),
      startedAt:
        live.startedAt === null || live.startedAt === undefined
          ? null
          : number(live.startedAt, null, 0, 9_999_999_999_999),
      accumulatedMs: number(live.accumulatedMs, fallback.live.accumulatedMs, 0, 999_999_999_999),
    },
    timer: {
      label: String(timer.label ?? fallback.timer.label).slice(0, 32) || fallback.timer.label,
      visible: timer.visible !== false,
    },
    goal: {
      label: String(goal.label ?? fallback.goal.label).slice(0, 60) || fallback.goal.label,
      current: number(goal.current, fallback.goal.current, 0, 1_000_000_000),
      target: Math.max(
        1,
        number(goal.target, fallback.goal.target, 1, 1_000_000_000),
      ),
      visible: goal.visible !== false,
    },
    nowPlaying: {
      title: String(nowPlaying.title ?? fallback.nowPlaying.title).slice(0, 140),
      artist: String(nowPlaying.artist ?? fallback.nowPlaying.artist).slice(0, 140),
      visible: nowPlaying.visible !== false,
    },
    alert: {
      eyebrow: String(alert.eyebrow ?? fallback.alert.eyebrow).slice(0, 40) || fallback.alert.eyebrow,
      message: String(alert.message ?? fallback.alert.message).slice(0, 160) || fallback.alert.message,
      sound: allowedSounds.has(alert.sound) ? alert.sound : fallback.alert.sound,
    },
  };
}

const CHAT_PROVIDERS = new Set(['twitch', 'kick', 'youtube']);
const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

function normalizeTwitchChatTarget(value) {
  const cleaned = String(value || '')
    .trim()
    .replace(/^@/, '')
    .replace(/^https?:\/\/(?:www\.)?twitch\.tv\//i, '')
    .split(/[/?#]/)[0]
    .toLowerCase();
  return /^[a-z0-9_]{2,25}$/.test(cleaned) ? cleaned : '';
}

function normalizeKickChatTarget(value) {
  let raw = String(value || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw) || /^(?:www\.)?kick\.com\//i.test(raw)) {
    try {
      const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (/(^|\.)kick\.com$/i.test(url.hostname)) raw = url.pathname;
    } catch {
      // Treat it as a plain channel name below.
    }
  }
  const cleaned = raw.replace(/^@/, '').split(/[/?#]/)[0].toLowerCase();
  return /^[a-z0-9_.-]{2,40}$/.test(cleaned) ? cleaned : '';
}

function extractYouTubeChatTarget(value) {
  const raw = String(value || '').trim();
  if (YOUTUBE_VIDEO_ID.test(raw)) return raw;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (/(^|\.)youtu\.be$/i.test(url.hostname)) {
      const id = url.pathname.split('/').filter(Boolean)[0] || '';
      if (YOUTUBE_VIDEO_ID.test(id)) return id;
    }
    if (/(^|\.)youtube\.com$/i.test(url.hostname)) {
      const queryId = url.searchParams.get('v') || '';
      if (YOUTUBE_VIDEO_ID.test(queryId)) return queryId;
      const parts = url.pathname.split('/').filter(Boolean);
      if (
        ['live', 'shorts', 'embed', 'v'].includes(parts[0]) &&
        YOUTUBE_VIDEO_ID.test(parts[1] || '')
      ) {
        return parts[1];
      }
    }
  } catch {
    // Fall back to a loose URL/ID scan below.
  }
  const match = raw.match(/(?:v=|youtu\.be\/|\/live\/|\/shorts\/|\/embed\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : '';
}

function normalizeChatTarget(provider, value) {
  if (provider === 'twitch') return normalizeTwitchChatTarget(value);
  if (provider === 'kick') return normalizeKickChatTarget(value);
  if (provider === 'youtube') return extractYouTubeChatTarget(value);
  return '';
}

function normalizeChatSources(rawSources, legacyTwitch) {
  const out = [];
  const seenTargets = new Set();
  const seenIds = new Set();
  if (Array.isArray(rawSources)) {
    for (const item of rawSources) {
      if (!item || typeof item !== 'object') continue;
      const provider = CHAT_PROVIDERS.has(item.provider) ? item.provider : '';
      if (!provider) continue;
      const target = normalizeChatTarget(provider, item.target);
      if (!target) continue;
      const key = `${provider}:${target}`;
      if (seenTargets.has(key)) continue;
      seenTargets.add(key);
      let id = typeof item.id === 'string' && item.id ? item.id : randomUUID();
      if (seenIds.has(id)) id = randomUUID();
      seenIds.add(id);
      out.push({ id, provider, target });
      if (out.length >= MAX_CHAT_SOURCES) break;
    }
    return out;
  }
  const legacyTarget = normalizeChatTarget('twitch', legacyTwitch);
  if (legacyTarget) {
    out.push({ id: randomUUID(), provider: 'twitch', target: legacyTarget });
  }
  return out;
}

export function normalizeSettings(value) {
  const fallback = DEFAULT_SETTINGS;
  const source = value && typeof value === 'object' ? value : {};
  const engines = new Set(['duckduckgo', 'google', 'brave', 'startpage', 'youtube']);
  const accents = new Set(['violet', 'cyan', 'pink', 'lime']);
  return {
    searchEngine: engines.has(source.searchEngine) ? source.searchEngine : fallback.searchEngine,
    startup: source.startup === 'newtab' ? 'newtab' : 'restore',
    accent: accents.has(source.accent) ? source.accent : fallback.accent,
    customAccent: /^#[0-9a-f]{6}$/i.test(String(source.customAccent ?? ''))
      ? String(source.customAccent).toLowerCase()
      : '',
    compactMode: Boolean(source.compactMode),
    reduceMotion: Boolean(source.reduceMotion),
    autoNowPlaying: Boolean(source.autoNowPlaying),
    shieldEnabled: source.shieldEnabled !== false,
    twitchChannel: String(source.twitchChannel ?? '').slice(0, 60),
    chatSources: normalizeChatSources(source.chatSources, source.twitchChannel),
    onboardingDone: Boolean(source.onboardingDone),
  };
}
