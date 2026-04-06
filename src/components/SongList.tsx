"use client";

import type { MatchResult } from "@/types";

interface SongListProps {
  title: string;
  titleColor: string;
  results: MatchResult[];
  isSearching: boolean;
  emptyMessage: string;
  renderBadge: (result: MatchResult) => React.ReactNode;
}

export default function SongList({
  title,
  titleColor,
  results,
  isSearching,
  emptyMessage,
  renderBadge,
}: SongListProps) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className={`text-xl font-bold flex items-center gap-2 ${titleColor}`}>
        {title} ({results.length})
      </h2>
      <ul className="bg-white/5 border border-white/10 rounded-xl max-h-[400px] overflow-y-auto divide-y divide-white/5">
        {results.length === 0 ? (
          <li className="p-4 text-center text-gray-500 text-sm">
            {isSearching ? "검색 중..." : emptyMessage}
          </li>
        ) : (
          results.map((r, idx) => (
            <li key={idx} className="p-4 flex items-center justify-between hover:bg-white/5 transition">
              <div>
                <p className="font-medium text-gray-200">{r.source.title}</p>
                <p className="text-sm text-gray-500">{r.source.artist}</p>
              </div>
              {renderBadge(r)}
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
