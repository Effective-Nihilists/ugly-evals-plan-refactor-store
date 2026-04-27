import { cache } from './cache.js';
import type { CacheValue } from './events.js';

export interface Snapshot {
  entries: Array<{ key: string; value: CacheValue; expiresAt: number | null }>;
  takenAt: number;
}

export function snapshot(): Snapshot {
  const now = Date.now();
  const entries: Snapshot['entries'] = [];
  for (const [key, entry] of cache.entries()) {
    if (entry.expiresAt != null && now > entry.expiresAt) continue;
    entries.push({ key, value: entry.value, expiresAt: entry.expiresAt });
  }
  return { entries, takenAt: now };
}

export function restore(snap: Snapshot): void {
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
