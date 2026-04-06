"use client";

import type { TargetService } from "@/types";

interface ServiceToggleProps {
  value: TargetService;
  onChange: (service: TargetService) => void;
}

export default function ServiceToggle({ value, onChange }: ServiceToggleProps) {
  return (
    <div className="flex gap-2 sm:gap-4 mb-8 bg-white/5 p-1 rounded-2xl border border-white/10 backdrop-blur-sm w-full max-w-xs sm:max-w-none sm:w-auto">
      <button
        onClick={() => onChange("spotify")}
        className={`flex-1 sm:flex-none px-4 sm:px-6 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all text-sm sm:text-base ${
          value === "spotify"
            ? "bg-[#1db954] text-black shadow-[0_0_15px_rgba(29,185,84,0.3)]"
            : "text-gray-400 hover:text-white hover:bg-white/5"
        }`}
      >
        Spotify
      </button>
      <button
        onClick={() => onChange("youtube")}
        className={`flex-1 sm:flex-none px-4 sm:px-6 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all text-sm sm:text-base ${
          value === "youtube"
            ? "bg-[#ff0000] text-white shadow-[0_0_15px_rgba(255,0,0,0.3)]"
            : "text-gray-400 hover:text-white hover:bg-white/5"
        }`}
      >
        YouTube
      </button>
    </div>
  );
}
