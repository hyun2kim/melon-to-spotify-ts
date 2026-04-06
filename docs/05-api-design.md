# 05. API 설계

## 엔드포인트 목록

### 인증

#### `GET /api/auth/[...nextauth]`
- NextAuth.js가 처리하는 인증 라우트
- Spotify OAuth, Google OAuth 로그인/콜백/세션 관리

---

### 멜론 크롤링

#### `POST /api/melon`

멜론 플레이리스트 URL을 받아 곡 목록을 반환한다.
- SSRF 방어: melon.com 도메인만 허용 (정확한 도메인 일치)
- 인증 불필요 (비로그인 상태에서도 호출 가능)
- Rate Limit: IP당 분당 10회

**Request**
```json
{
  "url": "https://www.melon.com/mymusic/playlist/mymusicplaylistview_inform.htm?plylstSeq=XXXXX"
}
```

**Response (200)**
```json
{
  "playlistName": "나의 플레이리스트",
  "totalCount": 50,
  "songs": [
    {
      "title": "SWIM",
      "artist": "방탄소년단",
      "album": "ETERNAL"
    }
  ]
}
```

**Error (400)**
```json
{
  "error": "INVALID_URL",
  "message": "올바른 멜론 플레이리스트 URL을 입력해주세요."
}
```

---

### 곡 매칭 (배치)

#### `POST /api/spotify/search`

소량 배치(3~5곡)로 Spotify 검색 및 매칭 결과를 반환한다.
- 클라이언트가 전체 곡 목록을 3~5곡씩 나눠서 호출 (10-batch-architecture.md 참고)
- 인증 불필요: Client Credentials 토큰으로 검색 (메모리 캐싱, 만료 5분 전 갱신)
- Rate Limit: IP당 분당 30회
- zod 스키마 검증: 최대 5곡/요청, title/artist 필수

**Request**
```json
{
  "songs": [
    {
      "title": "SWIM",
      "artist": "방탄소년단",
      "album": "ETERNAL"
    }
  ]
}
```

**Response (200)**
```json
{
  "results": [
    {
      "source": {
        "title": "SWIM",
        "artist": "방탄소년단",
        "album": "ETERNAL"
      },
      "matched": {
        "trackId": "spotify:track:XXXXX",
        "title": "SWIM",
        "artist": "BTS",
        "album": "ETERNAL",
        "previewUrl": "https://...",
        "albumImageUrl": "https://..."
      },
      "status": "matched",
      "confidence": 0.92
    }
  ]
}
```

#### `POST /api/match` (DEPRECATED)

410 Gone 응답. `/api/spotify/search` 배치 방식으로 대체됨.

---

### 플레이리스트 생성

#### `POST /api/playlist`

매칭된 곡으로 플레이리스트를 생성한다.
- **인증 필수** — 미인증 시 401 JSON 응답, 클라이언트에서 로그인 페이지로 리다이렉트
- Rate Limit: IP당 분당 5회
- zod 스키마 검증: playlistName 최대 100자, trackIds Spotify URI 형식 검증

**Request**
```json
{
  "target": "spotify",
  "playlistName": "나의 플레이리스트",
  "trackIds": [
    "spotify:track:XXXXX",
    "spotify:track:YYYYY"
  ]
}
```

**Response (200)**
```json
{
  "playlistId": "XXXXX",
  "playlistUrl": "https://open.spotify.com/playlist/XXXXX",
  "trackCount": 45
}
```

**Error (401)**
```json
{
  "error": "AUTH_REQUIRED",
  "message": "플레이리스트 생성을 위해 로그인이 필요합니다."
}
```

---

## 인증 흐름

```
Client                    Server                   Spotify/Google
  │                         │                         │
  │  "플레이리스트 생성" 클릭  │                         │
  ├────────────────────────>│                         │
  │  401 AUTH_REQUIRED       │                         │
  │<────────────────────────┤                         │
  │                         │                         │
  │  OAuth 로그인 시작        │                         │
  ├────────────────────────>│  Authorization Request  │
  │                         ├────────────────────────>│
  │  OAuth 로그인 화면        │<────────────────────────┤
  │<────────────────────────┤  Redirect               │
  │                         │                         │
  │  인증 완료 콜백          │  Token Exchange          │
  ├────────────────────────>├────────────────────────>│
  │                         │  Access + Refresh Token  │
  │  세션 생성 완료          │<────────────────────────┤
  │<────────────────────────┤                         │
  │                         │                         │
  │  플레이리스트 생성 재시도  │                         │
  ├────────────────────────>│  Create Playlist        │
  │                         ├────────────────────────>│
  │  성공                    │<────────────────────────┤
  │<────────────────────────┤                         │
```

## 보안

### SSRF 방어 (`/api/melon`)
- URL 파싱 후 호스트명이 `www.melon.com` 또는 `melon.com`인지 화이트리스트 검증
- 서브도메인 우회 방지: `melon.com.attacker.com` 등 차단 (정확한 도메인 일치만 허용)
- DNS Rebinding 방어: URL 파싱 → DNS resolve → resolve된 IP가 내부 대역(10.x, 172.16.x, 192.168.x, 127.x)인지 검증 → 통과 시에만 요청
- 리다이렉트 따라가지 않음 (`redirect: 'manual'`)

### Rate Limiting
- `/api/melon/parse`: IP당 분당 10회 제한
- `/api/spotify/search`: IP당 분당 30회 제한 (배치 처리 고려)
- `/api/playlist/create`: IP당 분당 5회 제한

### 입력 검증
- 모든 API 엔드포인트의 request body를 zod 스키마로 검증
- `playlistName`: 최대 100자, HTML 태그 제거
- `trackIds`: Spotify URI 형식(`spotify:track:`) 또는 YouTube videoId 형식만 허용
- `songs` 배열: 최대 300개 제한

### OAuth 보안
- NextAuth.js의 CSRF 토큰(state 파라미터) 검증 활용
- OAuth 토큰은 서버에서만 사용, 클라이언트에 노출 금지

### 미인증 요청
- 401 JSON 응답 반환 (리다이렉트 아님)

## 확정된 결정사항

- **매칭 API 방식**: 클라이언트 배치 처리 (10-batch-architecture.md 참고)
- **Rate Limit 대응**: Spotify API 429 응답 시 Retry-After 헤더 값만큼 대기 후 재시도
- **미인증 요청 처리**: 401 JSON 응답. 클라이언트에서 로그인 페이지로 리다이렉트 처리
- **입력 검증**: zod로 모든 API request body 스키마 검증
