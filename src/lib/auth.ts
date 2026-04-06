/**
 * NextAuth.js 설정
 *
 * - Spotify OAuth 2.0 / Google OAuth 2.0 Provider 설정
 * - JWT 세션 방식 사용 (DB 불필요)
 * - 액세스 토큰을 세션에 포함하여 서버에서 API 호출 가능
 * - 토큰 만료 시 refresh token으로 자동 갱신
 */

import NextAuth, { NextAuthOptions } from "next-auth";
import SpotifyProvider from "next-auth/providers/spotify";
import GoogleProvider from "next-auth/providers/google";

// Spotify OAuth에 필요한 권한 (scope)
const SPOTIFY_SCOPES = [
  "playlist-modify-public",
  "playlist-modify-private",
].join(" ");

const SPOTIFY_AUTH_URL = `https://accounts.spotify.com/authorize?scope=${encodeURIComponent(SPOTIFY_SCOPES)}`;

// YouTube Data API에 필요한 Google OAuth 권한
const YOUTUBE_SCOPES = "https://www.googleapis.com/auth/youtube";

export const authOptions: NextAuthOptions = {
  providers: [
    SpotifyProvider({
      clientId: process.env.SPOTIFY_CLIENT_ID!,
      clientSecret: process.env.SPOTIFY_CLIENT_SECRET!,
      authorization: SPOTIFY_AUTH_URL,
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: `openid email profile ${YOUTUBE_SCOPES}`,
          access_type: "offline",
          prompt: "consent",
        },
      },
    }),
  ],

  // JWT 기반 세션 (DB 불필요)
  session: {
    strategy: "jwt",
    maxAge: 60 * 60, // 1시간 만료
  },

  callbacks: {
    /**
     * JWT 콜백 - 토큰에 액세스 토큰 및 refresh 토큰 저장
     * 토큰 만료 시 provider별 자동 갱신 처리
     */
    async jwt({ token, account }) {
      // 최초 로그인 시 토큰 정보 저장
      if (account) {
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.expiresAt = account.expires_at;
        token.provider = account.provider;
      }

      // 토큰이 아직 유효하면 그대로 반환
      if (Date.now() < (token.expiresAt as number) * 1000) {
        return token;
      }

      // 토큰 만료 시 provider별 갱신 시도
      if (token.provider === "google") {
        return await refreshGoogleAccessToken(token);
      }
      return await refreshSpotifyAccessToken(token);
    },

    /**
     * 세션 콜백 - 클라이언트에서 접근 가능한 세션에 필요한 정보 추가
     */
    async session({ session, token }) {
      session.accessToken = token.accessToken as string;
      session.provider = token.provider as string;
      session.error = token.error as string | undefined;
      return session;
    },
  },

  pages: {
    signIn: "/",
  },
};

/**
 * Spotify 액세스 토큰 갱신
 */
async function refreshSpotifyAccessToken(token: Record<string, unknown>) {
  try {
    const response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(
          `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
        ).toString("base64")}`,
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: token.refreshToken as string,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Spotify token refresh failed");
    }

    return {
      ...token,
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? token.refreshToken,
      expiresAt: Math.floor(Date.now() / 1000) + data.expires_in,
    };
  } catch {
    return { ...token, error: "RefreshAccessTokenError" };
  }
}

/**
 * Google 액세스 토큰 갱신
 */
async function refreshGoogleAccessToken(token: Record<string, unknown>) {
  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        grant_type: "refresh_token",
        refresh_token: token.refreshToken as string,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Google token refresh failed");
    }

    return {
      ...token,
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? token.refreshToken,
      expiresAt: Math.floor(Date.now() / 1000) + data.expires_in,
    };
  } catch {
    return { ...token, error: "RefreshAccessTokenError" };
  }
}

// NextAuth 핸들러 export
const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
