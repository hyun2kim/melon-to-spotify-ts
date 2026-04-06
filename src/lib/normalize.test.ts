import { describe, it, expect } from "vitest";
import {
  normalizeSong,
  removeSubtitles,
  generateSearchStrategies,
  stringSimilarity,
} from "./normalize";
import type { NormalizedSong } from "./normalize";

// ──────────────────────────────────────────────
// Helper: normalizeSong 호출 편의 함수
// ──────────────────────────────────────────────

function normalize(title: string, artist: string, album = "") {
  return normalizeSong({ title, artist, album });
}

// ============================================================
// T1: 피처링 추출 (extractFeaturing — normalizeSong 경유)
// ============================================================

describe("T1: 피처링 추출", () => {
  it("(Feat. ARTIST) 패턴을 분리한다", () => {
    const result = normalize("TICK TOCK (Feat. ZICO)", "김하온");
    expect(result.cleanTitle).toBe("TICK TOCK");
    expect(result.featuringArtists).toContain("ZICO");
  });

  it("(feat. ARTIST) 소문자 패턴도 분리한다", () => {
    const result = normalize("Lovesick Girls (feat. Zion.T)", "BLACKPINK");
    expect(result.cleanTitle).toBe("Lovesick Girls");
    expect(result.featuringArtists).toContain("Zion.T");
  });

  it("(ft. ARTIST) 패턴을 분리한다", () => {
    const result = normalize("어떻게 이별까지 사랑하겠어 (ft. 이소라)", "AKMU");
    expect(result.cleanTitle).toBe("어떻게 이별까지 사랑하겠어");
    expect(result.featuringArtists).toContain("이소라");
  });

  it("(featuring ARTIST) 패턴을 분리한다", () => {
    const result = normalize("Song (featuring Drake)", "Artist");
    expect(result.cleanTitle).toBe("Song");
    expect(result.featuringArtists).toContain("Drake");
  });

  it("피처링에 다중 아티스트가 있으면 모두 분리한다", () => {
    const result = normalize("Party (Feat. Crush, Zico)", "가수");
    expect(result.featuringArtists).toContain("Crush");
    expect(result.featuringArtists).toContain("Zico");
  });

  it("피처링에 &로 구분된 아티스트를 분리한다", () => {
    const result = normalize("Song (Feat. A & B)", "가수");
    expect(result.featuringArtists).toContain("A");
    expect(result.featuringArtists).toContain("B");
  });

  it("피처링이 없으면 featuringArtists가 빈 배열이다", () => {
    const result = normalize("Dynamite", "BTS");
    expect(result.featuringArtists).toEqual([]);
  });

  it("'Feat.' 미괄호 패턴 (곡명 끝)도 분리한다", () => {
    const result = normalize("Song Feat. Someone", "가수");
    expect(result.cleanTitle).toBe("Song");
    expect(result.featuringArtists).toContain("Someone");
  });
});

// ============================================================
// T2: 버전/에디션 제거 (removeVersionTags — normalizeSong 경유)
// ============================================================

describe("T2: 버전/에디션 제거", () => {
  it("- Clean Ver. 제거", () => {
    const result = normalize("Song - Clean Ver.", "Artist");
    expect(result.cleanTitle).toBe("Song");
  });

  it("(Explicit Version) 제거", () => {
    const result = normalize("Song (Explicit Version)", "Artist");
    expect(result.cleanTitle).toBe("Song");
  });

  it("(Deluxe Ver) 제거", () => {
    const result = normalize("Song (Deluxe Ver)", "Artist");
    expect(result.cleanTitle).toBe("Song");
  });

  it("(Remastered Ver.) 제거", () => {
    const result = normalize("Song (Remastered Ver.)", "Artist");
    expect(result.cleanTitle).toBe("Song");
  });

  it("(Original Soundtrack) 제거", () => {
    const result = normalize("Song (Original Soundtrack)", "Artist");
    expect(result.cleanTitle).toBe("Song");
  });

  it("(Soundtrack) 제거", () => {
    const result = normalize("Song (Soundtrack)", "Artist");
    expect(result.cleanTitle).toBe("Song");
  });
});

