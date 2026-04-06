/**
 * POST /api/match
 *
 * 이 엔드포인트는 배치 아키텍처(10-batch-architecture.md)로 대체되었다.
 * 클라이언트는 /api/spotify/search를 3~5곡씩 배치로 호출해야 한다.
 */

import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error: "DEPRECATED",
      message: "이 엔드포인트는 /api/spotify/search 배치 방식으로 대체되었습니다.",
    },
    { status: 410 }
  );
}
