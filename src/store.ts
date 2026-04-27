// Composition layer — re-exports all public APIs from sub-modules.
// The three responsibilities were split into:
//   src/store/cache.ts      — in-memory TTL cache
//   src/store/events.ts     — event subscription system
//   src/store/serialize.ts  — JSON snapshot serialization

export {
  cacheDelete,
  cacheGet,
  cacheSet,
  cacheSize,
} from './store/cache.js';
export { subscribe } from './store/events.js';
export {
  fromJSON,
  restore,
  snapshot,
  toJSON,
} from './store/serialize.js';

export type { CacheEvent } from './store/events.js';
export type { CacheValue } from './store/cache.js';
export type { Snapshot } from './store/serialize.js';
