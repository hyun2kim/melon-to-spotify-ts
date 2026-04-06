"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ko" className="dark">
      <body className="bg-[#0a0a0a] text-[#ededed] min-h-screen font-sans antialiased">
        <div className="min-h-screen flex flex-col items-center justify-center p-6">
          <div className="bg-white/5 border border-red-500/30 rounded-2xl p-8 max-w-md w-full text-center space-y-6">
            <div className="w-16 h-16 mx-auto rounded-full bg-red-500/10 flex items-center justify-center">
              <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-red-400 mb-2">심각한 오류가 발생했습니다</h2>
              <p className="text-gray-400 text-sm">
                앱을 불러오는 중 문제가 생겼습니다.
                {error.digest && (
                  <span className="block mt-2 text-gray-600 text-xs">
                    오류 코드: {error.digest}
                  </span>
                )}
              </p>
            </div>
            <button
              onClick={reset}
              className="px-6 py-3 rounded-xl bg-[#1db954] text-black font-medium hover:bg-[#1ed760] transition"
            >
              앱 다시 로드
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