// ============================================================
// T3: Prod. 태그 제거 (removeProdTags — normalizeSong 경유)
// ============================================================

describe("T3: Prod. 태그 제거", () => {
  it("(Prod. by XXX) 제거", () => {
    const result = normalize("모르시나요 (Prod. by 로코베리)", "가수");
    expect(result.cleanTitle).toBe("모르시나요");
  });

  it("(PROD. XXX) 대문자 패턴 제거", () => {
    const result = normalize("Song (PROD. Someone)", "Artist");
    expect(result.cleanTitle).toBe("Song");
  });

  it("Feat.과 Prod.가 동시에 있을 때 둘 다 처리", () => {
    const result = normalize("TICK TOCK (Feat. ZICO) (Prod. by ZICO, Crush)", "김하온");
    expect(result.cleanTitle).toBe("TICK TOCK");
    expect(result.featuringArtists).toContain("ZICO");
  });
});

// ============================================================
// T4: 연도 제거 (removeYear — normalizeSong 경유)
// ============================================================

describe("T4: 연도 제거", () => {
  it("끝에 연도 (2024) 제거", () => {
    const result = normalize("Song (2024)", "Artist");
    expect(result.cleanTitle).toBe("Song");
  });

  it("괄호 없는 연도도 제거", () => {
    const result = normalize("Song 2023", "Artist");
    expect(result.cleanTitle).toBe("Song");
  });

  it("제목 중간의 숫자는 유지", () => {
    const result = normalize("24시간이 모자라", "선미");
    expect(result.cleanTitle).toBe("24시간이 모자라");
  });
});

// ============================================================
// T5: 특수문자 제거 (removeSpecialChars — normalizeSong 경유)
// ============================================================

describe("T5: 특수문자 제거", () => {
  it("특수 이모지 문자 제거 (❍★♡♥·…)", () => {
    const result = normalize("♡ Love Song ★", "가수");
    expect(result.cleanTitle).toBe("Love Song");
  });

  it("일반 영문/한글은 보존", () => {
    const result = normalize("Dynamite", "BTS");
    expect(result.cleanTitle).toBe("Dynamite");
  });
});

// ============================================================
// removeSubtitles (직접 export)
// ============================================================

describe("removeSubtitles", () => {
  it("괄호 안 부제를 제거한다", () => {
    expect(removeSubtitles("모르시나요(PROD.로코베리)")).toBe("모르시나요");
  });

  it("(feat ...)는 제거하지 않는다", () => {
    expect(removeSubtitles("Song (feat. Someone)")).toBe("Song (feat. Someone)");
  });

  it("(ft. ...)는 제거하지 않는다", () => {
    expect(removeSubtitles("Song (ft. Someone)")).toBe("Song (ft. Someone)");
  });

  it("일반 괄호 부제 제거", () => {
    expect(removeSubtitles("봄날 (Spring Day)")).toBe("봄날");
  });

  it("여러 괄호가 있을 때 feat 제외 나머지 제거", () => {
    expect(removeSubtitles("Song (Live ver.) (feat. A)")).toBe("Song (feat. A)");
  });
});

// ============================================================
// A1: 한글/영문 병기 분리 (splitDualName — normalizeSong 경유)
// ============================================================

describe("A1: 한글/영문 병기 분리", () => {
  it("'김하온 (HAON)' → artistNames에 '김하온'과 'HAON' 모두 포함", () => {
    const result = normalize("Song", "김하온 (HAON)");
    expect(result.artistNames).toContain("김하온");
    expect(result.artistNames).toContain("HAON");
  });

  it("'IVE (아이브)' → 영문/한글 분리", () => {
    const result = normalize("Song", "IVE (아이브)");
    expect(result.artistNames).toContain("IVE");
    expect(result.artistNames).toContain("아이브");
  });

  it("병기 없는 이름은 그대로 유지", () => {
    const result = normalize("Song", "NewJeans");
    expect(result.artistNames).toContain("NewJeans");
  });
});

