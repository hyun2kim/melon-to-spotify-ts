# 06. 데이터 구조

## TypeScript 타입 정의

### 멜론 관련

```typescript
/** 멜론에서 크롤링한 곡 정보 */
interface MelonSong {
  title: string;
  artist: string;
  album: string;
}

/** 멜론 플레이리스트 */
interface MelonPlaylist {
  name: string;
  url: string;
  totalCount: number;
  songs: MelonSong[];
}
```

### Spotify 관련

```typescript
/** Spotify 트랙 정보 */
interface SpotifyTrack {
  trackId: string;       // "spotify:track:XXXXX"
  title: string;
  artist: string;
  album: string;
  previewUrl: string | null;
  albumImageUrl: string | null;
}

/** Spotify 사용자 정보 */
interface SpotifyUser {
  id: string;
  displayName: string;
  imageUrl: string | null;
}
```

### 매칭 관련

```typescript
/** 매칭 상태 */
type MatchStatus = 'matched' | 'unmatched';

/** 개별 곡 매칭 결과 */
interface MatchResult {
  melon: MelonSong;
  spotify: SpotifyTrack | null;
  status: MatchStatus;
  confidence: number;    // 0~1 매칭 신뢰도
}

/** 전체 매칭 결과 */
interface MatchReport {
  playlistName: string;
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

## DB 사용 여부

MVP에서는 DB 없이 진행한다.
- 세션: NextAuth.js JWT 방식 (서버 저장 불필요)
- 변환 결과: 클라이언트 상태로만 관리
- 히스토리: 추후 확장 시 DB 도입 검토

## 논의 필요

- [ ] 매칭 confidence 점수 기준을 어떻게 잡을 것인가?
- [ ] 앨범 이미지를 결과 화면에 표시할 것인가?
- [ ] DB 도입 시점 (사용자 수 기준? 기능 기준?)
