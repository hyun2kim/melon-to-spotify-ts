import * as cheerio from "cheerio";
import { MelonSong } from "@/types";

export interface MelonPlaylist {
  name: string;
  totalCount: number;
  songs: MelonSong[];
}

const MAX_SONGS = 300;
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 3000;
const FETCH_TIMEOUT_MS = 8000;

// 멜론 서버 요청 시 필요한 공통 헤더
const MELON_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Referer: "https://www.melon.com/",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
};

/**
 * 멜론 플레이리스트 URL에서 plylstSeq를 추출한다.
 * @throws 유효하지 않은 URL이면 에러
 */
export function extractPlaylistId(url: string): string {
  // melon.com 도메인 화이트리스트 (SSRF 방어)
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new MelonError("INVALID_URL", "올바른 URL 형식이 아닙니다.");
  }

  // 정확한 도메인 일치만 허용 (fake-melon.com 등 우회 방지)
  if (parsed.hostname !== "melon.com" && parsed.hostname !== "www.melon.com") {
    throw new MelonError("BLOCKED_URL", "올바른 멜론 URL을 입력해주세요.");
  }

  const plylstSeq = parsed.searchParams.get("plylstSeq");
  if (!plylstSeq || !/^\d+$/.test(plylstSeq)) {
    throw new MelonError(
      "INVALID_URL",
      "멜론 플레이리스트 URL에서 plylstSeq를 찾을 수 없습니다."
    );
  }

  return plylstSeq;
}

/**
 * 멜론 플레이리스트 메인 페이지에서 플레이리스트 이름을 가져온다.
 */
async function fetchPlaylistName(plylstSeq: string): Promise<string> {
  const url = `https://www.melon.com/mymusic/playlist/mymusicplaylistview_inform.htm?plylstSeq=${plylstSeq}`;
  const html = await fetchWithRetry(url);
  const $ = cheerio.load(html);

  // 페이지 내 JS 변수에서 플레이리스트 이름 추출
  const scriptContent = $("script")
    .toArray()
    .map((el) => $(el).html())
    .join("\n");

  const nameMatch = scriptContent.match(
    /\$\.playlistName\s*=\s*"([^"]+)"/
  );

  return nameMatch ? nameMatch[1] : "멜론 플레이리스트";
}

/**
 * 멜론 플레이리스트 곡 목록을 한 페이지 가져온다.
 * 페이지당 최대 50곡.
 */
async function fetchSongPage(
  plylstSeq: string,
  page: number
): Promise<{ songs: MelonSong[]; hasMore: boolean }> {
  // 1페이지는 listSong, 2페이지 이상은 listPagingSong
  const endpoint =
    page === 1
      ? "mymusicplaylistview_listSong.htm"
      : "mymusicplaylistview_listPagingSong.htm";

  const url =
    page === 1
      ? `https://www.melon.com/mymusic/playlist/${endpoint}?plylstSeq=${plylstSeq}`
      : `https://www.melon.com/mymusic/playlist/${endpoint}?plylstSeq=${plylstSeq}&pageNo=${page}`;

  const html = await fetchWithRetry(url);

  // 에러 페이지 감지: HTML fragment가 아닌 full document가 반환되면 실패
  if (html.includes("<!DOCTYPE") || html.includes("<!doctype")) {
    throw new MelonError(
      "PLAYLIST_NOT_FOUND",
      "플레이리스트를 찾을 수 없습니다. 비공개이거나 삭제된 플레이리스트일 수 있습니다."
    );
  }

  const $ = cheerio.load(html);
  const rows = $("table tbody tr");

  if (rows.length === 0) {
    return { songs: [], hasMore: false };
  }

  const songs: MelonSong[] = [];

  rows.each((_i, row) => {
    const $row = $(row);
    const tds = $row.find("td");

    if (tds.length < 5) return; // 유효하지 않은 행 건너뛰기

    const title = $(tds[2]).find("a.fc_gray").text().trim();
    const artist = $(tds[3]).find("div.ellipsis a.fc_mgray").text().trim();
    const album = $(tds[4]).find("a.fc_mgray").text().trim();

    if (title) {
      songs.push({ title, artist, album });
    }
  });

  // 50곡이면 다음 페이지가 있을 수 있음
  const hasMore = rows.length >= 50;

  return { songs, hasMore };
}

/**
 * 멜론 플레이리스트를 크롤링한다.
 * 페이지네이션을 처리하여 전체 곡 목록을 가져온다 (최대 300곡).
 */
export async function parseMelonPlaylist(url: string): Promise<MelonPlaylist> {
  const plylstSeq = extractPlaylistId(url);

  // 플레이리스트 이름과 첫 페이지를 병렬로 가져온다
  const [name, firstPage] = await Promise.all([
    fetchPlaylistName(plylstSeq),
    fetchSongPage(plylstSeq, 1),
  ]);

  const allSongs: MelonSong[] = [...firstPage.songs];

  // 페이지네이션: 50곡씩, 최대 300곡
  let page = 2;
  let hasMore = firstPage.hasMore;

  while (hasMore && allSongs.length < MAX_SONGS) {
    const result = await fetchSongPage(plylstSeq, page);
    allSongs.push(...result.songs);
    hasMore = result.hasMore;
    page++;
  }

  // 300곡 제한 적용
  const songs = allSongs.slice(0, MAX_SONGS);

  if (songs.length === 0) {
    throw new MelonError("EMPTY_PLAYLIST", "플레이리스트에 곡이 없습니다.");
  }

  return {
    name,
    totalCount: songs.length,
    songs,
  };
}

/**
 * 재시도 로직이 포함된 fetch 함수
 */
async function fetchWithRetry(url: string): Promise<string> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

      const response = await fetch(url, {
        headers: MELON_HEADERS,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return await response.text();
    } catch {
      if (attempt < MAX_RETRIES) {
        await delay(RETRY_DELAY_MS);
      }
    }
  }

  throw new MelonError(
    "MELON_UNREACHABLE",
    "멜론 서버에 접속할 수 없습니다. 잠시 후 다시 시도해주세요."
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 멜론 크롤링 에러 클래스
 */
export class MelonError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "MelonError";
  }
}
