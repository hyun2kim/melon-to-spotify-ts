/**
 * Spotify API 래퍼
 *
 * - 다단계 검색 전략으로 매칭률 극대화
 * - confidence 점수 산출 (곡명 50% + 아티스트 30% + 앨범 10% + 재생시간 10%)
 * - 플레이리스트 생성 API
 * - Rate Limit 대응 (429 시 Retry-After 대기)
 */

import { Song, SpotifyTrack, MatchResult } from "@/types";
import {
  normalizeSong,
  generateSearchStrategies,
  stringSimilarity,
  removeSubtitles,
  NormalizedSong,
} from "./normalize";

// Spotify API 기본 URL
const SPOTIFY_API_BASE = "https://api.spotify.com/v1";

// 매칭 성공 기준 confidence 점수
const CONFIDENCE_THRESHOLD = 0.7;

// ──────────────────────────────────────────────
// Spotify API 호출 헬퍼
// ──────────────────────────────────────────────

interface SpotifySearchResponse {
  tracks: {
    items: SpotifyTrackRaw[];
  };
}

/** Spotify API에서 반환하는 원본 트랙 데이터 */
interface SpotifyTrackRaw {
  id: string;
  uri: string;
  name: string;
  artists: { name: string }[];
  album: {
    name: string;
    images: { url: string; width: number }[];
  };
  preview_url: string | null;
  duration_ms: number;
}

/**
 * Spotify API에 인증된 요청을 보낸다.
 * 429 Rate Limit 시 Retry-After만큼 대기 후 재시도.
 */
