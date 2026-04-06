/**
 * YouTube Data API v3 연동
 *
 * - 곡 검색: API Key 기반 (OAuth 불필요)
 * - 플레이리스트 생성: Google OAuth 필요
 * - normalize.ts 함수 재사용하여 매칭 정확도 향상
 * - 쿼터 절약: 조기 종료 + 전략 제한
 */

import type { Song, MatchResult, YouTubeTrack } from "@/types";
import type { NormalizedSong } from "./normalize";
import {
  normalizeSong,
  generateSearchStrategies,
  stringSimilarity,
  removeSubtitles,
} from "./normalize";

const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";
const CONFIDENCE_THRESHOLD = 0.7;

// YouTube API 검색 결과 타입
interface YouTubeSearchItem {
  id: { videoId: string };
  snippet: {
    title: string;
    channelTitle: string;
    thumbnails: { high?: { url: string } };
  };
}

interface YouTubeSearchResponse {
  items: YouTubeSearchItem[];
}

/**
 * YouTube에서 곡 검색 (API Key 사용)
 */
async function searchYouTube(
  query: string,
  apiKey: string
): Promise<YouTubeSearchItem[]> {
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoCategoryId: "10", // Music 카테고리
    maxResults: "5",
    q: query,
    key: apiKey,
  });

  const response = await fetch(`${YOUTUBE_API_BASE}/search?${params}`);

  if (!response.ok) {
    if (response.status === 403) {
      throw new Error("YouTube API 쿼터가 초과되었습니다. 내일 다시 시도해주세요.");
    }
    throw new Error(`YouTube search failed: ${response.status}`);
  }

  const data: YouTubeSearchResponse = await response.json();
  return data.items || [];
}

/**
 * YouTube 검색 결과를 YouTubeTrack 타입으로 변환
 */
function convertToYouTubeTrack(raw: YouTubeSearchItem): YouTubeTrack {
  return {
    videoId: raw.id.videoId,
    title: raw.snippet.title,
    artist: raw.snippet.channelTitle,
    album: "",
    thumbnailUrl: raw.snippet.thumbnails.high?.url || null,
  };
}

/**
 * YouTube 검색 결과의 매칭 신뢰도 계산
 * Title 60% + Artist 30% + 기본 10%
 */
function calculateYouTubeConfidence(
  normalized: NormalizedSong,
  item: YouTubeSearchItem
): number {
  const videoTitle = removeSubtitles(item.snippet.title.toLowerCase());
  const channelTitle = item.snippet.channelTitle.toLowerCase();

  // 제목 유사도 (60%)
  const cleanTitle = normalized.cleanTitle.toLowerCase();
  const titleSim = stringSimilarity(cleanTitle, videoTitle);

  // YouTube 영상 제목에 아티스트명이 포함된 경우 보정
  // (예: "IU - Blueming" 형식이 많음)
  const titleWithoutArtist = videoTitle
    .replace(/^[^-–—]+[-–—]\s*/, "") // "Artist - Title" 에서 Title만 추출
    .trim();
  const titleSimAlt = titleWithoutArtist
    ? stringSimilarity(cleanTitle, titleWithoutArtist)
    : 0;
  const bestTitleSim = Math.max(titleSim, titleSimAlt);

  // 아티스트 유사도 (30%)
  const allArtists = [...normalized.artistNames, ...normalized.featuringArtists];
  let bestArtistSim = 0;
  for (const artist of allArtists) {
    const artistLower = artist.toLowerCase();
    // 채널명과 비교
    const sim = stringSimilarity(artistLower, channelTitle);
    bestArtistSim = Math.max(bestArtistSim, sim);
    // 영상 제목에 아티스트명 포함 여부
    if (videoTitle.includes(artistLower)) {
      bestArtistSim = Math.max(bestArtistSim, 0.8);
    }
  }

  // 기본 점수 (10%) — duration 정보 없으므로 고정
  const baseScore = 0.5;

  const confidence = bestTitleSim * 0.6 + bestArtistSim * 0.3 + baseScore * 0.1;
  return Math.round(confidence * 100) / 100;
}

/**
 * 단일 곡 YouTube 검색 — normalize.ts 전략 재사용
 * Spotify field search 전략(track:"...")은 YouTube에서 무효하므로 필터링
 */
export async function searchYouTubeTrack(
  song: Song,
  apiKey: string
): Promise<MatchResult> {
  const normalized = normalizeSong(song);
  const strategies = generateSearchStrategies(normalized)
    .filter((s) => !s.query.includes('track:"')); // Spotify 전용 필드검색 제외

  let bestMatch: { track: YouTubeTrack; confidence: number } | null = null;

  for (const strategy of strategies) {
    const results = await searchYouTube(strategy.query, apiKey);

    for (const item of results) {
      const confidence = calculateYouTubeConfidence(normalized, item);

      if (confidence >= CONFIDENCE_THRESHOLD) {
        if (!bestMatch || confidence > bestMatch.confidence) {
          bestMatch = { track: convertToYouTubeTrack(item), confidence };
        }
      }
    }

    // 쿼터 절약: 높은 매칭 찾으면 조기 종료 (Spotify의 0.9보다 낮게 설정)
    if (bestMatch && bestMatch.confidence >= 0.8) {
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
 * YouTube 플레이리스트 생성 (Google OAuth 필요)
 */
export async function createYouTubePlaylist(
  name: string,
  videoIds: string[],
  accessToken: string
): Promise<{ playlistId: string; playlistUrl: string }> {
  // 플레이리스트 생성
  const createRes = await fetch(
    `${YOUTUBE_API_BASE}/playlists?part=snippet,status`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        snippet: {
          title: name,
          description: "멜론 플레이리스트 자동 변환 - Playlist Transfer",
        },
        status: { privacyStatus: "public" },
      }),
    }
  );

  if (!createRes.ok) {
    throw new Error(`YouTube playlist creation failed: ${createRes.status}`);
  }

  const playlist = await createRes.json();
  const playlistId = playlist.id;
  const playlistUrl = `https://www.youtube.com/playlist?list=${playlistId}`;

  // 트랙 추가 (YouTube API는 1곡씩 추가)
  for (const videoId of videoIds) {
    const addRes = await fetch(
      `${YOUTUBE_API_BASE}/playlistItems?part=snippet`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          snippet: {
            playlistId,
            resourceId: {
              kind: "youtube#video",
              videoId,
            },
          },
        }),
      }
    );

    if (!addRes.ok) {
      console.error(`[YouTube] Failed to add video ${videoId}: ${addRes.status}`);
    }
  }

  return { playlistId, playlistUrl };
}
