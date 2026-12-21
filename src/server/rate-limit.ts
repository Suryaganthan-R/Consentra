import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env } from "@/env";

export const LIMITS = {
  auth: { max: 20, windowSeconds: 60 },
  mutation: { max: 60, windowSeconds: 60 },
  answer: { max: 200, windowSeconds: 60 },
  createOrg: { max: 5, windowSeconds: 3600 },
  invite: { max: 20, windowSeconds: 3600 },
} as const;

export type LimitName = keyof typeof LIMITS;

const redis =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN })
    : null;

const limiters = new Map<LimitName, Ratelimit>();
const memory = new Map<string, { count: number; resetAt: number }>();

/** Single-process fallback for development and tests. Production requires Upstash (see env.ts). */
function memoryLimit(key: string, max: number, windowSeconds: number, now: number): boolean {
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    if (memory.size > 10_000) memory.clear();
    memory.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= max;
}

/** Returns true when the call is allowed. */
export async function checkRateLimit(name: LimitName, key: string): Promise<boolean> {
  const { max, windowSeconds } = LIMITS[name];
  if (!redis) return memoryLimit(`${name}:${key}`, max, windowSeconds, Date.now());
  let limiter = limiters.get(name);
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      prefix: `rl:${name}`,
      limiter: Ratelimit.slidingWindow(max, `${windowSeconds} s`),
    });
    limiters.set(name, limiter);
  }
  return (await limiter.limit(key)).success;
}
