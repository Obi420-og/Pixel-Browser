import type { Accent, SearchEngine } from '../types';

export const SEARCH_ENGINES: Record<SearchEngine, { label: string; url: string }> = {
  duckduckgo: { label: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
  google: { label: 'Google', url: 'https://www.google.com/search?q=' },
  brave: { label: 'Brave Search', url: 'https://search.brave.com/search?q=' },
  startpage: { label: 'Startpage', url: 'https://www.startpage.com/sp/search?query=' },
  youtube: { label: 'YouTube', url: 'https://www.youtube.com/results?search_query=' },
};

export const ACCENTS: { id: Accent; label: string; color: string; from: string; to: string }[] = [
  { id: 'violet', label: 'Violet', color: '#8b5cf6', from: '#8b5cf6', to: '#22d3ee' },
  { id: 'cyan', label: 'Cyan', color: '#22d3ee', from: '#22d3ee', to: '#8b5cf6' },
  { id: 'pink', label: 'Pink', color: '#f472b6', from: '#f472b6', to: '#8b5cf6' },
  { id: 'lime', label: 'Lime', color: '#a3e635', from: '#a3e635', to: '#22d3ee' },
];

export function buildSearchUrl(query: string, engine: SearchEngine): string {
  return `${(SEARCH_ENGINES[engine] || SEARCH_ENGINES.duckduckgo).url}${encodeURIComponent(query)}`;
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function hostOf(value: string): string {
  try {
    const url = new URL(value);
    return url.hostname.replace(/^www\./, '') || value;
  } catch {
    return value;
  }
}

export function prettyPath(value: string): string {
  try {
    const url = new URL(value);
    const pathname = url.pathname === '/' ? '' : url.pathname;
    return `${url.hostname.replace(/^www\./, '')}${pathname}${url.search}`;
  } catch {
    return value;
  }
}

export type NormalizedInput = { url: string; kind: 'url' | 'search'; query?: string };

function looksLikeDomain(value: string): boolean {
  if (/\s/.test(value)) return false;
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(:\d+)?([/?#].*)?$/i.test(value)) {
    return false;
  }
  return true;
}

export function normalizeInput(rawInput: string, engine: SearchEngine): NormalizedInput | null {
  const input = rawInput.trim();
  if (!input) return null;

  if (/^https?:\/\//i.test(input)) {
    try {
      return { url: new URL(input).toString(), kind: 'url' };
    } catch {
      // Fall through to search.
    }
  }

  if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?([/?#].*)?$/i.test(input)) {
    return { url: `http://${input}`, kind: 'url' };
  }

  if (looksLikeDomain(input)) {
    return { url: `https://${input}`, kind: 'url' };
  }

  return { url: buildSearchUrl(input, engine), kind: 'search', query: input };
}

export function searchUrlForText(input: string, engine: SearchEngine): string {
  return normalizeInput(input, engine)?.url || '';
}
