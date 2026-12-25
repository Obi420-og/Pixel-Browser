export function normalizeTwitchChannel(value: string): string {
  return String(value || '')
    .trim()
    .replace(/^@/, '')
    .replace(/^https?:\/\/(?:www\.)?twitch\.tv\//i, '')
    .split(/[/?#]/)[0]
    .toLowerCase();
}

export function isValidTwitchChannel(value: string): boolean {
  return /^[a-z0-9_]{2,25}$/.test(normalizeTwitchChannel(value));
}

export function twitchChatUrl(value: string): string {
  return `https://www.twitch.tv/popout/${encodeURIComponent(normalizeTwitchChannel(value))}/chat?popout=`;
}
