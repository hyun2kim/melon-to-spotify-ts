"use client";

interface CreatePlaylistButtonProps {
  onClick: () => void;
  isCreating: boolean;
  needsAuth: boolean;
  serviceName: string;
  successCount: number;
  bgThemeColor: string;
  targetService: string;
}

export default function CreatePlaylistButton({
  onClick,
  isCreating,
  needsAuth,
  serviceName,
  successCount,
  bgThemeColor,
  targetService,
}: CreatePlaylistButtonProps) {
  return (
    <div className="pt-4 sm:pt-6 pb-6 flex flex-col items-center gap-3">
      {needsAuth && (
        <p className="text-xs sm:text-sm text-gray-500 text-center px-4">
          플레이리스트를 생성하려면 {serviceName === "YouTube Music" ? "Google" : serviceName} 로그인이 필요합니다.
        </p>
      )}
      <button
        onClick={onClick}
        disabled={isCreating}
        className={`w-full sm:w-auto px-6 sm:px-8 py-4 rounded-xl font-bold text-base sm:text-lg shadow-xl transition-transform hover:scale-105 active:scale-[0.98] text-black ${bgThemeColor}
          ${targetService === "spotify"
            ? "shadow-[0_0_20px_rgba(29,185,84,0.3)]"
            : "text-white shadow-[0_0_20px_rgba(255,0,0,0.3)]"
          }
          ${isCreating ? "opacity-80 cursor-not-allowed" : ""}
        `}
      >
        {isCreating ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            생성 중...
          </span>
        ) : needsAuth ? (
          `${serviceName === "YouTube Music" ? "Google" : serviceName} 로그인 후 생성`
        ) : (
          `${serviceName}에 플레이리스트 생성 (${successCount}곡)`
        )}
      </button>
    </div>
  );
}
