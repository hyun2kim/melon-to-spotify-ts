/**
 * 인메모리 Rate Limiter
 *
 * Vercel Serverless 환경에서는 인스턴스별로 독립적이므로
 * 완벽한 글로벌 제한은 아니지만, MVP 단계에서 남용 방지용으로 충분하다.
 * 프로덕션에서는 Upstash Redis 등으로 교체 권장.
 *
 * 사용법:
 *   const limiter = createRateLimiter({ interval: 60_000, limit: 10 });
 *   const { success } = limiter.check(ip);
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimiterOptions {
  /** 윈도우 크기 (ms) */
  interval: number;
  /** 윈도우 내 최대 요청 수 */
  limit: number;
}

interface RateLimitResult {
  success: boolean;
  remaining: number;
  resetAt: number;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const { interval, limit } = options;
  const store = new Map<string, RateLimitEntry>();

  // 주기적으로 만료된 엔트리 정리 (메모리 누수 방지)
  setInterval(() => {
    const now = Date.now();
    store.forEach((entry, key) => {
      if (entry.resetAt <= now) {
        store.delete(key);
      }
    });
  }, interval);

  return {
    check(key: string): RateLimitResult {
      const now = Date.now();
      const entry = store.get(key);

      // 윈도우가 만료되었거나 첫 요청
      if (!entry || entry.resetAt <= now) {
        store.set(key, { count: 1, resetAt: now + interval });
        return { success: true, remaining: limit - 1, resetAt: now + interval };
      }

      // 윈도우 내 요청
      entry.count++;
      const remaining = Math.max(0, limit - entry.count);

      if (entry.count > limit) {
        return { success: false, remaining: 0, resetAt: entry.resetAt };
      }

      return { success: true, remaining, resetAt: entry.resetAt };
    },
  };
}

/**
 * NextRequest에서 클라이언트 IP를 추출한다.
 * Vercel에서는 x-forwarded-for 헤더를 사용.
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return "unknown";
}
