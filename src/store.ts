import { cacheDelete, cacheGet, cacheSet, getCache } from './store/cache.js';
import { emit } from './store/events.js';
import { fromJSON, restore, snapshot, toJSON } from './store/serialize.js';

export type { CacheValue, CacheEntry } from './store/cache.js';
export type { CacheEvent } from './store/events.js';
export type { Snapshot } from './store/serialize.js';

export function cacheSetWithEvent(
  key: string,
  value: import('./store/cache.js').CacheValue,
  ttlMs?: number,
): void {
  cacheSet(key, value, ttlMs);
  emit({ type: 'set', key, value });
}

export { cacheSetWithEvent as cacheSet };

export function cacheGetWithEvent(key: string): import('./store/cache.js').CacheValue | undefined {
  const entry = getCache().get(key);
  if (!entry) return undefined;
  if (entry.expiresAt != null && Date.now() > entry.expiresAt) {
    getCache().delete(key);
    emit({ type: 'expire', key });
    return undefined;
  }
  return entry.value;
}

export { cacheGetWithEvent as cacheGet };

export function cacheDeleteWithEvent(key: string): boolean {
  const had = getCache().has(key);
  cacheDelete(key);
  if (had) emit({ type: 'delete', key });
  return had;
}

export { cacheDeleteWithEvent as cacheDelete };

export { cacheSize } from './store/cache.js';
export { subscribe } from './store/events.js';

export function snapshotWithCache(): import('./store/serialize.js').Snapshot {
  return snapshot(getCache());
}

export { snapshotWithCache as snapshot };

export function restoreWithCache(snap: import('./store/serialize.js').Snapshot): void {
  restore(getCache(), snap);
}

export { restoreWithCache as restore };

export { toJSON, fromJSON } from './store/serialize.js';