// ============================================================
// A2: 다중 아티스트 분리 (splitMultipleArtists — normalizeSong 경유)
// ============================================================

describe("A2: 다중 아티스트 분리", () => {
  it("쉼표로 분리한다", () => {
    const result = normalize("Song", "로제 (ROSÉ), Bruno Mars");
    expect(result.artistNames).toContain("로제");
    expect(result.artistNames).toContain("ROSÉ");
    expect(result.artistNames).toContain("Bruno Mars");
  });

  it("&로 분리한다", () => {
    const result = normalize("Song", "Crush & Zico");
    expect(result.artistNames).toContain("Crush");
    expect(result.artistNames).toContain("Zico");
  });

  it("'외' 접미사를 제거한다", () => {
    const result = normalize("Song", "IU 외");
    expect(result.artistNames).toContain("IU");
  });

  it("괄호 안 쉼표는 분리하지 않는다", () => {
    const result = normalize("Song", "김하온 (HAON)");
    // 괄호 안의 HAON은 분리가 아닌 병기 처리
    expect(result.artistNames).toContain("김하온");
    expect(result.artistNames).toContain("HAON");
  });
});

// ============================================================
// A3: 아티스트명 매핑 확장 (expandArtistNames — normalizeSong 경유)
// ============================================================

describe("A3: 아티스트명 매핑 확장", () => {
  it("한글 → 영문 매핑", () => {
    const result = normalize("Song", "방탄소년단");
    expect(result.artistNames).toContain("방탄소년단");
    expect(result.artistNames).toContain("BTS");
  });

  it("영문 → 한글 역방향 매핑", () => {
    const result = normalize("Song", "IU");
    expect(result.artistNames).toContain("IU");
    expect(result.artistNames).toContain("아이유");
  });

  it("매핑에 여러 영문명이 있으면 모두 포함", () => {
    const result = normalize("Song", "정국");
    expect(result.artistNames).toContain("정국");
    expect(result.artistNames).toContain("Jung Kook");
    expect(result.artistNames).toContain("Jungkook");
  });

  it("매핑에 없는 아티스트는 원본만 유지", () => {
    const result = normalize("Song", "NewJeans");
    expect(result.artistNames).toContain("NewJeans");
    expect(result.artistNames).toHaveLength(1);
  });

  it("피처링 아티스트도 매핑 확장된다", () => {
    const result = normalize("Song (Feat. 지코)", "가수");
    expect(result.featuringArtists).toContain("지코");
    expect(result.featuringArtists).toContain("ZICO");
  });
});

// ============================================================
// normalizeSong: 통합 테스트
// ============================================================

describe("normalizeSong 통합", () => {
  it("문서 예시: TICK TOCK (Feat. ZICO) (Prod. by ZICO, Crush)", () => {
    const result = normalize(
      "TICK TOCK (Feat. ZICO) (Prod. by ZICO, Crush)",
      "김하온 (HAON)",
      "TRAVEL"
    );
    expect(result.cleanTitle).toBe("TICK TOCK");
    expect(result.originalTitle).toBe("TICK TOCK (Feat. ZICO) (Prod. by ZICO, Crush)");
    expect(result.artistNames).toContain("김하온");
    expect(result.artistNames).toContain("HAON");
    expect(result.featuringArtists).toContain("ZICO");
    expect(result.album).toBe("TRAVEL");
  });

  it("모든 규칙이 동시에 적용된다", () => {
    const result = normalize(
      "★ Love Song (Feat. Crush & Zico) - Clean Ver. (Prod. by XXX) 2023",
      "아이유"
    );
    expect(result.cleanTitle).toBe("Love Song");
    expect(result.featuringArtists).toContain("Crush");
    expect(result.featuringArtists).toContain("Zico");
    expect(result.artistNames).toContain("아이유");
    expect(result.artistNames).toContain("IU");
  });

  it("originalTitle은 원본을 보존한다", () => {
    const original = "♡ Song (Feat. A) (Deluxe Ver) 2024";
    const result = normalize(original, "Artist");
    expect(result.originalTitle).toBe(original);
  });

  it("다중 공백은 단일 공백으로 정리된다", () => {
    const result = normalize("Song   Title", "Artist");
    expect(result.cleanTitle).toBe("Song Title");
  });
});

