import { NextRequest, NextResponse } from "next/server";
import { parseMelonPlaylist, MelonError } from "@/lib/melon";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";

// IP당 분당 10회 제한 (크롤링 남용 방지)
const limiter = createRateLimiter({ interval: 60_000, limit: 10 });

export async function POST(req: NextRequest) {
  // Rate Limiting
  const ip = getClientIp(req);
  const { success: allowed, resetAt } = limiter.check(ip);

  if (!allowed) {
    return NextResponse.json(
      { success: false, error: { code: "RATE_LIMITED", message: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요." } },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil((resetAt - Date.now()) / 1000)),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  try {
    const body = await req.json();
    const { url } = body;

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { success: false, error: { code: "EMPTY_URL", message: "URL을 입력해주세요." } },
        { status: 400 }
      );
    }

    const playlist = await parseMelonPlaylist(url);

    return NextResponse.json({
      success: true,
      data: {
        playlistName: playlist.name,
        totalCount: playlist.totalCount,
        songs: playlist.songs,
      },
    });
  } catch (err) {
    if (err instanceof MelonError) {
      const statusMap: Record<string, number> = {
        INVALID_URL: 400,
        BLOCKED_URL: 400,
        EMPTY_URL: 400,
        EMPTY_PLAYLIST: 400,
        PLAYLIST_NOT_FOUND: 404,
        MELON_UNREACHABLE: 502,
        PARSE_FAILED: 502,
        TIMEOUT: 504,
      };

      return NextResponse.json(
        { success: false, error: { code: err.code, message: err.message } },
        { status: statusMap[err.code] || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: { code: "UNKNOWN_ERROR", message: "알 수 없는 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
