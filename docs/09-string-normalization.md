# 09. 문자열 정제 및 예외 케이스 규칙

> **목적**: 멜론 곡 정보 → Spotify 검색 쿼리 변환 시 매칭률을 최대화하기 위한 정제 규칙

## 문제 정의

멜론과 Spotify는 곡명/아티스트명 표기 방식이 다르다.

```
멜론:    "TICK TOCK (Feat. ZICO)" - "김하온 (HAON)"
Spotify: "TICK TOCK (feat. ZICO)" - "HAON"

멜론:    "HOME SWEET HOME (feat. 태양, 대성)" - "G-DRAGON"
Spotify: "HOME SWEET HOME" - "G-DRAGON, TAEYANG, DAESUNG"

멜론:    "Seven (feat. Latto) - Clean Ver." - "정국"
Spotify: "Seven (feat. Latto)" - "Jung Kook"
```

이런 불일치를 정제 규칙으로 해결해야 한다.

---

## 1. 곡명(Title) 정제 규칙

### Rule T1: 피처링 표기 추출 및 분리

피처링 정보를 곡명에서 분리하여 별도 보관한다.

```typescript
// 매칭할 피처링 패턴들 (대소문자 무시)
const FEAT_PATTERNS = [
  /\(Feat\.\s*(.+?)\)/i,
  /\(feat\.\s*(.+?)\)/i,
  /\(ft\.\s*(.+?)\)/i,
  /\(featuring\s+(.+?)\)/i,
  /Feat\.\s*(.+?)$/i,
];

// 예시
"TICK TOCK (Feat. ZICO)" → title: "TICK TOCK", featuring: ["ZICO"]
"HOME SWEET HOME (feat. 태양, 대성)" → title: "HOME SWEET HOME", featuring: ["태양", "대성"]
```

### Rule T2: 버전/에디션 표기 제거

```typescript
const VERSION_PATTERNS = [
  /\s*-\s*(Clean|Explicit|Deluxe|Remaster(ed)?)\s*Ver\.?/i,
  /\s*\((Clean|Explicit|Deluxe|Remaster(ed)?)\s*Ver(sion)?\.?\)/i,
  /\s*\((Original\s+)?Soundtrack\)/i,
];

// 예시
"Seven (feat. Latto) - Clean Ver." → "Seven"  (feat도 별도 분리)
```

### Rule T3: 괄호 안 부제/설명 처리

```typescript
// 1차 검색: 괄호 포함 그대로
// 2차 검색: 괄호 내용 제거
const SUBTITLE_PATTERN = /\s*\((?!feat|ft).*?\)/gi;

// 예시
"모르시나요(PROD.로코베리)" → 1차: 그대로 → 2차: "모르시나요"
"뛰어(JUMP)" → 1차: 그대로 → 2차: "뛰어"
```

### Rule T4: 연도 표기 제거

```typescript
const YEAR_PATTERN = /\s*\(?\d{4}\)?$/;

// 예시
"눈을 감아도(2026)" → "눈을 감아도"
"운명 (2025)" → "운명"
```

### Rule T5: 특수문자 정규화

```typescript
// 검색 쿼리에서 제거할 특수문자
const SPECIAL_CHARS = /[❍★♡♥·…]/g;

// 예시
"시작의 아이 ❍" → "시작의 아이"
```

---

## 2. 아티스트명(Artist) 정제 규칙

### Rule A1: 한글명/영문명 병기 분리

```typescript
const NAME_DUAL_PATTERN = /^(.+?)\s*\((.+?)\)$/;

// 예시
"방탄소년단"      → ["방탄소년단"]  (괄호 없으면 그대로)
"김하온 (HAON)"   → ["김하온", "HAON"]
"화사 (HWASA)"    → ["화사", "HWASA"]
"IVE (아이브)"    → ["IVE", "아이브"]
"DAY6 (데이식스)" → ["DAY6", "데이식스"]
```

### Rule A2: 다중 아티스트 분리

```typescript
const MULTI_ARTIST_SEPARATORS = /\s*[,&x×]\s*|\s+외$/;

// 예시
"로제 (ROSÉ), Bruno Mars" → ["로제", "ROSÉ", "Bruno Mars"]
"박다혜, 마크툽 (MAKTUB)" → ["박다혜", "마크툽", "MAKTUB"]
"김하온 (HAON) 외"        → ["김하온", "HAON"]  ("외" 제거)
```

### Rule A3: 한글 ↔ 영문 아티스트명 매핑 테이블

자주 등장하는 아티스트의 한/영 매핑을 사전에 정의한다.

