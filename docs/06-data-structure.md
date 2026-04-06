# 06. 데이터 구조

## TypeScript 타입 정의

### 소스/목적지 서비스 (양방향 확장 대비)

```typescript
/** 지원하는 음악 서비스 */
type MusicService = 'melon' | 'spotify' | 'youtube';

/** 소스로 사용 가능한 서비스 (MVP: melon만, v2: spotify, youtube 추가) */
type SourceService = 'melon';

/** 목적지로 사용 가능한 서비스 */
type TargetService = 'spotify' | 'youtube';
```

### 곡 정보

```typescript
/** 공통 곡 정보 인터페이스 (소스/목적지 공용) */
interface Song {
  title: string;
  artist: string;
  album: string;
}

/** 멜론에서 크롤링한 곡 정보 */
interface MelonSong extends Song {}

/** Spotify 트랙 정보 */
interface SpotifyTrack extends Song {
  trackId: string;       // "spotify:track:XXXXX"
  previewUrl: string | null;
  albumImageUrl: string | null;
}

/** YouTube Music 트랙 정보 */
interface YouTubeTrack extends Song {
  videoId: string;
  thumbnailUrl: string | null;
}

/** 목적지 트랙 (서비스별 유니온) */
type TargetTrack = SpotifyTrack | YouTubeTrack;
```

### 매칭 관련

```typescript
/** 매칭 상태 */
type MatchStatus = 'matched' | 'unmatched';

/** 개별 곡 매칭 결과 */
interface MatchResult {
  source: Song;
  matched: TargetTrack | null;
  status: MatchStatus;
  confidence: number;    // 0~1 매칭 신뢰도
}

/** 전체 매칭 결과 */
interface MatchReport {
  playlistName: string;
  target: TargetService;
  totalCount: number;
  matchedCount: number;
  unmatchedCount: number;
  results: MatchResult[];
}
```

### API 응답 관련

```typescript
/** API 성공 응답 */
interface ApiResponse<T> {
  success: true;
  data: T;
}

/** API 에러 응답 */
interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

type ApiResult<T> = ApiResponse<T> | ApiError;
```

## 매칭 confidence 점수 기준

- **산출 방식**: 곡명 유사도 60% + 아티스트 유사도 40% (레벤슈타인 거리 기반)
- **매칭 성공 기준**: 0.7 이상
- **동명이곡**: confidence가 가장 높은 곡 자동 선택

## DB 사용 여부

MVP에서는 DB 없이 진행한다.
- 세션: NextAuth.js JWT 방식 (서버 저장 불필요)
- 변환 결과: 클라이언트 상태로만 관리
- 히스토리: 추후 확장 시 DB 도입 검토

## 확정된 결정사항

- **confidence 기준**: 곡명 60% + 아티스트 40%, 레벤슈타인 거리, 0.7 이상이면 매칭
- **앨범 이미지**: 결과 화면에 표시 (Spotify/YouTube API에서 무료 제공)
- **DB 도입 시점**: 사용자 100명 이상 또는 히스토리 기능 추가 시
