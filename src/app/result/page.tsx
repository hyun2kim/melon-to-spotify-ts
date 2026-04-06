"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import { Suspense } from "react";
import type { Song, MatchResult, SpotifyTrack, YouTubeTrack } from "@/types";
import LoadingSpinner from "@/components/LoadingSpinner";
import ProgressBar from "@/components/ProgressBar";
import SongList from "@/components/SongList";
import CreatePlaylistButton from "@/components/CreatePlaylistButton";

// 배치 크기 (서버 API의 MAX_SONGS_PER_REQUEST = 5)
const BATCH_SIZE = 5;

type Phase = "melon" | "searching" | "done" | "error";

export default function ResultPage() {
  return (
    <Suspense fallback={<LoadingSpinner theme="text-[#1db954]" message="로딩 중..." />}>
      <ResultPageContent />
    </Suspense>
  );
}

function ResultPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status: authStatus } = useSession();
  const melonUrl = searchParams.get("url") || "";
  const targetService = searchParams.get("target") || "spotify";

  // 파이프라인 상태
  const [phase, setPhase] = useState<Phase>("melon");
  const [error, setError] = useState("");
  const [playlistName, setPlaylistName] = useState("");
  const [totalSongCount, setTotalSongCount] = useState(0);
  const [results, setResults] = useState<MatchResult[]>([]);
  const [searchedCount, setSearchedCount] = useState(0);

  // 플레이리스트 생성 상태
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const themeColor = targetService === "spotify" ? "text-[#1db954]" : "text-[#ff0000]";
  const bgThemeColor = targetService === "spotify" ? "bg-[#1db954]" : "bg-[#ff0000]";
  const serviceName = targetService === "spotify" ? "Spotify" : "YouTube Music";

  // 1단계: 멜론 크롤링
  const fetchMelon = useCallback(async () => {
    const res = await fetch("/api/melon", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: melonUrl }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error?.message || "멜론 플레이리스트를 불러올 수 없습니다.");
    }
    return data.data as { playlistName: string; totalCount: number; songs: Song[] };
  }, [melonUrl]);

  // 2단계: 배치 검색 (5곡씩, target에 따라 엔드포인트 분기)
  const searchBatch = useCallback(async (batch: Song[]): Promise<MatchResult[]> => {
    const endpoint = targetService === "spotify" ? "/api/spotify/search" : "/api/youtube/search";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ songs: batch }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || "검색 중 오류가 발생했습니다.");
    }
    return data.results as MatchResult[];
  }, [targetService]);

  // 전체 파이프라인 실행
  useEffect(() => {
    if (!melonUrl) {
      setError("멜론 URL이 없습니다.");
      setPhase("error");
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        // 1단계: 멜론 크롤링
        setPhase("melon");
        const melon = await fetchMelon();
        if (cancelled) return;

        setPlaylistName(melon.playlistName);
        setTotalSongCount(melon.songs.length);

        // 2단계: 배치 검색
        setPhase("searching");
        const allResults: MatchResult[] = [];

        for (let i = 0; i < melon.songs.length; i += BATCH_SIZE) {
          if (cancelled) return;
          const batch = melon.songs.slice(i, i + BATCH_SIZE);
          const batchResults = await searchBatch(batch);
          allResults.push(...batchResults);
          setResults([...allResults]);
          setSearchedCount(Math.min(i + BATCH_SIZE, melon.songs.length));
        }

        setPhase("done");
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다.");
        setPhase("error");
      }
    })();

    return () => { cancelled = true; };
  }, [melonUrl, fetchMelon, searchBatch]);

  // 3단계: 플레이리스트 생성
  const handleCreatePlaylist = async () => {
    // 미인증 → 서비스별 로그인 유도
    if (!session?.accessToken) {
      signIn(targetService === "spotify" ? "spotify" : "google");
      return;
    }

    const matchedResults = results.filter((r) => r.status === "matched" && r.matched);
    let trackIds: string[];

    if (targetService === "spotify") {
      trackIds = matchedResults
        .filter((r): r is MatchResult & { matched: SpotifyTrack } => "trackId" in r.matched!)
        .map((r) => `spotify:track:${r.matched.trackId}`);
    } else {
      trackIds = matchedResults
        .filter((r): r is MatchResult & { matched: YouTubeTrack } => "videoId" in r.matched!)
        .map((r) => r.matched.videoId);
    }

    if (trackIds.length === 0) return;

    setIsCreating(true);
    setCreateError(null);

    try {
      const res = await fetch("/api/playlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: targetService, playlistName, trackIds }),
      });
      const data = await res.json();

      if (res.status === 401) {
        signIn(targetService === "spotify" ? "spotify" : "google");
        return;
      }
      if (!res.ok || !data.success) {
        throw new Error(data.message || "플레이리스트 생성에 실패했습니다.");
      }

      router.push(
        `/complete?target=${targetService}&playlistName=${encodeURIComponent(playlistName)}&count=${trackIds.length}&playlistUrl=${encodeURIComponent(data.data.playlistUrl)}`
      );
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다.");
    } finally {
      setIsCreating(false);
    }
  };

  // --- 렌더링 ---

  // 에러 화면
  if (phase === "error") {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-6">
        <div className="bg-white/5 border border-red-500/30 rounded-2xl p-8 max-w-md text-center">
          <p className="text-red-400 text-xl font-bold mb-4">오류 발생</p>
          <p className="text-gray-300 mb-6">{error}</p>
          <button onClick={() => router.push("/")} className="px-6 py-3 rounded-xl bg-white/10 text-white hover:bg-white/20 transition">
            돌아가기
          </button>
        </div>
      </div>
    );
  }

  // 멜론 크롤링 중
  if (phase === "melon") {
    return <LoadingSpinner theme={themeColor} message="멜론 플레이리스트를 불러오는 중..." />;
  }

  // 검색 중 + 완료 (동일 레이아웃, 진행률만 다름)
  const matchedResults = results.filter((r) => r.status === "matched");
  const unmatchedResults = results.filter((r) => r.status === "unmatched");
  const successCount = matchedResults.length;
  const failCount = unmatchedResults.length;
  const isSearching = phase === "searching";
  const needsAuth = authStatus !== "authenticated";

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white px-4 sm:p-6 py-6 relative flex justify-center">
      <main className="w-full max-w-4xl mt-6 sm:mt-12 z-10 flex flex-col space-y-6 sm:space-y-8">

        {/* 헤더 */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 border-b border-white/10 pb-4 sm:pb-6">
          <h1 className="text-xl sm:text-3xl font-bold leading-snug">
            &ldquo;{playlistName}&rdquo; <span className="text-gray-400 font-light text-lg sm:text-2xl">변환 결과</span>
          </h1>
          <button onClick={() => router.push("/")} className="text-gray-400 hover:text-white active:text-white transition text-sm self-start sm:self-auto shrink-0">돌아가기</button>
        </div>

        <ProgressBar
          totalCount={totalSongCount}
          searchedCount={searchedCount}
          successCount={successCount}
          failCount={failCount}
          isSearching={isSearching}
          themeColor={themeColor}
          bgThemeColor={bgThemeColor}
        />

        {/* 곡 목록 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          <SongList
            title="매칭 성공"
            titleColor={themeColor}
            results={matchedResults}
            isSearching={isSearching}
            emptyMessage="매칭된 곡이 없습니다."
            renderBadge={(r) => (
              <span className={`text-sm font-semibold ${themeColor}`}>{Math.round(r.confidence * 100)}%</span>
            )}
          />
          <SongList
            title="매칭 실패"
            titleColor="text-red-500"
            results={unmatchedResults}
            isSearching={isSearching}
            emptyMessage="모두 매칭되었습니다!"
            renderBadge={() => (
              <span className="text-sm font-semibold text-red-500">없음</span>
            )}
          />
        </div>

        {/* 에러 메시지 */}
        {createError && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-6 py-4 rounded-xl text-center">
            {createError}
          </div>
        )}

        {/* 액션 버튼 — 검색 완료 후 + 매칭된 곡이 있을 때 */}
        {phase === "done" && successCount > 0 && (
          <CreatePlaylistButton
            onClick={handleCreatePlaylist}
            isCreating={isCreating}
            needsAuth={needsAuth}
            serviceName={serviceName}
            successCount={successCount}
            bgThemeColor={bgThemeColor}
            targetService={targetService}
          />
        )}

      </main>
    </div>
  );
}
