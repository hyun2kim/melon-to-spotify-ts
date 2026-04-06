/**
 * 문자열 정제 로직
 *
 * 멜론 곡 정보를 Spotify 검색에 최적화된 형태로 변환한다.
 * 09-string-normalization.md 문서의 규칙을 기반으로 구현.
 *
 * 주요 처리:
 * - 곡명에서 피처링 정보 분리
 * - 버전/에디션 표기 제거 (Clean Ver., Deluxe 등)
 * - 연도 표기, 특수문자 제거
 * - 아티스트 한글/영문 병기 분리
 * - 다중 아티스트 분리
 * - 한글 ↔ 영문 아티스트명 매핑
 */

import { Song } from "@/types";

/** 정제된 곡 정보 */
export interface NormalizedSong {
  /** 정제된 곡명 (피처링/버전 제거) */
  cleanTitle: string;
  /** 원본 곡명 (괄호 포함) */
  originalTitle: string;
  /** 메인 아티스트명 목록 (한글/영문 모두 포함) */
  artistNames: string[];
  /** 피처링 아티스트명 목록 */
  featuringArtists: string[];
  /** 앨범명 */
  album: string;
}

// ──────────────────────────────────────────────
// 아티스트명 매핑 테이블 (한글 → 영문)
// 매칭 실패 로그를 분석하여 지속적으로 확장
// ──────────────────────────────────────────────

const ARTIST_NAME_MAP: Record<string, string[]> = {
  "방탄소년단": ["BTS"],
  "정국": ["Jung Kook", "Jungkook"],
  "제니": ["JENNIE"],
  "로제": ["ROSÉ", "Rosé"],
  "아이유": ["IU"],
  "지드래곤": ["G-DRAGON", "GD"],
  "임영웅": ["Lim Young Woong"],
  "이무진": ["Lee Mujin"],
  "성시경": ["Sung Si Kyung"],
  "폴킴": ["Paul Kim"],
  "태양": ["TAEYANG"],
  "대성": ["DAESUNG"],
  "지코": ["ZICO"],
  "화사": ["HWASA"],
  "악뮤": ["AKMU"],
  "에픽하이": ["EPIK HIGH"],
  "잔나비": ["JANNABI"],
  "멜로망스": ["MeloMance"],
  "볼빨간사춘기": ["BOL4"],
  "백예린": ["Yerin Baek"],
  "헤이즈": ["Heize"],
  "크러쉬": ["Crush"],
  "딘": ["DEAN"],
  "이찬혁": ["Lee Chan Hyuk"],
  "이수현": ["Lee Su Hyun"],
};

// ──────────────────────────────────────────────
// Rule T1: 피처링 표기 추출
// ──────────────────────────────────────────────

/** 피처링 패턴 (대소문자 무시) */
const FEAT_PATTERNS = [
  /\(Feat\.\s*(.+?)\)/i,
  /\(feat\.\s*(.+?)\)/i,
  /\(ft\.\s*(.+?)\)/i,
  /\(featuring\s+(.+?)\)/i,
  /\s+Feat\.\s*(.+?)$/i,
];

/**
 * 곡명에서 피처링 정보를 분리한다.
 * "TICK TOCK (Feat. ZICO)" → { title: "TICK TOCK", featuring: ["ZICO"] }
 */
function extractFeaturing(title: string): { title: string; featuring: string[] } {
  let cleanTitle = title;
  const featuring: string[] = [];

  for (const pattern of FEAT_PATTERNS) {
    const match = cleanTitle.match(pattern);
    if (match) {
      // 피처링 아티스트를 쉼표로 분리
      const artists = match[1].split(/\s*[,&]\s*/);
      featuring.push(...artists.map((a) => a.trim()));
      cleanTitle = cleanTitle.replace(pattern, "").trim();
    }
  }

  return { title: cleanTitle, featuring };
}

// ──────────────────────────────────────────────
// Rule T2: 버전/에디션 표기 제거
// ──────────────────────────────────────────────

const VERSION_PATTERNS = [
  /\s*-\s*(Clean|Explicit|Deluxe|Remaster(ed)?)\s*Ver\.?/i,
  /\s*\((Clean|Explicit|Deluxe|Remaster(ed)?)\s*Ver(sion)?\.?\)/i,
  /\s*\((Original\s+)?Soundtrack\)/i,
];

