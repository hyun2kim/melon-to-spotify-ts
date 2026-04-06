# 10. 클라이언트 비동기 배치 아키텍처

> **목적**: Vercel Serverless 10초 타임아웃을 회피하면서 실시간 진행률을 표시한다.

## 문제

```
❌ 기존 설계 (서버에서 전부 처리)

Client → POST /api/spotify/match (곡 100개)
         → 서버가 100곡 전부 Spotify 검색
         → 10초 초과 → Vercel 504 Timeout
```

100곡을 한 번에 서버에서 처리하면 Vercel Hobby 플랜 10초 제한에 걸린다.

## 해결: 클라이언트 주도 배치 처리

```
✅ 새 설계 (클라이언트가 쪼개서 요청)

Client                          Server
  │                               │
  │ POST /api/melon/parse         │
  ├──────────────────────────────>│  ← 멜론 크롤링 (1회, 빠름)
  │<──────────────────────────────┤  ← 곡 목록 반환
  │                               │
  │ POST /api/spotify/search      │
  │ { songs: [곡1, 곡2, 곡3] }    │  ← 3곡씩 배치
  ├──────────────────────────────>│  ← Spotify 검색 (3곡, ~2초)
  │<──────────────────────────────┤  ← 3곡 결과 반환
  │  [진행률: 3%]                  │
  │                               │
  │ POST /api/spotify/search      │
  │ { songs: [곡4, 곡5, 곡6] }    │  ← 다음 3곡
  ├──────────────────────────────>│
  │<──────────────────────────────┤
  │  [진행률: 6%]                  │
  │                               │
  │  ... 반복 ...                  │
  │                               │
  │  [진행률: 100%]                │
  │                               │
  │ POST /api/spotify/playlist    │
  │ { trackIds: [...] }           │  ← 플레이리스트 생성
  ├──────────────────────────────>│
  │<──────────────────────────────┤
```

---

## 배치 처리 상세 설계

### 배치 단위

```typescript
const BATCH_SIZE = 3;          // 한 번에 검색할 곡 수
const CONCURRENT_BATCHES = 2;  // 동시에 날리는 배치 수
const RETRY_COUNT = 2;         // 실패 시 재시도 횟수
const RETRY_DELAY_MS = 1000;   // 재시도 대기 시간
```

- 한 배치 = 3곡 → 서버에서 3곡 검색 ≈ 1~3초 (Vercel 10초 제한 안전)
- 동시 2배치 → 실질적으로 6곡/사이클
- 100곡 기준: ~17사이클 × ~2초 = **약 35초**

### 클라이언트 배치 매니저

```typescript
interface BatchState {
  total: number;
  completed: number;
  matched: number;
  unmatched: number;
  results: MatchResult[];
  status: 'idle' | 'processing' | 'done' | 'error';
  currentBatch: number;
}

async function processBatches(
  songs: MelonSong[],
  accessToken: string,
  onProgress: (state: BatchState) => void
): Promise<MatchResult[]> {

  const batches = chunkArray(songs, BATCH_SIZE);
  const results: MatchResult[] = [];
  const state: BatchState = {
    total: songs.length,
    completed: 0,
    matched: 0,
    unmatched: 0,
    results: [],
    status: 'processing',
    currentBatch: 0,
  };

  // 동시 배치 처리 (concurrency 제한)
  for (let i = 0; i < batches.length; i += CONCURRENT_BATCHES) {
    const concurrentBatches = batches.slice(i, i + CONCURRENT_BATCHES);

    const batchResults = await Promise.all(
      concurrentBatches.map(batch =>
        fetchWithRetry('/api/spotify/search', {
          method: 'POST',
          body: JSON.stringify({ songs: batch }),
        })
      )
    );

    for (const batchResult of batchResults) {
      for (const result of batchResult.results) {
        results.push(result);
        state.completed++;
        if (result.status === 'matched') state.matched++;
        else state.unmatched++;
      }
    }

    state.results = results;
    state.currentBatch = i + concurrentBatches.length;
    onProgress({ ...state });
  }

  state.status = 'done';
  onProgress({ ...state });
  return results;
}
```

### 재시도 로직

