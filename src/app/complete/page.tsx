"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

function CompletePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const targetService = searchParams.get("target") || "spotify";
  const playlistName = searchParams.get("playlistName") || "나의 플레이리스트";
  const count = searchParams.get("count") || "0";
  
  const defaultUrl = targetService === "spotify" ? "https://open.spotify.com" : "https://music.youtube.com";
  const playlistUrl = searchParams.get("playlistUrl") || defaultUrl;

  const themeColor = targetService === "spotify" ? "text-[#1db954]" : "text-[#ff0000]";
  const bgThemeColor = targetService === "spotify" ? "bg-[#1db954]" : "bg-[#ff0000]";
  const serviceName = targetService === "spotify" ? "Spotify" : "YouTube Music";

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center px-4 py-10 sm:p-6 relative overflow-hidden">
      {/* Background Gradients */}
      <div className={`absolute w-[50%] h-[50%] rounded-full opacity-20 blur-[150px] pointer-events-none ${bgThemeColor}`}></div>

      <main className="z-10 w-full max-w-lg bg-white/5 border border-white/10 p-6 sm:p-10 rounded-3xl backdrop-blur-md flex flex-col items-center text-center shadow-2xl">
        <div className={`w-24 h-24 rounded-full flex items-center justify-center mb-6 bg-white/10 ${themeColor}`}>
          <svg className="w-12 h-12" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"></path>
          </svg>
        </div>
        
        <h1 className="text-2xl sm:text-3xl font-bold mb-4">생성 완료!</h1>
        <p className="text-gray-300 text-base sm:text-lg leading-relaxed mb-8 sm:mb-10">
          &ldquo;<span className="font-bold text-white">{playlistName}</span>&rdquo;가<br/>
          {serviceName}에 성공적으로 만들어졌습니다.<br/>
          <span className={themeColor}>총 {count}곡</span>이 추가되었습니다.
        </p>

        <div className="w-full flex flex-col gap-4">
          <a
            href={playlistUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 hover:opacity-90 transition-opacity text-black ${bgThemeColor} ${targetService === 'youtube' ? 'text-white' : ''}`}
          >
            {serviceName}에서 확인하기
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
            </svg>
          </a>
          <button
            onClick={() => router.push("/")}
            className="w-full py-4 rounded-xl font-bold text-lg text-gray-300 border border-white/10 bg-white/5 hover:bg-white/10 transition-colors"
          >
            다른 플레이리스트 변환하기
          </button>
        </div>
      </main>
    </div>
  );
}

export default function CompletePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0a0a0a]"></div>}>
      <CompletePageContent />
    </Suspense>
  );
}