async function spotifyFetch(
  endpoint: string,
  accessToken: string,
  options: RequestInit = {},
  retryCount = 0
): Promise<Response> {
  const url = endpoint.startsWith("http") ? endpoint : `${SPOTIFY_API_BASE}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  // Rate Limit 대응: 429 시 대기 후 최대 2회 재시도
  if (response.status === 429 && retryCount < 2) {
    const retryAfter = parseInt(response.headers.get("Retry-After") || "2");
    await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000));
    return spotifyFetch(endpoint, accessToken, options, retryCount + 1);
  }

  return response;
}

// ──────────────────────────────────────────────
// 곡 검색
// ──────────────────────────────────────────────

/**
 * Spotify에서 곡을 검색한다.
 * 다단계 전략(4단계)으로 순차 검색하여 가장 높은 confidence의 결과를 반환.
 */
export async function searchSpotifyTrack(
  song: Song,
  accessToken: string
): Promise<MatchResult> {
  const normalized = normalizeSong(song);
  const strategies = generateSearchStrategies(normalized);

  let bestMatch: { track: SpotifyTrack; confidence: number } | null = null;

  // 각 전략으로 순차 검색
  for (const strategy of strategies) {
    const results = await searchSpotify(strategy.query, accessToken);
    console.log(`[DEBUG] Step ${strategy.step} "${strategy.query}" → ${results.length} results`);

    for (const raw of results) {
      const track = convertToSpotifyTrack(raw);
      const confidence = calculateConfidence(normalized, raw);
      console.log(`[DEBUG]   "${raw.name}" by ${raw.artists.map(a=>a.name).join(",")} → confidence ${confidence}`);

      // 더 높은 confidence를 가진 결과로 업데이트
      if (confidence >= CONFIDENCE_THRESHOLD) {
        if (!bestMatch || confidence > bestMatch.confidence) {
          bestMatch = { track, confidence };
        }
      }
    }

    // 충분히 높은 매칭을 찾았으면 조기 종료 (API 호출 절약)
    if (bestMatch && bestMatch.confidence >= 0.9) {
      break;
    }
  }

  if (bestMatch) {
    return {
      source: song,
      matched: bestMatch.track,
      status: "matched",
      confidence: bestMatch.confidence,
    };
  }

  return {
    source: song,
    matched: null,
    status: "unmatched",
    confidence: 0,
  };
}

/**
 * Spotify Search API 호출
 * 최대 5개 결과를 반환.
 */
async function searchSpotify(
  query: string,
  accessToken: string
): Promise<SpotifyTrackRaw[]> {
  const params = new URLSearchParams({
    q: query,
    type: "track",
    limit: "5",
  });

  const response = await spotifyFetch(
    `/search?${params.toString()}`,
    accessToken
  );

  if (!response.ok) return [];

  const data: SpotifySearchResponse = await response.json();
  return data.tracks?.items || [];
}

/** Spotify API 원본 데이터를 프론트엔드용 타입으로 변환 */
function convertToSpotifyTrack(raw: SpotifyTrackRaw): SpotifyTrack {
  return {
    trackId: raw.id,
    title: raw.name,
    artist: raw.artists.map((a) => a.name).join(", "),
    album: raw.album.name,
    previewUrl: raw.preview_url,
    albumImageUrl: raw.album.images?.[0]?.url || null,
  };
}

// ──────────────────────────────────────────────
// Confidence 계산
// ──────────────────────────────────────────────

/**
 * 매칭 신뢰도를 계산한다.
 * - 곡명 유사도: 50%
 * - 아티스트 매칭: 30%
 * - 앨범 유사도: 10%
 * - 재생시간 차이: 10% (Spotify 측 duration 기준)
 */
function calculateConfidence(
  normalized: NormalizedSong,
  spotifyTrack: SpotifyTrackRaw
): number {
  let score = 0;

  // 곡명 유사도 (50%)
  // 소스/Spotify 양쪽 모두 괄호 제거한 버전까지 비교하여 최대값 사용
  // "Seven" vs "Seven (feat. Latto)" → 괄호 제거 후 "Seven" vs "Seven" = 1.0
  const spotifyCleanName = removeSubtitles(spotifyTrack.name);
  const sourceClean = removeSubtitles(normalized.cleanTitle);
  const titleSim = Math.max(
    stringSimilarity(normalized.cleanTitle, spotifyTrack.name),
    stringSimilarity(sourceClean, spotifyTrack.name),
    stringSimilarity(normalized.cleanTitle, spotifyCleanName),
    stringSimilarity(sourceClean, spotifyCleanName)
  );
  score += titleSim * 0.5;

  // 아티스트 매칭 (30%)
  const spotifyArtists = spotifyTrack.artists.map((a) => a.name.toLowerCase());
  const allArtistNames = [
    ...normalized.artistNames,
    ...normalized.featuringArtists,
  ].map((n) => n.toLowerCase());

  // 아티스트명 중 하나라도 매칭되면 성공
  const artistMatched = allArtistNames.some((name) =>
    spotifyArtists.some(
      (sa) => sa.includes(name) || name.includes(sa) || stringSimilarity(name, sa) > 0.8
    )
  );
  score += artistMatched ? 0.3 : 0;

  // 앨범 유사도 (10%)
  if (normalized.album) {
    const albumSim = stringSimilarity(
      normalized.album.toLowerCase(),
      spotifyTrack.album.name.toLowerCase()
    );
    score += albumSim > 0.5 ? 0.1 : 0;
  }

  // 재생시간 비교 불가 (멜론에서 duration을 가져오지 않으므로 기본 점수 부여)
  score += 0.1;

  return Math.round(score * 100) / 100;
}

// ──────────────────────────────────────────────
// 플레이리스트 생성
// ──────────────────────────────────────────────

/**
 * Spotify에 플레이리스트를 생성하고 트랙을 추가한다.
 *
 * @param name - 플레이리스트 이름
 * @param trackIds - Spotify track URI 목록 (예: ["spotify:track:xxx"])
 * @param accessToken - Spotify 액세스 토큰
 * @returns 생성된 플레이리스트 ID와 URL
 */
export async function createSpotifyPlaylist(
  name: string,
  trackIds: string[],
  accessToken: string
): Promise<{ playlistId: string; playlistUrl: string }> {
  // /me/playlists 엔드포인트로 생성 (개발 모드 호환)
  const createResponse = await spotifyFetch("/me/playlists", accessToken, {
    method: "POST",
    body: JSON.stringify({
      name,
      public: true,
      description: "멜론 플레이리스트 자동 변환 - melon-to-spotify",
    }),
  });

  if (!createResponse.ok) {
    throw new Error(`Playlist creation failed: ${createResponse.status}`);
  }

  const playlist = await createResponse.json();
  const playlistId = playlist.id;
  const playlistUrl = playlist.external_urls?.spotify || "";

  // 트랙 추가 (Spotify API는 한 번에 최대 100곡)
  for (let i = 0; i < trackIds.length; i += 100) {
    const batch = trackIds.slice(i, i + 100);
    await spotifyFetch(`/playlists/${playlistId}/tracks`, accessToken, {
      method: "POST",
      body: JSON.stringify({ uris: batch }),
    });
  }

  return { playlistId, playlistUrl };
}
