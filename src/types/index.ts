/** 지원하는 음악 서비스 */
export type MusicService = "melon" | "spotify" | "youtube";

/** 소스로 사용 가능한 서비스 (MVP: melon만) */
export type SourceService = "melon";

/** 목적지로 사용 가능한 서비스 */
export type TargetService = "spotify" | "youtube";

/** 공통 곡 정보 인터페이스 */
export interface Song {
  title: string;
  artist: string;
  album: string;
}

/** 멜론에서 크롤링한 곡 정보 */
export type MelonSong = Song;

/** Spotify 트랙 정보 */
export interface SpotifyTrack extends Song {
  trackId: string;
  previewUrl: string | null;
  albumImageUrl: string | null;
}

/** YouTube Music 트랙 정보 */
export interface YouTubeTrack extends Song {
  videoId: string;
  thumbnailUrl: string | null;
}

/** 목적지 트랙 (서비스별 유니온) */
export type TargetTrack = SpotifyTrack | YouTubeTrack;

/** 매칭 상태 */
export type MatchStatus = "matched" | "unmatched";

/** 개별 곡 매칭 결과 */
export interface MatchResult {
  source: Song;
  matched: TargetTrack | null;
  status: MatchStatus;
  confidence: number;
}

/** 전체 매칭 결과 */
export interface MatchReport {
  playlistName: string;
  target: TargetService;
  totalCount: number;
  matchedCount: number;
  unmatchedCount: number;
  results: MatchResult[];
}

/** API 성공 응답 */
export interface ApiResponse<T> {
  success: true;
  data: T;
}

/** API 에러 응답 */
export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

export type ApiResult<T> = ApiResponse<T> | ApiError;