function removeVersionTags(title: string): string {
  let clean = title;
  for (const pattern of VERSION_PATTERNS) {
    clean = clean.replace(pattern, "");
  }
  return clean.trim();
}

// ──────────────────────────────────────────────
// Rule T3: Prod. 등 괄호 내용 제거 (2차 검색용)
// ──────────────────────────────────────────────

const PROD_PATTERN = /\s*\((?:Prod\.?|PROD\.?).*?\)/gi;

function removeProdTags(title: string): string {
  return title.replace(PROD_PATTERN, "").trim();
}

/**
 * 괄호 안 부제/설명 제거 (feat/ft 제외)
 * "모르시나요(PROD.로코베리)" → "모르시나요"
 */
export function removeSubtitles(title: string): string {
  return title.replace(/\s*\((?!feat|ft).*?\)/gi, "").trim();
}

// ──────────────────────────────────────────────
// Rule T4: 연도 표기 제거
// ──────────────────────────────────────────────

const YEAR_PATTERN = /\s*\(?\d{4}\)?$/;

function removeYear(title: string): string {
  return title.replace(YEAR_PATTERN, "").trim();
}

// ──────────────────────────────────────────────
// Rule T5: 특수문자 정규화
// ──────────────────────────────────────────────

const SPECIAL_CHARS = /[❍★♡♥·…]+/g;

function removeSpecialChars(text: string): string {
  return text.replace(SPECIAL_CHARS, "").trim();
}

// ──────────────────────────────────────────────
// Rule A1: 한글명/영문명 병기 분리
// ──────────────────────────────────────────────

const NAME_DUAL_PATTERN = /^(.+?)\s*\((.+?)\)$/;

/**
 * 아티스트명에서 한글/영문 병기를 분리한다.
 * "김하온 (HAON)" → ["김하온", "HAON"]
 * "IVE (아이브)" → ["IVE", "아이브"]
 */
function splitDualName(name: string): string[] {
  const match = name.trim().match(NAME_DUAL_PATTERN);
  if (match) {
    return [match[1].trim(), match[2].trim()];
  }
  return [name.trim()];
}

// ──────────────────────────────────────────────
// Rule A2: 다중 아티스트 분리
// ──────────────────────────────────────────────

/**
 * 다중 아티스트를 분리한다.
 * "로제 (ROSÉ), Bruno Mars" → ["로제 (ROSÉ)", "Bruno Mars"]
 */
