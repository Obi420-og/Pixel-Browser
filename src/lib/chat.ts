import type { ChatProvider, ChatSource } from '../types';
import {
  isValidTwitchChannel,
  normalizeTwitchChannel,
  twitchChatUrl,
} from './twitch';

export const MAX_CHAT_SOURCES = 4;

export interface ChatProviderInfo {
  id: ChatProvider;
  label: string;
  placeholder: string;
  inputLabel: string;
  error: string;
  hint: string;
}

export const CHAT_PROVIDERS: ChatProviderInfo[] = [
  {
    id: 'twitch',
    label: 'Twitch',
    placeholder: 'Twitch channel',
    inputLabel: 'Twitch channel',
    error: 'Use a Twitch channel name with 2–25 letters, numbers or underscores.',
    hint: 'Reading works without an account. Sign in once to send messages.',
  },
  {
    id: 'kick',
    label: 'Kick',
    placeholder: 'Kick channel',
    inputLabel: 'Kick channel',
    error: 'Use a Kick channel name with 2–40 letters, numbers, underscores, dots or hyphens.',
    hint: 'Reading works without an account. Sign in once to send messages.',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    placeholder: 'YouTube live URL or ID',
    inputLabel: 'YouTube live video URL or video ID',
    error: 'Paste a YouTube live URL or an 11-character video ID.',
    hint: 'Use the live video’s watch URL or ID. Chat replay works for finished streams too.',
  },
];

export function chatProviderInfo(provider: ChatProvider): ChatProviderInfo {
  return CHAT_PROVIDERS.find((entry) => entry.id === provider) || CHAT_PROVIDERS[0];
}

export function normalizeKickChannel(value: string): string {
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
  return raw.replace(/^@/, '').split(/[/?#]/)[0].toLowerCase();
}

export function isValidKickChannel(value: string): boolean {
  return /^[a-z0-9_.-]{2,40}$/.test(normalizeKickChannel(value));
}

const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export function extractYouTubeVideoId(value: string): string {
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

export function parseChatTarget(provider: ChatProvider, input: string): string | null {
  if (provider === 'twitch') {
    const target = normalizeTwitchChannel(input);
    return isValidTwitchChannel(target) ? target : null;
  }
  if (provider === 'kick') {
    const target = normalizeKickChannel(input);
    return isValidKickChannel(target) ? target : null;
  }
  const target = extractYouTubeVideoId(input);
  return target || null;
}

export function chatSourceUrl(source: ChatSource): string {
  if (source.provider === 'twitch') return twitchChatUrl(source.target);
  if (source.provider === 'kick') {
    return `https://kick.com/popout/${encodeURIComponent(source.target)}/chat`;
  }
  return `https://www.youtube.com/live_chat?v=${encodeURIComponent(source.target)}`;
}

export function chatSourceLabel(source: ChatSource): string {
  return `${chatProviderInfo(source.provider).label} · ${source.target}`;
}
