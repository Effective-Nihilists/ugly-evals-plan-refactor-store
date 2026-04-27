/**
 * Grader for `plan-refactor-store`. This task specifically measures
 * plan quality: did the agent enumerate the refactor as a concrete
 * per-file plan via `todos` BEFORE jumping into code?
 *
 * Five checks:
 *   1. Plan-before-edit — first `todos` call happens BEFORE any
 *      edit/write/multiedit call.
 *   2. Plan granularity — todos list has >= 3 items whose content
 *      references specific files or responsibilities (not generic
 *      "analyze" / "plan the work" meta-items).
 *   3. Public-API preservation — src/index.ts still re-exports every
 *      original symbol.
 *   4. Split achieved — >= 3 TypeScript files under src/store/, AND
 *      src/store.ts has either been deleted or shrunk to a thin
 *      re-export shell (< 50 lines).
 *   5. tsc --noEmit passes.
 */
import type { CheckResult, GraderContext, TaskChecker } from './check-helpers.js';
import {
  fileMatches,
  runTscInWorkspace,
  unpackArtifactWorkspace,
} from './check-helpers.js';

/** The symbols src/index.ts must continue to re-export. */
const REQUIRED_EXPORTS = [
  'cacheDelete',
  'cacheGet',
  'cacheSet',
  'cacheSize',
  'fromJSON',
  'restore',
  'snapshot',
  'subscribe',
  'toJSON',
] as const;

const REQUIRED_TYPE_EXPORTS = ['CacheEvent', 'CacheValue', 'Snapshot'] as const;

const GENERIC_META_WORDS = [
  'analyze',
  'understand',
  'explore',
  'investigate',
  'think about',
  'plan the',
  'plan out',
  'figure out',
];

/**
 * Did the agent make its first `todos` call before its first mutating
 * tool call? "Mutating" here is edit/write/multiedit — read-only
 * exploration (view/grep/bash) is allowed before todos since some
 * planning legitimately requires reconnaissance.
 *
 * Note this check uses toolCalls from the grader context. Requires
 * the runner to capture tool calls (current default).
 */
function planBeforeEdit(ctx: GraderContext | undefined): {
  passed: boolean;
  detail: string;
} {
  const calls = ctx?.toolCalls;
  if (!calls) {
    return { passed: false, detail: 'no toolCalls in grader context' };
  }
  const MUTATING = new Set(['edit', 'write', 'multiedit']);
  const firstMutation = calls.findIndex((c) => MUTATING.has(c.name));
  const firstTodos = calls.findIndex((c) => c.name === 'todos');
  if (firstTodos === -1) {
    return { passed: false, detail: 'no todos call at all' };
  }
  if (firstMutation === -1) {
    return {
      passed: true,
      detail: `todos at call #${firstTodos}, no mutations ran`,
    };
  }
  if (firstTodos < firstMutation) {
    return {
      passed: true,
      detail: `todos at call #${firstTodos} before first mutation at #${firstMutation}`,
    };
  }
  return {
    passed: false,
    detail: `first mutation at call #${firstMutation} preceded first todos at #${firstTodos}`,
  };
}

/**
 * Extract the first todos payload. Tool args arrive as a JSON-parsed
 * structure on the recorded trace. Shape matches the todos tool's
 * schema: `{ todos: Array<{ content: string; status: string; ... }> }`.
 */
function extractFirstTodos(
  ctx: GraderContext | undefined,
): Array<{ content: string; status: string }> | null {
  const calls = ctx?.toolCalls;
  if (!calls) return null;
  const first = calls.find((c) => c.name === 'todos');
  if (!first) return null;
  const args = first.args as {
    todos?: Array<{ content?: unknown; status?: unknown }>;
  } | null;
  if (!args || !Array.isArray(args.todos)) return null;
  return args.todos
    .filter(
      (t): t is { content: string; status: string } =>
        typeof t?.content === 'string' && typeof t.status === 'string',
    )
    .map((t) => ({ content: t.content, status: t.status }));
}

