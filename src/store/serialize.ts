import type { CacheEntry } from './cache.js';

export interface Snapshot {
  entries: Array<{ key: string; value: CacheEntry['value']; expiresAt: number | null }>;
  takenAt: number;
}

export function snapshot(cache: Map<string, CacheEntry>): Snapshot {
  const now = Date.now();
  const entries: Snapshot['entries'] = [];
  for (const [key, entry] of cache.entries()) {
    if (entry.expiresAt != null && now > entry.expiresAt) continue;
    entries.push({ key, value: entry.value, expiresAt: entry.expiresAt });
  }
  return { entries, takenAt: now };
}

export function restore(cache: Map<string, CacheEntry>, snap: Snapshot): void {
  cache.clear();
  for (const e of snap.entries) {
    cache.set(e.key, { value: e.value, expiresAt: e.expiresAt });
  }
}

export function toJSON(snap: Snapshot): string {
  return JSON.stringify(snap);
}

export function fromJSON(text: string): Snapshot {
  const parsed = JSON.parse(text) as Snapshot;
  if (!Array.isArray(parsed.entries) || typeof parsed.takenAt !== 'number') {
    throw new Error('invalid snapshot');
  }
  return parsed;
}
