/**
 * Best-effort idempotency for `POST /api/inquiry`.
 *
 * The form sends one `submissionId` per form instance. If the same id arrives
 * again (double click, retry after a lost response, quick-submit + Finish
 * race) we replay the first result instead of creating a second lead / email.
 *
 * Scope: per server instance, in memory, 10-minute window. On serverless this
 * is a safety net on top of the client-side single-flight guard, not a
 * distributed lock. Failed attempts are NOT remembered so users can retry.
 */

export type StoredResult<T> = { status: number; body: T };

const TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 500;

const store = new Map<
  string,
  { expiresAt: number; result: Promise<StoredResult<unknown>> }
>();

function prune(now: number): void {
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) store.delete(key);
  }
  while (store.size > MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

/**
 * Runs `work` once per `key`. Concurrent and repeat calls with the same key
 * share the first result. Without a key, `work` simply runs.
 */
export async function runOncePerSubmission<T>(
  key: string | undefined,
  work: () => Promise<StoredResult<T>>,
  now: number = Date.now()
): Promise<{ result: StoredResult<T>; replayed: boolean }> {
  if (!key) return { result: await work(), replayed: false };

  prune(now);
  const existing = store.get(key);
  if (existing && existing.expiresAt > now) {
    return {
      result: (await existing.result) as StoredResult<T>,
      replayed: true,
    };
  }

  const pending = work();
  store.set(key, { expiresAt: now + TTL_MS, result: pending });

  try {
    const result = await pending;
    // Only successful submissions are sticky; let the user retry failures.
    if (result.status >= 400) store.delete(key);
    return { result, replayed: false };
  } catch (error) {
    store.delete(key);
    throw error;
  }
}

/** Test helper. */
export function resetSubmissionStore(): void {
  store.clear();
}
