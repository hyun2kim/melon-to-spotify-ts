"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Error Boundary]", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-6">
      <div className="bg-white/5 border border-red-500/30 rounded-2xl p-8 max-w-md w-full text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-full bg-red-500/10 flex items-center justify-center">
          <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
          </svg>
        </div>
        <div>
          <h2 className="text-xl font-bold text-red-400 mb-2">문제가 발생했습니다</h2>
          <p className="text-gray-400 text-sm">
            {error.message || "알 수 없는 오류가 발생했습니다."}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={reset}
            className="px-6 py-3 rounded-xl bg-white/10 text-white hover:bg-white/20 transition font-medium"
          >
            다시 시도
          </button>
          <a
            href="/"
            className="px-6 py-3 rounded-xl bg-[#1db954] text-black font-medium hover:bg-[#1ed760] transition"
          >
            홈으로 이동
          </a>
        </div>
      </div>
    </div>
  );
}
