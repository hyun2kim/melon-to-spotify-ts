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

## 도메인

- 기본: `프로젝트명.vercel.app`
- 커스텀 도메인: Vercel에서 무료 연결 가능

## 운영 고려사항

### 성능
- 멜론 크롤링: 서버사이드에서 처리 (CORS 회피)
- Spotify API 호출: 병렬 처리로 속도 개선
- Vercel Serverless 10초 제한 → 곡이 많으면 분할 처리 필요

### 보안
- Spotify 토큰은 서버에서만 사용 (클라이언트 노출 금지)
- CSRF 보호 (NextAuth.js 내장)
- Rate Limiting 고려 (악용 방지)

### 모니터링
- Vercel Analytics (무료)
- 에러 추적: Sentry (선택)

## 배포 절차

```
1. GitHub 레포 생성
2. Vercel 프로젝트 연결
3. 환경 변수 설정
4. main 브랜치 push → 자동 배포
5. Spotify Developer 앱에 운영 Redirect URI 등록
6. (공개 시) Spotify Extension Request 제출
```

## 논의 필요

- [ ] Spotify Extension Request 승인 전까지 25명 제한 대응 방안
- [ ] 커스텀 도메인 사용 여부
- [ ] Vercel 10초 제한 대응 (곡 수가 많을 때)
- [ ] 비용 발생 시점 예측 (트래픽 기준)