function splitMultipleArtists(artist: string): string[] {
  // "외" 제거
  const cleaned = artist.replace(/\s+외$/, "").trim();

  // 쉼표, &, x, × 로 분리 (단, 괄호 안의 쉼표는 무시)
  const parts: string[] = [];
  let current = "";
  let depth = 0;

  for (const char of cleaned) {
    if (char === "(") depth++;
    else if (char === ")") depth--;

    if (depth === 0 && (char === "," || char === "&")) {
      if (current.trim()) parts.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  if (current.trim()) parts.push(current.trim());

  return parts;
}

// ──────────────────────────────────────────────
// Rule A3: 아티스트명 매핑 확장
// ──────────────────────────────────────────────

/**
 * 아티스트명의 모든 가능한 변형을 반환한다.
 * 매핑 테이블 + 한글/영문 분리 결과를 모두 포함.
 */
function expandArtistNames(names: string[]): string[] {
  const expanded = new Set<string>();

  for (const name of names) {
    expanded.add(name);

    // 매핑 테이블에서 추가 이름 검색
    const mapped = ARTIST_NAME_MAP[name];
    if (mapped) {
      mapped.forEach((n) => expanded.add(n));
    }

    // 역방향 매핑도 확인 (영문 → 한글)
    for (const [korean, englishNames] of Object.entries(ARTIST_NAME_MAP)) {
      if (englishNames.some((en) => en.toLowerCase() === name.toLowerCase())) {
        expanded.add(korean);
        englishNames.forEach((n) => expanded.add(n));
      }
    }
  }

  return Array.from(expanded);
}

// ──────────────────────────────────────────────
// 메인 정제 함수
// ──────────────────────────────────────────────

/**
 * 멜론 곡 정보를 검색에 최적화된 형태로 정제한다.
 *
 * @example
 * normalizeSong({
 *   title: "TICK TOCK (Feat. ZICO) (Prod. by ZICO, Crush)",
 *   artist: "김하온 (HAON)",
 *   album: "TRAVEL"
 * })
 * // → {
 * //   cleanTitle: "TICK TOCK",
 * //   originalTitle: "TICK TOCK (Feat. ZICO) (Prod. by ZICO, Crush)",
 * //   artistNames: ["김하온", "HAON"],
 * //   featuringArtists: ["ZICO"],
 * //   album: "TRAVEL"
 * // }
 */
export function normalizeSong(song: Song): NormalizedSong {
  let title = song.title;

  // T5: 특수문자 제거
  title = removeSpecialChars(title);

  // T1: 피처링 분리
  const { title: titleNoFeat, featuring } = extractFeaturing(title);
  title = titleNoFeat;

  // T2: 버전 표기 제거
  title = removeVersionTags(title);

  // T3: Prod. 태그 제거
  title = removeProdTags(title);

  // T4: 연도 제거
  title = removeYear(title);

  // 최종 정리 (다중 공백 제거)
  title = title.replace(/\s+/g, " ").trim();

  // 아티스트 처리
  // A2: 다중 아티스트 분리
  const rawArtists = splitMultipleArtists(song.artist);

  // A1: 각 아티스트의 한글/영문 분리
  const splitNames = rawArtists.flatMap(splitDualName);

  // A3: 매핑 테이블로 확장
  const allArtistNames = expandArtistNames(splitNames);

  // 피처링 아티스트도 한글/영문 분리 + 매핑 확장
  const featSplit = featuring.flatMap(splitDualName);
  const allFeaturing = expandArtistNames(featSplit);

  return {
    cleanTitle: title,
    originalTitle: song.title,
    artistNames: allArtistNames,
    featuringArtists: allFeaturing,
    album: song.album,
  };
}

// ──────────────────────────────────────────────
// 검색 쿼리 생성
// ──────────────────────────────────────────────

export interface SearchStrategy {
  step: number;
  query: string;
  description: string;
}

/**
 * 다단계 검색 쿼리를 생성한다.
 * Step 1~4까지 순차적으로 시도하여 매칭률을 높인다.
 */
export function generateSearchStrategies(song: NormalizedSong): SearchStrategy[] {
  // 영문 이름 우선, 없으면 첫 번째 이름 사용
  const primaryArtist = song.artistNames[0] || "";
  const englishArtist = song.artistNames.find((n) => /^[a-zA-Z\s\-'.]+$/.test(n)) || primaryArtist;

  const strategies: SearchStrategy[] = [
    {
      step: 1,
      query: `${song.cleanTitle} ${englishArtist}`,
      description: "곡명 + 영문 아티스트",
    },
    {
      step: 2,
      query: `${song.cleanTitle} ${primaryArtist}`,
      description: "곡명 + 한글 아티스트",
    },
    {
      step: 3,
      query: removeSubtitles(song.cleanTitle),
      description: "곡명만 (괄호 제거)",
    },
    {
      step: 4,
      query: `track:"${song.cleanTitle}" artist:"${englishArtist}"`,
      description: "Spotify 필드 검색",
    },
  ];

  // 중복 쿼리 제거
  const seen = new Set<string>();
  return strategies.filter((s) => {
    const key = s.query.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ──────────────────────────────────────────────
// 유사도 계산
// ──────────────────────────────────────────────

/**
 * 레벤슈타인 거리 기반 문자열 유사도 (0~1)
 * 1에 가까울수록 유사함
 */
export function stringSimilarity(a: string, b: string): number {
  const s1 = a.toLowerCase().trim();
  const s2 = b.toLowerCase().trim();

  if (s1 === s2) return 1;
  if (s1.length === 0 || s2.length === 0) return 0;

  const matrix: number[][] = [];

  for (let i = 0; i <= s1.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= s2.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= s1.length; i++) {
    for (let j = 1; j <= s2.length; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,       // 삭제
        matrix[i][j - 1] + 1,       // 삽입
        matrix[i - 1][j - 1] + cost  // 교체
      );
    }
  }

  const maxLen = Math.max(s1.length, s2.length);
  return 1 - matrix[s1.length][s2.length] / maxLen;
}
