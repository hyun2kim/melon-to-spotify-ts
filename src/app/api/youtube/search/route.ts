/**
 * YouTube Music 곡 검색 API
 *
 * POST /api/youtube/search
 * Body: { songs: Song[] } (최대 5곡)
 * Response: { results: MatchResult[] }
 *
 * Google API Key 사용 (OAuth 불필요)
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { searchYouTubeTrack } from "@/lib/youtube";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";
import type { MatchResult } from "@/types";

const MAX_SONGS_PER_REQUEST = 5;

const searchSchema = z.object({
  songs: z
    .array(
      z.object({
        title: z.string().min(1).max(500),
        artist: z.string().min(1).max(500),
        album: z.string().max(500).default(""),
      })
    )
    .min(1)
    .max(MAX_SONGS_PER_REQUEST),
});

const limiter = createRateLimiter({ limit: 30, interval: 60_000 });

export async function POST(req: NextRequest) {
  // Rate Limiting
  const ip = getClientIp(req);
  const { success: allowed, resetAt } = limiter.check(ip);

  if (!allowed) {
    return NextResponse.json(
      { error: "RATE_LIMITED", message: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil((resetAt - Date.now()) / 1000)) },
      }
    );
  }

  // API Key 확인
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "CONFIG_ERROR", message: "YouTube API 설정이 완료되지 않았습니다." },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const parsed = searchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "INVALID_REQUEST",
          message: `입력값이 올바르지 않습니다: ${parsed.error.issues[0]?.message}`,
        },
        { status: 400 }
      );
    }

    const { songs } = parsed.data;
    const results: MatchResult[] = [];

    for (const song of songs) {
      const result = await searchYouTubeTrack(song, apiKey);
      results.push(result);
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("[/api/youtube/search] Error:", error);

    // 쿼터 초과 에러 분리
    const message = error instanceof Error && error.message.includes("쿼터")
      ? error.message
      : "곡 검색 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";

    return NextResponse.json(
      { error: "SEARCH_FAILED", message },
      { status: 500 }
    );
  }
}
