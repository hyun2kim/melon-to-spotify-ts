"use client";

import { useSession, signIn, signOut } from "next-auth/react";

export default function AuthHeader() {
  const { data: session, status } = useSession();

  return (
    <div className="fixed top-0 left-0 right-0 z-50 flex justify-end items-center p-3 sm:p-4">
      {status === "loading" ? (
        <div className="w-8 h-8 rounded-full bg-white/10 animate-pulse" />
      ) : status === "authenticated" ? (
        <div className="flex items-center gap-2 sm:gap-3 bg-white/5 border border-white/10 rounded-full px-3 sm:px-4 py-2 backdrop-blur-sm max-w-[70vw]">
          <div className="w-2 h-2 rounded-full bg-[#1db954] shrink-0" />
          <span className="text-xs sm:text-sm text-gray-300 truncate">
            {session?.user?.name || "Spotify 연결됨"}
          </span>
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            className="text-xs sm:text-sm text-gray-500 hover:text-white active:text-white transition ml-1 sm:ml-2 shrink-0"
          >
            로그아웃
          </button>
        </div>
      ) : (
        <button
          onClick={() => signIn("spotify")}
          className="flex items-center gap-2 bg-[#1db954] text-black font-bold px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm hover:bg-[#1ed760] active:bg-[#19a34a] transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
          </svg>
          <span className="hidden xs:inline">Spotify</span> 로그인
        </button>
      )}
    </div>
  );
}
