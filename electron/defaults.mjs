export const ALERT_SOUNDS = ['none', 'chime', 'pop', 'riser'];

export const DEFAULT_SETTINGS = {
  searchEngine: 'duckduckgo',
  startup: 'restore',
  accent: 'violet',
  reduceMotion: false,
  shieldEnabled: true,
  twitchChannel: '',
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

export function normalizeSettings(value) {
  const fallback = DEFAULT_SETTINGS;
  const source = value && typeof value === 'object' ? value : {};
  const engines = new Set(['duckduckgo', 'google', 'brave', 'startpage', 'youtube']);
  const accents = new Set(['violet', 'cyan', 'pink', 'lime']);
  return {
    searchEngine: engines.has(source.searchEngine) ? source.searchEngine : fallback.searchEngine,
    startup: source.startup === 'newtab' ? 'newtab' : 'restore',
    accent: accents.has(source.accent) ? source.accent : fallback.accent,
    reduceMotion: Boolean(source.reduceMotion),
    shieldEnabled: source.shieldEnabled !== false,
    twitchChannel: String(source.twitchChannel ?? '').slice(0, 60),
    onboardingDone: Boolean(source.onboardingDone),
  };
}
