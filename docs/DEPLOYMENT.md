# 집노트 Vercel 배포

기준일: 2026-12-07

## 2026-12-07 개편 검토 배포

이번 개편은 `codex/zipnote-proptech-redesign-20261207` 브랜치에서 검토한다. 실제 사용자가 지정한 월 19,800원·월간 지역 리포트·AI 비교 가이드 1크레딧 구성이며, 현재 체험은 Pro 비교 기능 30일이다. 정식 AI 패키지의 체험 모집은 핵심 연결을 완료한 뒤 시작한다.

- 로컬 통합 검사: lint, typecheck, 90개 단위 테스트, 최종 production build(83개 정적 경로) 통과.
- 최종 변경 후 브라우저 검사: production 빌드에서 데스크톱·모바일 가입/수신변경/삭제, 연구 비교, AI 비활성·재시도, 재로그인 UI/API 경계 16개 통과. 앞선 전체 32개 시나리오도 확인했고 기존 회원 콜백의 production 환경 기대값을 수정해 재검증했다.
- 실제 Firebase 합성 가입 검사: 소유자 저장·조회, 타인·공개 조회 거절, 30일 고정·재발급 거절, 수신 변경·삭제 확인. 시험 문서와 Auth 계정 정리 완료.
- 월간 PDF 25개(각 5쪽), 기존 시장 보고서와 주간 보고서의 한글·표·페이지 구분 확인.
- Firebase 이메일 링크 공급자와 `zipnote-alpha.vercel.app` 승인 도메인 설정 완료. 실제 인증메일 왕복, AI 모델 실행, PG 승인/취소, 월간 발송은 미검증이다.