```typescript
const ARTIST_NAME_MAP: Record<string, string[]> = {
  "방탄소년단": ["BTS", "방탄소년단"],
  "정국": ["Jung Kook", "Jungkook", "정국"],
  "제니": ["JENNIE", "제니"],
  "로제": ["ROSÉ", "Rosé", "로제"],
  "아이유": ["IU", "아이유"],
  "지드래곤": ["G-DRAGON", "GD", "지드래곤"],
  "임영웅": ["Lim Young Woong", "임영웅"],
  "이무진": ["Lee Mujin", "이무진"],
  "성시경": ["Sung Si Kyung", "성시경"],
  "폴킴": ["Paul Kim", "폴킴"],
  // ... 지속적으로 추가
};
```

> **참고**: 이 테이블은 초기 세팅 후, 매칭 실패 로그를 분석하여 지속 확장한다.

---

## 3. 검색 쿼리 생성 전략 (다단계)

매칭률을 높이기 위해 최대 4단계까지 검색을 시도한다.

```
Step 1: 정제된 곡명 + 메인 아티스트명 (영문 우선)
        → query: "TICK TOCK ZICO HAON"

Step 2: 정제된 곡명 + 메인 아티스트명 (한글)
        → query: "TICK TOCK 지코 김하온"

Step 3: 곡명만 (괄호/부제 제거)
        → query: "TICK TOCK"
        → 결과에서 아티스트 유사도로 필터링

Step 4: Spotify track: artist: 필드 검색
        → query: track:"TICK TOCK" artist:"HAON"
```

```typescript
interface SearchStrategy {
  step: number;
  query: string;
  description: string;
}

function generateSearchStrategies(song: NormalizedSong): SearchStrategy[] {
  return [
    { step: 1, query: `${song.cleanTitle} ${song.artistEnglish}`, description: "영문 조합" },
    { step: 2, query: `${song.cleanTitle} ${song.artistKorean}`, description: "한글 조합" },
    { step: 3, query: `${song.cleanTitle}`, description: "곡명만" },
    { step: 4, query: `track:"${song.cleanTitle}" artist:"${song.artistEnglish}"`, description: "필드 검색" },
  ];
}
```

---

## 4. 매칭 신뢰도(Confidence) 판정 기준

```typescript
interface ConfidenceFactors {
  titleSimilarity: number;    // 0~1 (Levenshtein or Jaro-Winkler)
  artistMatch: boolean;       // 아티스트명 포함 여부
  albumMatch: boolean;        // 앨범명 유사 여부
  durationDiff: number;       // 재생시간 차이 (초)
}

function calculateConfidence(factors: ConfidenceFactors): number {
  let score = 0;
  score += factors.titleSimilarity * 0.5;       // 곡명 50%
  score += factors.artistMatch ? 0.3 : 0;       // 아티스트 30%
  score += factors.albumMatch ? 0.1 : 0;        // 앨범 10%
  score += factors.durationDiff < 5 ? 0.1 : 0;  // 재생시간 10%
  return score;
}

// 자동 매칭 기준
// confidence >= 0.7 → 자동 매칭
// confidence 0.4~0.7 → "유사 곡 발견" (사용자 확인 권장)
// confidence < 0.4 → 매칭 실패
```

---

## 5. 실전 예외 케이스 정리

| 멜론 원본 | 문제 | 정제 후 검색 쿼리 |
|-----------|------|-------------------|
| `TICK TOCK (Feat. ZICO) - 김하온 (HAON) 외` | feat + 영/한 병기 + "외" | `TICK TOCK HAON ZICO` |
| `Seven (feat. Latto) - Clean Ver. - 정국` | feat + 버전표기 | `Seven Jung Kook Latto` |
| `어떻게 이별까지 사랑하겠어, 널 사랑하는 거지 - AKMU (악뮤)` | 긴 곡명 + 쉼표 포함 | `어떻게 이별까지 사랑하겠어 AKMU` |
| `HOME SWEET HOME (feat. 태양, 대성) - G-DRAGON` | feat에 한글명 | `HOME SWEET HOME G-DRAGON TAEYANG DAESUNG` |
| `사랑은 봄비처럼...이별은 겨울비처럼... - 임현정` | 특수문자(...) | `사랑은 봄비처럼 이별은 겨울비처럼 임현정` |
| `시작의 아이 ❍ - 박다혜, 마크툽 (MAKTUB)` | 특수문자 + 다중 아티스트 | `시작의 아이 MAKTUB` |
| `그래 늦지 않았어 (2025) - 아샤트리, 이예은, 전건호` | 연도 + 다중 아티스트 | `그래 늦지 않았어 아샤트리` |
