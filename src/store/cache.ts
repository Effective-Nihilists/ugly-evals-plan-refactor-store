import type { CacheValue } from './types.js';
import { emit } from './events.js';

export type { CacheValue };

interface CacheEntry {
  value: CacheValue;
  expiresAt: number | null;
}

const cache: Map<string, CacheEntry> = new Map();

export function cacheSet(
  key: string,
  value: CacheValue,
  ttlMs?: number,
): void {
  const expiresAt = ttlMs != null ? Date.now() + ttlMs : null;
  cache.set(key, { value, expiresAt });
  emit({ type: 'set', key, value });
}

export function cacheGet(key: string): CacheValue | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt != null && Date.now() > entry.expiresAt) {
    cache.delete(key);
    emit({ type: 'expire', key });
    return undefined;
  }
  return entry.value;
}

export function cacheDelete(key: string): boolean {
  const had = cache.has(key);
  cache.delete(key);
  if (had) emit({ type: 'delete', key });
  return had;
}

export function cacheSize(): number {
  return cache.size;
}

export { cache };
