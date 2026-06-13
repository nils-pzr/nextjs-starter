import "server-only";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { env } from "@/env";
import { logger } from "@/lib/logger";

/**
 * Environment-aware rate limiting.
 *
 * - When Upstash Redis credentials are present, each named limiter is a
 *   distributed sliding-window limiter — safe across serverless instances.
 * - Otherwise we fall back to a per-process, in-memory sliding-window limiter.
 *   This is fine for local dev but does NOT coordinate across instances, so in
 *   production without Upstash we log a loud warning at module load.
 *
 * Every limiter exposes the same async `limit(key)` method returning at least
 * `{ success: boolean }`, so call sites are identical regardless of backend.
 */

export type LimitResult = {
  success: boolean;
  /** Maximum requests permitted per window. */
  limit: number;
  /** Requests remaining in the current window. */
  remaining: number;
  /** Unix epoch (ms) at which the window resets. */
  reset: number;
};

export interface Limiter {
  limit(key: string): Promise<LimitResult>;
}

/** Window configuration for a named limiter: `tokens` requests per `window`. */
type LimiterConfig = {
  tokens: number;
  /** Window length in milliseconds. */
  windowMs: number;
};

const CONFIGS = {
  /** Checkout / portal / billing mutations — expensive, tight budget. */
  billing: { tokens: 10, windowMs: 60_000 },
  /** Auth surface (login, signup, reset, magic-link) — brute-force guard. */
  auth: { tokens: 5, windowMs: 60_000 },
  /** General-purpose API budget. */
  api: { tokens: 60, windowMs: 60_000 },
} satisfies Record<string, LimiterConfig>;

export type LimiterName = keyof typeof CONFIGS;

const hasUpstash = Boolean(
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN,
);

if (!hasUpstash && env.NODE_ENV === "production") {
  logger.warn(
    "ratelimit: UPSTASH_REDIS_REST_URL/TOKEN not set in production — " +
      "falling back to an in-memory limiter that does NOT coordinate across " +
      "instances. Configure Upstash for effective distributed rate limiting.",
  );
}

/**
 * Minimal in-memory sliding-window limiter. Keeps a bounded list of hit
 * timestamps per key and prunes entries older than the window on each call.
 */
class InMemoryLimiter implements Limiter {
  private readonly hits = new Map<string, number[]>();

  constructor(private readonly config: LimiterConfig) {}

  limit(key: string): Promise<LimitResult> {
    const now = Date.now();
    const windowStart = now - this.config.windowMs;

    const timestamps = (this.hits.get(key) ?? []).filter(
      (ts) => ts > windowStart,
    );
    const success = timestamps.length < this.config.tokens;

    if (success) {
      timestamps.push(now);
    }
    this.hits.set(key, timestamps);

    // Opportunistically evict empty buckets so the Map doesn't grow unbounded.
    if (this.hits.size > 10_000) {
      for (const [k, v] of this.hits) {
        if (v.length === 0 || v[v.length - 1]! <= windowStart) {
          this.hits.delete(k);
        }
      }
    }

    const oldest = timestamps[0] ?? now;
    return Promise.resolve({
      success,
      limit: this.config.tokens,
      remaining: Math.max(0, this.config.tokens - timestamps.length),
      reset: oldest + this.config.windowMs,
    });
  }
}

const redis = hasUpstash
  ? new Redis({
      url: env.UPSTASH_REDIS_REST_URL!,
      token: env.UPSTASH_REDIS_REST_TOKEN!,
    })
  : null;

function createLimiter(name: LimiterName): Limiter {
  const config = CONFIGS[name];

  if (redis) {
    const ratelimit = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(config.tokens, `${config.windowMs} ms`),
      prefix: `ratelimit:${name}`,
      analytics: false,
    });

    return {
      async limit(key: string): Promise<LimitResult> {
        const { success, limit, remaining, reset } = await ratelimit.limit(key);
        return { success, limit, remaining, reset };
      },
    };
  }

  return new InMemoryLimiter(config);
}

/**
 * Named limiters. Use the one matching the surface you're protecting:
 *
 *   const { success } = await limiters.auth.limit(ipAddress);
 *   if (!success) return tooManyRequests();
 */
export const limiters = {
  billing: createLimiter("billing"),
  auth: createLimiter("auth"),
  api: createLimiter("api"),
} satisfies Record<LimiterName, Limiter>;
