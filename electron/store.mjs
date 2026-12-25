import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { defaultState, normalizeSettings, normalizeStudio } from './defaults.mjs';

function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;

  const tabs = Array.isArray(raw.tabs)
    ? raw.tabs
        .filter((tab) => tab && typeof tab === 'object' && typeof tab.id === 'string')
        .slice(0, 120)
        .map((tab) => ({
          id: tab.id,
          kind: tab.kind === 'web' ? 'web' : 'newtab',
          url: typeof tab.url === 'string' ? tab.url : '',
          initialUrl: typeof tab.initialUrl === 'string' ? tab.initialUrl : '',
          title: typeof tab.title === 'string' ? tab.title : 'New Tab',
          favicon: typeof tab.favicon === 'string' ? tab.favicon : '',
          pinned: Boolean(tab.pinned),
          muted: Boolean(tab.muted),
        }))
    : [];

  const ids = new Set(tabs.map((tab) => tab.id));
  const activeTabId = ids.has(raw.activeTabId) ? raw.activeTabId : tabs[0]?.id ?? null;
  const splitTabId =
    ids.has(raw.splitTabId) && raw.splitTabId !== activeTabId ? raw.splitTabId : null;

  const bookmarks = Array.isArray(raw.bookmarks)
    ? raw.bookmarks
        .filter((item) => item && typeof item.url === 'string')
        .slice(0, 500)
        .map((item) => ({
          id: String(item.id ?? randomUUID()),
          title: String(item.title ?? item.url).slice(0, 300),
          url: item.url,
          favicon: typeof item.favicon === 'string' ? item.favicon : '',
          addedAt: Number(item.addedAt) || Date.now(),
        }))
    : [];

  const history = Array.isArray(raw.history)
    ? raw.history
        .filter((item) => item && typeof item.url === 'string')
        .slice(0, 800)
        .map((item) => ({
          id: String(item.id ?? randomUUID()),
          title: String(item.title ?? item.url).slice(0, 300),
          url: item.url,
          favicon: typeof item.favicon === 'string' ? item.favicon : '',
          visitedAt: Number(item.visitedAt) || Date.now(),
        }))
    : [];

  const closedTabs = Array.isArray(raw.closedTabs)
    ? raw.closedTabs
        .filter((tab) => tab && typeof tab.url === 'string' && tab.url.startsWith('http'))
        .slice(0, 25)
        .map((tab) => ({
          url: tab.url,
          title: String(tab.title ?? tab.url).slice(0, 300),
          favicon: typeof tab.favicon === 'string' ? tab.favicon : '',
          closedAt: Number(tab.closedAt) || Date.now(),
        }))
    : [];

  const downloads = Array.isArray(raw.downloads)
    ? raw.downloads
        .filter((item) => item && typeof item.filename === 'string' && typeof item.path === 'string')
        .slice(0, 100)
        .map((item) => ({
          id: String(item.id ?? randomUUID()),
          filename: item.filename,
          url: String(item.url ?? ''),
          path: item.path,
          state: ['progressing', 'completed', 'cancelled', 'interrupted'].includes(item.state)
            ? item.state
            : 'completed',
          receivedBytes: Number(item.receivedBytes) || 0,
          totalBytes: Number(item.totalBytes) || 0,
          startedAt: Number(item.startedAt) || Date.now(),
        }))
    : [];

  return {
    ...base,
    tabs,
    activeTabId,
    splitTabId,
    closedTabs,
    bookmarks,
    history,
    downloads,
    settings: normalizeSettings(raw.settings),
    studio: normalizeStudio(raw.studio),
  };
}

export class PixelStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = normalizeState(null);
    this.load();
  }

  load() {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      this.data = normalizeState(JSON.parse(raw));
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        console.error('[pixel] Could not read saved state, starting fresh:', error.message);
      }
      this.data = normalizeState(null);
    }
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (error) {
      console.error('[pixel] Could not save state:', error.message);
    }
  }

  replace(raw) {
    this.data = normalizeState(raw);
    this.save();
    return this.data;
  }

  updateSettings(settings) {
    this.data.settings = normalizeSettings(settings);
    this.save();
    return this.data.settings;
  }

  updateStudio(studio) {
    this.data.studio = normalizeStudio(studio);
    this.save();
    return this.data.studio;
  }
}
