"use client";

interface LoadingSpinnerProps {
  theme: string;
  message: string;
}

export default function LoadingSpinner({ theme, message }: LoadingSpinnerProps) {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-6">
      <svg
        className={`animate-spin h-12 w-12 ${theme}`}
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        />
      </svg>
      <p className="mt-6 text-xl font-medium text-gray-300">{message}</p>
    </div>
  );
}
