/**
 * NextAuth.js 타입 확장
 *
 * 기본 Session 타입에 Spotify accessToken, provider 등을 추가한다.
 * 이 파일이 없으면 session.accessToken 접근 시 TypeScript 에러 발생.
 */

import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session extends DefaultSession {
    accessToken?: string;
    provider?: string;
    error?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: number;
    provider?: string;
    error?: string;
  }
}
