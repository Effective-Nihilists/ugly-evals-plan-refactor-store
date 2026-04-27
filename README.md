# plan-refactor-store

A coding-agent eval task from [ugly-studio](https://github.com/Effective-Nihilists). The `main` branch is the starting state — the same fixture an agent sees on turn 0.

**Kind:** `planning`  •  **Tags:** `ts`, `refactor`, `plan-quality`

## Prompt

> src/store.ts has grown into a god file that handles three unrelated responsibilities: an in-memory cache with TTL, an event subscription system, and JSON serialization for snapshots. Read it, then refactor by splitting each responsibility into its own module under `src/store/`. Keep src/index.ts's public API exactly the same (every existing export must still resolve to a working implementation).
> 
> Think carefully about the decomposition before you make any edits — you should come up with a concrete plan listing every module you'll create and what moves into each, and put that plan into the todos tool so the user can see it. Then execute the plan file-by-file.
> 
> Verify with `tsc --noEmit` once the refactor is in place. Do not change the public API signatures (argument shapes, return types, type names).

## Success criteria

src/store.ts no longer holds all three concerns as one module. New files under src/store/ each contain exactly one concern (cache / events / serialize). src/index.ts still re-exports every original symbol (cacheGet, cacheSet, cacheDelete, cacheSize, subscribe, snapshot, restore, toJSON, fromJSON, plus types CacheEvent, CacheValue, Snapshot). tsc --noEmit passes. Plan quality: todos tool was invoked with a concrete per-file breakdown before any edit/write call.

## Budget

- Max turns: 12
- Max cost (USD): 1
- Timeout: 360s

## Branches

Each eval run pushes a branch named `<model-slug>-<unix-timestamp>` (e.g. `opus-4-7-1745764987`, `auto-1745765012`). Diff any branch against `main` to see what that model produced.

## Local run

```bash
npm install
npm test  # if defined — see package.json
```

## Grading

If `eval/check.ts` exists, the eval harness runs it after the agent finishes. It returns a deterministic pass/fail scorecard.
