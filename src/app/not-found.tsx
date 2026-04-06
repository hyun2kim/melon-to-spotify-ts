import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-6">
      <div className="text-center space-y-6 max-w-md">
        <h1 className="text-8xl font-extrabold text-[#1db954]">404</h1>
        <h2 className="text-2xl font-bold text-gray-200">페이지를 찾을 수 없습니다</h2>
        <p className="text-gray-400">
          요청하신 페이지가 존재하지 않거나, 이동되었을 수 있습니다.
        </p>
        <Link
          href="/"
          className="inline-block px-8 py-4 rounded-xl bg-[#1db954] text-black font-bold hover:bg-[#1ed760] transition-colors"
        >
          홈으로 돌아가기
        </Link>
      </div>
    </div>
  );
}
