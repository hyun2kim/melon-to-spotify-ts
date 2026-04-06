"use client";

interface ProgressBarProps {
  totalCount: number;
  searchedCount: number;
  successCount: number;
  failCount: number;
  isSearching: boolean;
  themeColor: string;
  bgThemeColor: string;
}

export default function ProgressBar({
  totalCount,
  searchedCount,
  successCount,
  failCount,
  isSearching,
  themeColor,
  bgThemeColor,
}: ProgressBarProps) {
  const progressPercent = totalCount > 0 ? Math.round((searchedCount / totalCount) * 100) : 0;

  return (
    <div className="bg-white/5 border border-white/10 p-4 sm:p-6 rounded-2xl flex flex-col gap-3 sm:gap-4 backdrop-blur-sm">
      <div className="flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-0 font-medium text-sm sm:text-base">
        <span className="text-gray-300">
          {isSearching ? `검색 중... ${searchedCount} / ${totalCount}곡` : `총 ${totalCount}곡`}
        </span>
        <span>
          성공 <span className={themeColor}>{successCount}곡</span>
          <span className="mx-2 text-gray-500">|</span>
          실패 <span className="text-red-500">{failCount}곡</span>
        </span>
      </div>
      <div className="w-full bg-white/10 rounded-full h-2.5 sm:h-3 overflow-hidden">
        <div
          className={`h-full ${bgThemeColor} rounded-full transition-all duration-500`}
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </div>
  );
}
