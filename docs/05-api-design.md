# 05. API 설계

## 엔드포인트 목록

### 인증

#### `GET /api/auth/[...nextauth]`
- NextAuth.js가 처리하는 인증 라우트
- Spotify OAuth, Google OAuth 로그인/콜백/세션 관리

---

### 멜론 크롤링

#### `POST /api/melon/parse`

멜론 플레이리스트 URL을 받아 곡 목록을 반환한다.
- SSRF 방어: melon.com 도메인만 허용, 내부 IP 차단
- 인증 불필요 (비로그인 상태에서도 호출 가능)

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

### 곡 매칭

#### `POST /api/match`

멜론 곡 목록을 받아 목적지 서비스에서 매칭 결과를 반환한다.
- 전체 리스트를 한번에 처리 (곡 단위 API 호출 아님)
- 인증 불필요 (비로그인 상태에서도 매칭 결과 조회 가능)
- v2에서 양방향 지원 시 동일 엔드포인트 재사용

**Request**
```json
{
  "target": "spotify",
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
  "totalCount": 50,
  "matchedCount": 45,
  "unmatchedCount": 5,
  "results": [
    {
      "melon": {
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

---

### 플레이리스트 생성

#### `POST /api/playlist/create`

매칭된 곡으로 플레이리스트를 생성한다.
- **인증 필수** — 미인증 시 401 JSON 응답, 클라이언트에서 로그인 페이지로 리다이렉트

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

- **SSRF 방어**: `/api/melon/parse`에서 URL 화이트리스트 적용 (melon.com 도메인만 허용, 내부 IP 차단)
- **Rate Limiting**: IP당 분당 10회 제한 (멜론 크롤링 남용 방지)
- **미인증 요청**: 401 JSON 응답 반환 (리다이렉트 아님)

## 확정된 결정사항

- **매칭 API 방식**: 전체 리스트 한번에 처리. 서버 내부에서 순차 검색
- **Rate Limit 대응**: Spotify API 429 응답 시 Retry-After 헤더 값만큼 대기 후 재시도
- **미인증 요청 처리**: 401 JSON 응답. 클라이언트에서 로그인 페이지로 리다이렉트 처리