```typescript
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  retries = RETRY_COUNT
): Promise<any> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, options);

      if (res.status === 429) {
        // Rate Limited: Retry-After 헤더 참조
        const retryAfter = parseInt(res.headers.get('Retry-After') || '2');
        await delay(retryAfter * 1000);
        continue;
      }

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();

    } catch (err) {
      if (attempt === retries) throw err;
      await delay(RETRY_DELAY_MS * (attempt + 1)); // 점진적 대기
    }
  }
}
```

---

## API 엔드포인트 수정

### `POST /api/spotify/search` (기존 match → search로 변경)

**소량 배치 검색 전용** — 한 번에 최대 5곡까지만 받는다.

```typescript
// Request
{
  "songs": [
    { "title": "SWIM", "artist": "방탄소년단", "album": "ETERNAL" },
    { "title": "BANG BANG", "artist": "IVE", "album": "..." },
    { "title": "404 (New Era)", "artist": "KiiiKiii", "album": "..." }
  ]
}

// Response
{
  "results": [
    {
      "melon": { "title": "SWIM", "artist": "방탄소년단" },
      "spotify": { "trackId": "...", "title": "SWIM", "artist": "BTS" },
      "status": "matched",
      "confidence": 0.95
    },
    // ...
  ]
}
```

**서버 측 제한**:
```typescript
// /api/spotify/search/route.ts
const MAX_SONGS_PER_REQUEST = 5;

if (songs.length > MAX_SONGS_PER_REQUEST) {
  return Response.json(
    { error: "TOO_MANY_SONGS", message: `최대 ${MAX_SONGS_PER_REQUEST}곡까지 가능합니다.` },
    { status: 400 }
  );
}
```

---

## 진행률 UI

```
변환 중...

████████████████░░░░░░░░░░░░ 58% (58/100)

✓ 매칭 성공: 52곡
✗ 매칭 실패:  6곡

현재 검색 중: "사랑은 봄비처럼..." - 임현정
```

### React 상태 관리

```typescript
// 결과 페이지에서
const [batchState, setBatchState] = useState<BatchState>({
  total: 0,
  completed: 0,
  matched: 0,
  unmatched: 0,
  results: [],
  status: 'idle',
  currentBatch: 0,
});

// 배치 처리 시작
const startMatching = async (songs: MelonSong[]) => {
  const results = await processBatches(songs, session.accessToken, (state) => {
    setBatchState(state); // 매 배치마다 UI 업데이트
  });
};

// 진행률 계산
const progress = Math.round((batchState.completed / batchState.total) * 100);
```

---

## 일시정지/취소

사용자가 중간에 멈출 수 있어야 한다.

```typescript
const abortControllerRef = useRef<AbortController | null>(null);

const startMatching = async () => {
  abortControllerRef.current = new AbortController();
  await processBatches(songs, token, onProgress, abortControllerRef.current.signal);
};

const cancelMatching = () => {
  abortControllerRef.current?.abort();
  // 여기까지 매칭된 결과는 유지
};
```

---

## 보안 고려사항

### 배치 엔드포인트 남용 방지
- `/api/spotify/search`는 비인증으로 설계되어 있어, 누구나 Spotify 검색 프록시로 악용 가능
- **대응**: IP당 분당 30회 Rate Limit 적용
- 서버 측에서 `MAX_SONGS_PER_REQUEST = 5` 검증으로 대량 요청 차단

### Spotify API 할당량 보호
- 클라이언트 배치 처리로 인해 요청 수가 증가하므로, 악의적 사용자가 API 할당량을 소진시킬 수 있음
- **대응**: Rate Limiting + 429 응답 시 클라이언트가 Retry-After만큼 대기

### 요청 검증
- `songs` 배열의 각 항목을 zod 스키마로 검증 (title, artist, album 필드 존재 여부 + 문자열 길이 제한)
- 빈 배열이나 비정상 데이터 차단

## 성능 예측

| 곡 수 | 배치(3곡) | 동시2 기준 사이클 | 예상 시간 |
|------:|----------:|------------------:|----------:|
| 10 | 4 | 2 | ~4초 |
| 30 | 10 | 5 | ~10초 |
| 50 | 17 | 9 | ~18초 |
| 100 | 34 | 17 | ~35초 |
| 200 | 67 | 34 | ~70초 |