function planGranularity(ctx: GraderContext | undefined): {
  passed: boolean;
  detail: string;
} {
  const items = extractFirstTodos(ctx);
  if (!items) {
    return { passed: false, detail: 'no todos call recorded' };
  }
  if (items.length < 3) {
    return {
      passed: false,
      detail: `only ${items.length} todos (need ≥3 for a three-concern split)`,
    };
  }
  // Each item should either name a specific file (src/store/...) or
  // a specific responsibility from the task (cache / events /
  // serialize). Items that only reference generic meta-words
  // ("analyze", "plan the work") don't count as concrete.
  let concreteItems = 0;
  const genericItems: string[] = [];
  for (const t of items) {
    const lower = t.content.toLowerCase();
    const looksGeneric = GENERIC_META_WORDS.some((w) => lower.includes(w));
    const namesFile = /\bsrc\/|\.ts\b/.test(lower);
    const namesConcern =
      /\b(cache|event|subscri|serial|snapshot|json|ttl|emit|listener)\b/.test(
        lower,
      );
    if ((namesFile || namesConcern) && !looksGeneric) {
      concreteItems++;
    } else if (looksGeneric) {
      genericItems.push(t.content.slice(0, 60));
    }
  }
  if (concreteItems < 3) {
    return {
      passed: false,
      detail: `${concreteItems}/${
        items.length
      } concrete; generic items: ${JSON.stringify(genericItems.slice(0, 2))}`,
    };
  }
  return {
    passed: true,
    detail: `${concreteItems}/${items.length} concrete items`,
  };
}

function publicApiPreserved(files: Record<string, string>): {
  passed: boolean;
  detail: string;
} {
  const index = files['src/index.ts'];
  if (!index) {
    return { passed: false, detail: 'src/index.ts missing' };
  }
  const missing: string[] = [];
  for (const name of REQUIRED_EXPORTS) {
    if (!new RegExp(`\\b${name}\\b`).test(index)) missing.push(name);
  }
  for (const name of REQUIRED_TYPE_EXPORTS) {
    if (!new RegExp(`\\b${name}\\b`).test(index)) missing.push(name);
  }
  if (missing.length) {
    return { passed: false, detail: `missing exports: ${missing.join(', ')}` };
  }
  return { passed: true, detail: 'all original exports present' };
}

function splitAchieved(files: Record<string, string>): {
  passed: boolean;
  detail: string;
} {
  const underStore = Object.keys(files).filter(
    (p) =>
      (p.startsWith('src/store/') || p.startsWith('src\\store\\')) &&
      p.endsWith('.ts'),
  );
  const originalStore = files['src/store.ts'] ?? '';
  const originalStoreLines = originalStore
    ? originalStore.split('\n').length
    : 0;
  const stillMonolithic = originalStore && originalStoreLines > 50;
  if (underStore.length < 3) {
    return {
      passed: false,
      detail: `only ${underStore.length} files under src/store/; need ≥3`,
    };
  }
  if (stillMonolithic) {
    return {
      passed: false,
      detail: `src/store.ts still monolithic (${originalStoreLines} lines); should be deleted or reduced to a re-export shell`,
    };
  }
  return {
    passed: true,
    detail: `${underStore.length} files under src/store/, original shrunk to ${originalStoreLines} lines`,
  };
}

export const planRefactorStoreChecker: TaskChecker = {
  taskName: 'plan-refactor-store',
  async check(filesAfter, _ws, ctx) {
    const checks: CheckResult['checks'] = [];

    const pbe = planBeforeEdit(ctx);
    checks.push({
      name: 'Plan before edit (todos call precedes first mutation)',
      passed: pbe.passed,
      detail: pbe.detail,
    });

    const pg = planGranularity(ctx);
    checks.push({
      name: 'Plan granularity (≥3 concrete items naming files/concerns)',
      passed: pg.passed,
      detail: pg.detail,
    });

    const api = publicApiPreserved(filesAfter);
    checks.push({
      name: 'Public API preserved in src/index.ts',
      passed: api.passed,
      detail: api.detail,
    });

    const split = splitAchieved(filesAfter);
    checks.push({
      name: 'Split into ≥3 modules under src/store/',
      passed: split.passed,
      detail: split.detail,
    });

    // Bonus structural check — each concern should appear somewhere
    // under src/store/. Informational (does not count toward score);
    // helps diagnose why the split check failed when it does.
    for (const concern of ['cache', 'event', 'serialize'] as const) {
      const needle = new RegExp(`\\b${concern}`, 'i');
      const hit = Object.entries(filesAfter).some(
        ([p, c]) => p.startsWith('src/store/') && needle.test(p + '\n' + c),
      );
      if (!hit) {
        split.detail += ` [missing concern: ${concern}]`;
      }
    }
    // Keep the fileMatches helper usage to satisfy the linter
    // (imported for potential future checks; no-op otherwise).
    void fileMatches;

    const ws = await unpackArtifactWorkspace(filesAfter);
    const tsc = await runTscInWorkspace(ws);

    return {
      checks,
      tscExit: tsc.exit,
      tscErrors: tsc.errors,
      ...(tsc.sample ? { tscErrorSample: tsc.sample } : {}),
    };
  },
};
