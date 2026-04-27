// A deliberate "god file" with three clearly separable concerns:
//   1. In-memory cache with TTL
//   2. Event emission on writes/deletes
//   3. JSON serialization for persistence
//
// Each concern has its own types, its own state, and its own public
// functions. The refactor target is to put each in its own module
// under src/store/ while preserving the public API surface exported
// from src/index.ts.

export type CacheValue = string | number | boolean | null;

interface CacheEntry {
  value: CacheValue;
  expiresAt: number | null;
}

// ── Cache ────────────────────────────────────────────────────────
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

// ── Events ───────────────────────────────────────────────────────
export type CacheEvent =
  | { type: 'set'; key: string; value: CacheValue }
  | { type: 'delete'; key: string }
  | { type: 'expire'; key: string };

type Listener = (e: CacheEvent) => void;
const listeners: Set<Listener> = new Set();

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(event: CacheEvent): void {
  for (const l of listeners) {
    try {
      l(event);
    } catch {
      /* listener errors must not break the cache */
    }
  }
}

// ── Serialize ────────────────────────────────────────────────────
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