// ============================================================
// generateSearchStrategies
// ============================================================

describe("generateSearchStrategies", () => {
  const song: NormalizedSong = {
    cleanTitle: "Dynamite",
    originalTitle: "Dynamite",
    artistNames: ["방탄소년단", "BTS"],
    featuringArtists: [],
    album: "BE",
  };

  it("최소 1개 이상의 전략을 반환한다", () => {
    const strategies = generateSearchStrategies(song);
    expect(strategies.length).toBeGreaterThanOrEqual(1);
  });

  it("Step 1은 곡명 + 영문 아티스트이다", () => {
    const strategies = generateSearchStrategies(song);
    const step1 = strategies.find((s) => s.step === 1);
    expect(step1).toBeDefined();
    expect(step1!.query).toBe("Dynamite BTS");
  });

  it("Step 2는 곡명 + 한글 아티스트이다", () => {
    const strategies = generateSearchStrategies(song);
    const step2 = strategies.find((s) => s.step === 2);
    expect(step2).toBeDefined();
    expect(step2!.query).toBe("Dynamite 방탄소년단");
  });

  it("Step 4는 Spotify 필드 검색이다", () => {
    const strategies = generateSearchStrategies(song);
    const step4 = strategies.find((s) => s.step === 4);
    expect(step4).toBeDefined();
    expect(step4!.query).toContain('track:"Dynamite"');
    expect(step4!.query).toContain('artist:"BTS"');
  });

  it("중복 쿼리를 제거한다", () => {
    const englishOnlySong: NormalizedSong = {
      cleanTitle: "Dynamite",
      originalTitle: "Dynamite",
      artistNames: ["BTS"],
      featuringArtists: [],
      album: "",
    };
    const strategies = generateSearchStrategies(englishOnlySong);
    const queries = strategies.map((s) => s.query.trim().toLowerCase());
    const unique = new Set(queries);
    expect(queries.length).toBe(unique.size);
  });

  it("영문 아티스트가 없으면 primaryArtist(첫 번째)를 사용한다", () => {
    const koreanSong: NormalizedSong = {
      cleanTitle: "봄날",
      originalTitle: "봄날",
      artistNames: ["방탄소년단"],
      featuringArtists: [],
      album: "",
    };
    const strategies = generateSearchStrategies(koreanSong);
    const step1 = strategies.find((s) => s.step === 1);
    expect(step1!.query).toBe("봄날 방탄소년단");
  });
});

// ============================================================
// stringSimilarity
// ============================================================

describe("stringSimilarity", () => {
  it("동일 문자열은 1.0", () => {
    expect(stringSimilarity("hello", "hello")).toBe(1);
  });

  it("대소문자 무시 — 동일하면 1.0", () => {
    expect(stringSimilarity("Hello", "hello")).toBe(1);
  });

  it("앞뒤 공백 무시", () => {
    expect(stringSimilarity("  hello  ", "hello")).toBe(1);
  });

  it("완전히 다른 문자열은 0에 가깝다", () => {
    expect(stringSimilarity("abc", "xyz")).toBeLessThan(0.5);
  });

  it("빈 문자열과 비교 시 0", () => {
    expect(stringSimilarity("hello", "")).toBe(0);
    expect(stringSimilarity("", "hello")).toBe(0);
  });

  it("양쪽 다 빈 문자열이면 1", () => {
    expect(stringSimilarity("", "")).toBe(1);
  });

  it("유사한 문자열은 높은 점수", () => {
    const score = stringSimilarity("Dynamite", "Dynamit");
    expect(score).toBeGreaterThan(0.8);
  });

  it("한글 비교도 동작한다", () => {
    const score = stringSimilarity("봄날", "봄밤");
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThan(1);
  });

  it("한 글자 차이는 높은 유사도", () => {
    const score = stringSimilarity("Butter", "Butted");
    expect(score).toBeGreaterThan(0.6);
  });
});
