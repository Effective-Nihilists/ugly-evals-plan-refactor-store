export type CacheValue = string | number | boolean | null;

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

export function emit(event: CacheEvent): void {
  for (const l of listeners) {
    try {
      l(event);
    } catch {
      /* listener errors must not break the cache */
    }
  }
}
