/**
 * POST /api/playlist
 *
 * 매칭된 곡으로 Spotify 또는 YouTube Music 플레이리스트를 생성한다.
 *
 * - 인증 필수: 미인증 시 401 반환
 * - zod로 request body 검증 (target별 trackId 형식 분기)
 * - playlistName은 최대 100자, HTML 태그 제거
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { createSpotifyPlaylist } from "@/lib/spotify";
import { createYouTubePlaylist } from "@/lib/youtube";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";

// Spotify URI: spotify:track:xxxx
const SPOTIFY_URI_REGEX = /^spotify:track:[a-zA-Z0-9]+$/;
// YouTube Video ID: 11자리 영숫자 + _-
const YOUTUBE_VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

// Request body 검증 스키마 — target에 따라 trackId 형식 분기
const createPlaylistSchema = z
  .object({
    target: z.enum(["spotify", "youtube"]),
    playlistName: z
      .string()
      .min(1, "플레이리스트 이름을 입력해주세요")
      .max(100, "플레이리스트 이름은 최대 100자까지 가능합니다")
      .transform((val) => val.replace(/<[^>]*>/g, "").trim()),
    trackIds: z
      .array(z.string())
      .min(1, "최소 1곡 이상 필요합니다")
      .max(300, "최대 300곡까지 추가 가능합니다"),
  })
  .superRefine((data, ctx) => {
    const regex = data.target === "spotify" ? SPOTIFY_URI_REGEX : YOUTUBE_VIDEO_ID_REGEX;
    const label = data.target === "spotify" ? "Spotify 트랙 URI" : "YouTube 비디오 ID";
    for (let i = 0; i < data.trackIds.length; i++) {
      if (!regex.test(data.trackIds[i])) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `올바른 ${label}가 아닙니다: ${data.trackIds[i]}`,
          path: ["trackIds", i],
        });
      }
    }
  });

// IP당 분당 5회 제한
const limiter = createRateLimiter({ interval: 60_000, limit: 5 });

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
    // 인증 확인
    const session = await getServerSession(authOptions);

    if (!session?.accessToken) {
      return NextResponse.json(
        { error: "AUTH_REQUIRED", message: "플레이리스트 생성을 위해 로그인이 필요합니다." },
        { status: 401 }
      );
    }

    // Request body 파싱 및 검증
    const body = await req.json();
    const parsed = createPlaylistSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "INVALID_REQUEST",
          message: parsed.error.issues[0]?.message || "입력값이 올바르지 않습니다.",
        },
        { status: 400 }
      );
    }

    const { target, playlistName, trackIds } = parsed.data;

    if (target === "spotify") {
      // provider 확인
      if (session.provider !== "spotify") {
        return NextResponse.json(
          { error: "AUTH_MISMATCH", message: "Spotify 로그인이 필요합니다. 다시 로그인해주세요." },
          { status: 401 }
        );
      }

      const result = await createSpotifyPlaylist(playlistName, trackIds, session.accessToken);
      return NextResponse.json({
        success: true,
        data: { playlistId: result.playlistId, playlistUrl: result.playlistUrl, trackCount: trackIds.length },
      });
    }

    // YouTube
    if (session.provider !== "google") {
      return NextResponse.json(
        { error: "AUTH_MISMATCH", message: "Google 로그인이 필요합니다. 다시 로그인해주세요." },
        { status: 401 }
      );
    }

    const result = await createYouTubePlaylist(playlistName, trackIds, session.accessToken);
    return NextResponse.json({
      success: true,
      data: { playlistId: result.playlistId, playlistUrl: result.playlistUrl, trackCount: trackIds.length },
    });
  } catch (error) {
    console.error("[/api/playlist] Error:", error);

    if (error instanceof Error && error.message.includes("401")) {
      return NextResponse.json(
        { error: "AUTH_EXPIRED", message: "인증이 만료되었습니다. 다시 로그인해주세요." },
        { status: 401 }
      );
    }

    return NextResponse.json(
      { error: "PLAYLIST_CREATE_FAILED", message: "플레이리스트 생성에 실패했습니다. 잠시 후 다시 시도해주세요." },
      { status: 500 }
    );
  }
}