이전 설정 확인 기록의 Vercel 플랜은 Hobby이며, 이번 재인수 조회에서는 현재 요금제까지 재확인하지 않았다. 상업 운영 전에 [현행 Vercel 약관 §4](https://vercel.com/legal/terms)에 맞는 플랜인지 확인한다. Firebase Spark 이메일 링크 로그인 발송은 [하루 5통](https://firebase.google.com/docs/auth/limits)이며 공개 모집 전에 실제 프로젝트의 인증 처리량을 확보한다.

프로덕션에 `APP_URL`과 별도로 유지관리 인증키·수신해지 서명키를 설정했다. 이 설정만으로 AI·월간 메일·결제가 활성화되지는 않는다. 비밀값은 이 저장소에 보관하지 않는다. 전용 Firebase Admin, 실제 AI 사용 가능 모델/예산, PG, 발신 도메인·키 연결은 아직 필요하다. [출시 검토](LAUNCH-REVIEW.md), [이메일](MONTHLY-EMAIL.md), [결제](BILLING.md), [재로그인](RETURNING-LOGIN.md)을 따른다.

이하 기존 운영 주소·프로젝트 설정은 12월 4일 배포 기반의 기록이다. 코드 push나 검토 배포를 실제 판매 개시로 간주하지 않는다.

### 재인수 후 원격 보존과 검토 배포

- [개편 PR #8](https://github.com/sanda-kr/zipnote/pull/8)에 구현·27개 PDF·폰트·이미지 전체를 보존했다. 첫 원격 커밋은 `56833c1568f5a98bd0b312539f96ae9684881bea`다.
- 첫 Vercel 검토 배포 `dpl_HjrPAaB4Yu1bV9oRnmjgXDXoXhKQ`는 READY였고 홈·요금·월간 목록·지역 보고서·가이드 예시와 PDF를 확인했다. 390px 모바일 보고서의 가로 넘침도 없었다.
- 이 배포의 `/api/pro/pass`, `/api/pro/guide`, `/api/pro/login`에서 Firebase Admin → jwks-rsa → jose의 CommonJS/ESM 로딩 오류로 500 응답을 발견했다. 빌드 성공만으로 서버 API 검증을 대체하지 않는다.
- `transpilePackages: ["firebase-admin"]`로 해당 의존성 체인을 번들링하고, production 빌드 후 `npm run test:runtime`에서 `require(ESM)`을 비활성화한 Node로 5개 인증·권한 API 모듈을 로드한다. CI에도 같은 회귀 검사를 추가했다. 실제 배포 API 응답까지 확인한 최종 SHA·URL·CI 결과는 PR #8과 [OPS-24](https://github.com/sanda-kr/sanda-ops/blob/main/docs/tasks/OPS-24-zipnote-monthly-release.md)에 기록한다.
- 최초 원격 CI는 lint·typecheck·90개 단위 테스트·DB/RLS·build를 통과했고 E2E 38개 중 1개가 재시도 후 통과했다. 앱의 상태 메시지와 Next 개발 표시가 같은 role을 써서 생긴 선택자 충돌을 main 영역으로 한정해 수정했다.
- 수정 커밋 `8ca3637289f48721532ae5723120aa507efadf93`의 [검토 배포](https://zipnote-k9lertvao-sanda-krs-projects.vercel.app/) `dpl_Bnxw9FuwLDrScAg1KXjUFAeHWvJ7`는 READY다. 실제 `/api/pro/pass`, `/api/pro/guide`, `/api/pro/login`이 모두 HTTP 200과 의도한 free/비활성 JSON을 반환했고, 브라우저에서도 가이드의 이용권 조회가 끝나 생성 준비 중 상태가 표시됐다. 검증 시점의 해당 배포 error/fatal 로그는 없었다.
- [수정본 CI 47780782835](https://github.com/sanda-kr/zipnote/actions/runs/47780782835)는 90개 단위 테스트·10개 테이블 RLS·production build·5개 API 모듈 회귀 검사를 통과했다. E2E는 37개 최초 성공·1개 재시도 성공으로, 개발 서버 모드의 첫 실행에서 가이드 준비 상태를 5초 안에 찾지 못했다. 이후 CI E2E는 이미 빌드한 production 서버를 사용하도록 `PLAYWRIGHT_USE_PRODUCTION=true`를 지정한다. 애플리케이션 코드는 바꾸지 않으며 최종 CI 결과는 PR #8에서 확인한다.
- 운영 main은 `cbc05d9b292b118021889f722daafecd880bbea0`이며, 이 개편 검토 배포를 운영 도메인 전환으로 표현하지 않는다. 실제 AI 생성·PG·고객 메일 발송은 여전히 비활성이다.

## 배포 대상

| 항목 | 설정 |
| --- | --- |
| 서비스 주소 | https://zipnote-alpha.vercel.app |
| Vercel 팀 | `sanda-krs-projects` |
| Vercel 프로젝트 | `zipnote` |
| 프로젝트 ID | `prj_eBj1vS58VSfjOM7cFO5Wwp9xylIq` |
| GitHub | `sanda-kr/zipnote` |
| 프로덕션 브랜치 | `main` |
| Framework | Next.js |
| Root Directory | 저장소 루트 |
| Node.js | `24.x` |
| 설치 / 빌드 | `npm ci` / `npm run build` |
| 함수 리전 | 서울 `icn1` |

Vercel의 프로젝트 설정과 Git 연결을 사용한다. 설치·빌드 명령, 프레임워크와 함수 리전은 `vercel.json`에도 기록했다. 별도 GitHub Actions 배포 토큰은 사용하지 않는다. Vercel 대시보드에서 선택한 소유 팀과 프로젝트가 위 대상과 일치하는지 확인한다.

## 환경변수

프로덕션 환경에는 다음 값을 등록한다.

```dotenv
APP_URL=https://zipnote-alpha.vercel.app
```

`APP_URL`은 로그인 콜백의 기준 origin이다. 프로덕션에는 `http://localhost:3000`을 사용하지 않는다. 커스텀 도메인으로 변경하면 이 값과 Supabase Auth URL을 함께 변경하고 다시 배포한다.

현재 집노트 전용 Supabase 프로젝트는 SANDA 조직 연결을 기다리고 있으므로 다음 두 변수는 미설정 상태다.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

다른 서비스의 DB 값이나 자리표시자를 넣지 않는다. 집노트 프로젝트를 준비한 뒤 공개 URL·publishable key만 등록하고 재배포한다. 웹 앱 배포에 secret key나 service-role key는 필요하지 않다.

## 현재 공개 범위

- `/`: 주요 브리핑·관심 단지 표·리포트를 읽을 수 있는 샘플 에디션과 구독 안내.
- `/demo`: 가상 단지·가격을 사용하는 샘플 워크스페이스.
- `/market`: 서울 25개 구 실제 월별 집계. `/market/sample`: 날짜가 고정된 실자료 보관본과 PDF.
- `/login`: Supabase 연결 전에는 계정 연결 준비 중 안내.
- 회원 경로는 연결 준비 중 로그인 화면으로 이동한다.

샘플에서 변경한 관심 목록과 설정은 계정 DB에 저장되지 않는다. 서울 월간 거래 리포트는 회원 DB와 독립적으로 서울시 원본을 조회한다. 정기 메일 발송·유료 결제는 아직 활성화하지 않았다.

## 배포 확인

Vercel에서 프로덕션 배포가 `READY`가 된 뒤 다음을 확인한다.

1. 배포의 Git SHA가 의도한 `main` 커밋과 일치하는지 확인한다.
2. 서비스 주소의 `/`, `/demo`, `/login`, `/icon.svg` 응답을 확인한다.
3. 샘플의 메뉴 이동, 관심 단지 추가·삭제, 리포트 열람을 확인한다.
4. `/dashboard`와 `/auth/callback`이 설정된 서비스 주소의 로그인 준비 화면으로 이동하는지 확인한다.
5. `APP_URL` 변경 후에는 이전 빌드를 그대로 사용하지 않고 새 배포를 만든다.

기존 배포 접근 보호는 유지한다. 프로덕션 도메인과 보호된 프리뷰 주소를 구분하고, 보호된 프리뷰 확인에는 Vercel의 인증된 접근 수단을 사용한다.
