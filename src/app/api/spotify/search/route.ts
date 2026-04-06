/**
 * POST /api/spotify/search
 *
 * 소량 배치 검색 엔드포인트 (최대 5곡)
 * 클라이언트가 곡 목록을 3~5곡씩 나눠서 요청하는 배치 처리 방식.
 * (10-batch-architecture.md 참고)
 *
 * - 인증 불필요: 비로그인 상태에서도 매칭 결과 조회 가능
 *   (단, Spotify API 호출에는 Client Credentials 토큰 사용)
 * - zod로 request body 검증
 * - 최대 5곡까지만 허용
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { searchSpotifyTrack } from "@/lib/spotify";
import { MatchResult } from "@/types";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";

// 한 번에 처리 가능한 최대 곡 수
const MAX_SONGS_PER_REQUEST = 5;

// Request body 검증 스키마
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

/**
 * Client Credentials 토큰 캐시
 * Spotify 토큰은 약 1시간 유효하므로, 만료 5분 전까지 재사용한다.
 * 매 요청마다 토큰을 발급받으면 API 낭비이므로 메모리 캐싱 적용.
 */
let tokenCache: { token: string; expiresAt: number } | null = null;

/**
 * Client Credentials Flow로 앱 레벨 액세스 토큰을 발급받는다.
 * 캐시된 토큰이 유효하면 재사용, 만료되었으면 새로 발급.
 * 사용자 로그인 없이 Spotify 검색 API를 호출할 수 있게 해준다.
 * (플레이리스트 생성에는 사용 불가 — 사용자 토큰 필요)
 */
async function getClientCredentialsToken(): Promise<string> {
  // 캐시된 토큰이 유효하면 재사용 (만료 5분 전 갱신)
  if (tokenCache && tokenCache.expiresAt > Date.now() + 5 * 60 * 1000) {
    return tokenCache.token;
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Spotify credentials not configured");
  }

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
    },
    body: "grant_type=client_credentials",
  });

  if (!response.ok) {
    throw new Error("Failed to get Spotify client credentials token");
  }

  const data = await response.json();

  // 토큰 캐싱 (expires_in은 초 단위, 밀리초로 변환)
  tokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };

  return data.access_token;
}

// IP당 분당 30회 제한 (배치 아키텍처 남용 방지)
const limiter = createRateLimiter({ interval: 60_000, limit: 30 });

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

  try {
    // Request body 파싱 및 검증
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

    // Client Credentials 토큰 발급 (검색에는 사용자 토큰 불필요)
    const accessToken = await getClientCredentialsToken();

    // 각 곡을 순차 검색 (서버 내에서 순차 처리, 3~5곡이므로 10초 내 충분)
    const results: MatchResult[] = [];

    for (const song of songs) {
      const result = await searchSpotifyTrack(song, accessToken);
      results.push(result);
    }

    return NextResponse.json({ results });
  } catch (error) {
    // 에러 상세는 로그에만 남기고, 클라이언트에는 일반 메시지만 반환
    console.error("[/api/spotify/search] Error:", error);
    return NextResponse.json(
      {
        error: "SEARCH_FAILED",
        message: "곡 검색 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      },
      { status: 500 }
    );
  }
}
