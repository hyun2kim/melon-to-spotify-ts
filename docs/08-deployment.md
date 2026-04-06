# 08. 배포/운영

## 배포 환경

### Vercel (권장)
- Next.js 공식 호스팅
- 무료 플랜으로 시작 가능
- 자동 배포 (GitHub 연동)
- Serverless Functions 지원 (API 라우트)
- Edge Network로 빠른 응답

### 무료 플랜 제한사항
| 항목 | 제한 |
|------|------|
| Serverless Function 실행시간 | 10초 (Hobby) |
| 월 대역폭 | 100GB |
| Serverless Function 호출 | 100,000/월 |

## 환경 변수

```env
# Spotify OAuth
SPOTIFY_CLIENT_ID=
SPOTIFY_CLIENT_SECRET=

# Google OAuth (YouTube Music)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# NextAuth
NEXTAUTH_URL=https://your-domain.vercel.app
NEXTAUTH_SECRET=            # openssl rand -base64 32

# App
NEXT_PUBLIC_APP_URL=https://your-domain.vercel.app
```

## Spotify Developer 설정

1. https://developer.spotify.com/dashboard 에서 앱 생성
2. Redirect URI 등록:
   - 개발: `http://localhost:3000/api/auth/callback/spotify`
   - 운영: `https://your-domain.vercel.app/api/auth/callback/spotify`
3. 앱이 "Development Mode"일 때:
   - **최대 25명의 사용자만 사용 가능**
   - 일반 공개하려면 Spotify에 Extension Request 제출 필요

## Google Cloud 설정

1. https://console.cloud.google.com 에서 프로젝트 생성
2. YouTube Data API v3 활성화
3. OAuth 2.0 클라이언트 ID 발급
4. Redirect URI 등록:
   - 개발: `http://localhost:3000/api/auth/callback/google`
   - 운영: `https://your-domain.vercel.app/api/auth/callback/google`

## 도메인

- 기본: `프로젝트명.vercel.app`
- 커스텀 도메인: MVP에서는 Vercel 기본 도메인 사용

## 운영 고려사항

### 성능
- 멜론 크롤링: 서버사이드에서 처리 (CORS 회피)
- 서비스 API 호출: 병렬 처리로 속도 개선 (5곡 동시 검색)
- Vercel Serverless 10초 제한 → 최대 300곡 제한 + 병렬 검색으로 대응

### 보안
- OAuth 토큰은 서버에서만 사용 (클라이언트 노출 금지)
- CSRF 보호 (NextAuth.js 내장, OAuth state 파라미터 검증)
- SSRF 방어: melon.com 도메인 화이트리스트 + DNS resolve 후 내부 IP 차단 + 리다이렉트 비허용
- Rate Limiting: 엔드포인트별 차등 적용 (`/api/melon/parse` 10회/분, `/api/spotify/search` 30회/분, `/api/playlist/create` 5회/분)
- 입력 검증: 모든 API request body를 zod 스키마로 검증
- Content-Security-Policy: Next.js 헤더에 CSP 설정 추가
- 프로덕션 에러 페이지: 커스텀 에러 페이지 사용, 스택 트레이스 노출 금지

### JWT 세션 보안
- `NEXTAUTH_SECRET`: 최소 32바이트 (`openssl rand -base64 32`)
- JWT 만료: 1시간 설정 + refresh token으로 자동 갱신
- 키 로테이션: 6개월 주기로 `NEXTAUTH_SECRET` 교체 권장

### 의존성 보안
- GitHub Dependabot 활성화: 취약점 자동 감지 및 PR 생성
- `npm audit` 주기적 실행 (배포 파이프라인에 포함 권장)

### 모니터링
- Vercel Analytics (무료)
- 에러 추적: Sentry 무료 플랜
- SSRF 시도, Rate Limit 초과 등 보안 이벤트 Sentry로 전송

## 배포 절차

```
1. GitHub 레포 생성
2. Vercel 프로젝트 연결
3. 환경 변수 설정 (Spotify + Google + NextAuth)
4. main 브랜치 push → 자동 배포
5. Spotify Developer 앱에 운영 Redirect URI 등록
6. Google Cloud에 운영 Redirect URI 등록
7. (공개 시) Spotify Extension Request 제출
```

## 확정된 결정사항

- **25명 제한 대응**: 초기에는 25명으로 운영하면서 Extension Request 병행 제출
- **커스텀 도메인**: MVP에서는 Vercel 기본 도메인 사용
- **10초 제한 대응**: 300곡 제한 + Spotify 병렬 검색(5곡 동시)으로 10초 내 처리
- **비용 발생 시점**: 월 10만 요청 초과 시. MVP 단계에서는 무료 충분
