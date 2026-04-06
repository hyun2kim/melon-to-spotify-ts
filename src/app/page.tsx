"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import AuthHeader from "@/components/AuthHeader";
import ServiceToggle from "@/components/ServiceToggle";
import type { TargetService } from "@/types";

export default function Home() {
  const { data: session, status } = useSession();
  const [url, setUrl] = useState("");
  const [targetService, setTargetService] = useState<TargetService>("spotify");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  // 토큰 갱신 실패 시 자동 로그아웃
  useEffect(() => {
    if (session?.error === "RefreshAccessTokenError") {
      signOut({ callbackUrl: "/" });
    }
  }, [session?.error]);

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    setIsLoading(true);
    router.push(`/result?url=${encodeURIComponent(url)}&target=${targetService}`);
  };

  const isAuthenticated = status === "authenticated";

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center px-4 py-16 sm:p-6 relative overflow-hidden font-sans">
      {/* Background Gradients */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-[#00d26a] blur-[150px] opacity-20 pointer-events-none"></div>
      <div className={`absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full blur-[150px] opacity-20 pointer-events-none transition-colors duration-700 ${targetService === 'spotify' ? 'bg-[#1db954]' : 'bg-[#ff0000]'}`}></div>

      <AuthHeader />

      <main className="w-full max-w-3xl z-10 flex flex-col items-center mt-4 md:mt-0">
        {/* Hero Section */}
        <div className="text-center mb-10 space-y-6">
          <h1 className="text-3xl sm:text-5xl md:text-7xl font-extrabold tracking-tight">
            Playlist Transfer
          </h1>
          <p className="text-base sm:text-lg md:text-xl text-gray-400 font-medium px-2">
            멜론 플레이리스트 URL을 복사해 원하는 플랫폼으로 단숨에 이동하세요.
          </p>
        </div>

        <ServiceToggle value={targetService} onChange={setTargetService} />

        {/* 미로그인 안내 */}
        {!isAuthenticated && status !== "loading" && (
          <p className="text-sm text-gray-500 mb-4">
            플레이리스트 생성을 위해 {targetService === "spotify" ? "Spotify" : "Google"} 로그인이 필요합니다.
          </p>
        )}

        {/* Input Form Glassmorphism */}
        <form
          onSubmit={handleConvert}
          className="w-full max-w-2xl bg-white/5 border border-white/10 rounded-3xl p-2 flex flex-col md:flex-row shadow-2xl backdrop-blur-md transition-all hover:border-white/20"
        >
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={isLoading}
            placeholder="https://www.melon.com/mymusic/playlist/..."
            className="flex-1 bg-transparent border-none outline-none px-6 py-4 text-white placeholder-gray-500 text-lg md:text-base min-w-0"
            required
          />
          <button
            type="submit"
            disabled={isLoading}
            className={`mt-2 md:mt-0 font-bold text-base sm:text-lg px-6 sm:px-8 py-4 rounded-2xl transition-all transform hover:scale-105 active:scale-[0.98] flex items-center justify-center min-w-[120px] sm:min-w-[140px]
              ${isLoading ? 'opacity-80 cursor-not-allowed' : ''}
              ${targetService === 'spotify'
                ? 'bg-gradient-to-r from-[#1db954] to-[#1ed760] text-black shadow-[0_0_20px_rgba(29,185,84,0.4)]'
                : 'bg-gradient-to-r from-[#ff0000] to-[#ff4444] text-white shadow-[0_0_20px_rgba(255,0,0,0.4)]'
              }
            `}
          >
            {isLoading ? (
               <svg className="animate-spin h-6 w-6 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : "변환하기"}
          </button>
        </form>

        {/* Features / Instructions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mt-10 sm:mt-16 w-full">
          {[
            { step: "1", title: "링크 복사", desc: "멜론 앱에서 옮기고 싶은 플레이리스트의 링크를 복사하세요." },
            { step: "2", title: "주소 붙여넣기", desc: "복사한 링크를 위 입력창에 붙여넣고 변환하기를 누르세요." },
            { step: "3", title: "생성 완료", desc: "자동으로 원하시는 서비스에 플레이리스트가 생성됩니다." },
          ].map((item, idx) => (
            <div key={idx} className="bg-white/5 border border-white/10 rounded-2xl p-5 sm:p-6 flex flex-col items-center text-center space-y-3 sm:space-y-4 backdrop-blur-sm transition-colors hover:bg-white/10">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold bg-white/10
                ${targetService === 'spotify' ? 'text-[#1db954]' : 'text-[#ff0000]'}
              `}>
                {item.step}
              </div>
              <h3 className="text-xl font-semibold text-gray-200">{item.title}</h3>
              <p className="text-gray-400 text-sm leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
