export const SEMANTIC_SCHOLAR_MIN_INTERVAL_MS = 1000;

export interface SemanticScholarRateLimiterOptions {
  minIntervalMs?: number;
  nowFn?: () => number;
  sleepFn?: (ms: number) => Promise<void>;
}

/**
 * Concurrency-safe, in-process FIFO rate limiter for Semantic Scholar API requests.
 *
 * Enforces a minimum interval (default: 1,000 ms) between the dispatch start times
 * of consecutive HTTP requests within a single Node.js process.
 *
 * Note: This limiter is process-local. If ELIO is scaled horizontally across multiple
 * server replicas or worker processes, distributed coordination (such as a shared
 * Redis rate limiter or centralized outbound proxy) is required to enforce the
 * cumulative 1 request/second limit across all replicas.
 */
export class SemanticScholarRateLimiter {
  private readonly minIntervalMs: number;
  private readonly nowFn: () => number;
  private readonly sleepFn: (ms: number) => Promise<void>;
  private tail: Promise<void> = Promise.resolve();
  private lastDispatchAt: number | null = null;

  constructor(options: SemanticScholarRateLimiterOptions = {}) {
    this.minIntervalMs = Math.max(0, options.minIntervalMs ?? SEMANTIC_SCHOLAR_MIN_INTERVAL_MS);
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.sleepFn =
      options.sleepFn ??
      ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  }

  private async waitForTurn(): Promise<void> {
    while (this.lastDispatchAt !== null && this.minIntervalMs > 0) {
      const now = this.nowFn();
      const elapsed = Math.max(0, now - this.lastDispatchAt);
      const remaining = this.minIntervalMs - elapsed;
      if (remaining <= 0) {
        break;
      }

      await this.sleepFn(remaining);

      const afterSleep = this.nowFn();
      if (afterSleep <= now) {
        // Safety guard against an infinite loop if a test supplies a frozen clock
        break;
      }
    }

    this.lastDispatchAt = this.nowFn();
  }

  async schedule<T>(task: () => Promise<T>): Promise<T> {
    const turnPromise = this.tail.then(() => this.waitForTurn());
    // Never let a rejection inside waitForTurn poison subsequent queued callers
    this.tail = turnPromise.catch(() => undefined);

    await turnPromise;
    return await task();
  }

  reset(): void {
    this.tail = Promise.resolve();
    this.lastDispatchAt = null;
  }
}

export const sharedSemanticScholarRateLimiter = new SemanticScholarRateLimiter({
  minIntervalMs: SEMANTIC_SCHOLAR_MIN_INTERVAL_MS,
});
