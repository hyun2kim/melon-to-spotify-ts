# Melon to Spotify - 서비스 기획 총괄

## 서비스 한 줄 소개

멜론 플레이리스트 URL을 입력하면 Spotify 또는 YouTube Music 플레이리스트로 자동 변환해주는 웹 서비스

## 설계 방침

- **MVP**: 멜론 → Spotify / YouTube Music (단방향)
- **v2 확장**: Spotify ↔ YouTube Music 양방향 변환 추가
- 양방향을 염두에 두고 소스/목적지를 인터페이스로 분리하여 설계한다
- 멜론은 공식 API가 없으므로 소스(From)로만 사용 가능, 목적지(To)로는 불가
- 별도 회원가입/로그인 없이 OAuth 인증만으로 동작 (DB 미사용)

## 지원 변환 방향

| From → To | MVP | v2 |
|-----------|-----|-----|
| 멜론 → Spotify | O | O |
| 멜론 → YouTube Music | O | O |
| Spotify → YouTube Music | - | O |
| YouTube Music → Spotify | - | O |

## 기획 문서 목록

| 순서 | 문서 | 파일 | 상태 |
|---:|------|------|------|
| 1 | 타겟 사용자 | [01-target-user.md](./01-target-user.md) | DONE |
| 2 | 핵심 기능 정의 | [02-features.md](./02-features.md) | DONE |
| 3 | 사용자 플로우 | [03-user-flow.md](./03-user-flow.md) | DONE |
| 4 | 화면 설계 | [04-screens.md](./04-screens.md) | DONE |
| 5 | API 설계 | [05-api-design.md](./05-api-design.md) | DONE |
| 6 | 데이터 구조 | [06-data-structure.md](./06-data-structure.md) | DONE |
| 7 | 예외 처리 | [07-error-handling.md](./07-error-handling.md) | DONE |
| 8 | 배포/운영 | [08-deployment.md](./08-deployment.md) | DONE |
| 9 | 문자열 정제 규칙 | [09-string-normalization.md](./09-string-normalization.md) | CRITICAL |
| 10 | 비동기 배치 아키텍처 | [10-batch-architecture.md](./10-batch-architecture.md) | CRITICAL |
| 11 | 수동 매칭 기능 | [11-manual-matching.md](./11-manual-matching.md) | CRITICAL |

## 기술 스택

- **프레임워크**: Next.js 14 (App Router)
- **언어**: TypeScript
- **스타일링**: Tailwind CSS
- **인증**: NextAuth.js (Spotify OAuth, Google OAuth)
- **크롤링**: Cheerio
- **API**: Spotify Web API, ytmusicapi
- **배포**: Vercel
