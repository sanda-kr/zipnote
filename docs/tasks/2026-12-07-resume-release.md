# 2026-12-07 중단 작업 인수와 검토 배포

## 목표와 범위

사용자가 ‘사업별 정리 요청’에서 멈춘 집노트 월 19,800원 상품·디자인·30일 체험 구현의 나머지 작업을 이어 달라고 요청했다. 기존 통합 커밋 `01cdbc7`을 보존해 인수하고, 원격 브랜치/PR·실제 검토 배포·산다 옵스 인계를 완료한다. 이미 합의한 가격과 미이월 사용권을 유지한다.

신규 과금, 승인되지 않은 고객 메일, 유료 플랜 구매는 이번 인수 작업의 자동 실행 대상이 아니다. 기존 고객 데이터와 운영 원장은 변경하지 않는다.

## 완료 조건

- 기존 구현이 원격 GitHub 브랜치와 PR에 보존된다.
- Vercel 검토 배포의 Git SHA와 READY 상태, 핵심 화면/API 준비 상태를 확인한다.
- 발견된 실제 출시 차단 요인을 수정하거나 필요한 연결을 구체적으로 기록한다.
- 산다 옵스의 제품 상태·과금 및 연동 여부·판매 검증 순서가 최신 결과를 가리킨다.

## 인수 근거

- 원격 main: `cbc05d9b292b118021889f722daafecd880bbea0`.
- 기존 통합: `01cdbc7`, `codex/zipnote-proptech-redesign-20261207`. 미커밋 변경 없음.
- 기존 검증 기록: lint/typecheck/90 단위 테스트/build 및 최신 핵심 UI 16개. 이 기록을 실제 AI·메일·결제 성공으로 확대하지 않는다.
- 2026-12-07 새 조회: Vercel 현재 운영 배포는 위 main, 신규 브랜치 배포와 PR은 없음.

## 담당과 첫 행동

- root: 저장소/배포 상태 확인, 원격 보존, 실제 배포 점검, 통합 기록.
- 코드 검토: 가입·권한·AI 생성·메일·결제·프리뷰의 실제 장애 및 안전한 비활성 상태 검토. 먼저 관련 지침과 위 통합 커밋을 읽고 구체적 오류만 보고한다.
- 사업 검토: 공식 출처 기준 무료 대체재·구독 유지·원가·판매 검증을 검토한다.
- Ops 담당: 현재 전사 문서에 집노트 상품 변경과 검증 상태 연결. 다른 사업 상태는 변경하지 않는다.

## 인계 상태

- 작업 위치: `/workspace/scratch/2219944674c2/zipnote`.
- 첫 미완료 단계: 원격 브랜치 보존 및 검토 배포.
- 추가 자격/모델/유료 발송·PG 연결: 실제 설정 상태를 확인하기 전 활성화하지 않음.
- 사용량/한도: 현재 확인 가능한 제공자 잔량 없음. 짧은 단계로 진행하며 실행 ID를 기록한다.


## 재인수 2026-12-07 KST

- 사용자 재요청으로 중단 지점 인수. 기존 작업 SHA `7a32961`, 원격 main은 `cbc05d9b292b118021889f722daafecd880bbea0`로 확인.
- 현재 공유 작업 위치: `/workspace/scratch/9c3ad0b5512e/zipnote`. 이전 디렉터리는 수정하지 않음.
- root: 기존 미완료 원격 보존·PR·Vercel 검토 배포를 실제로 완료하고 산다 옵스를 갱신.
- 코드 검토 담당: 현재 코드에서 배포/가입/권한/AI/메일/결제 경로의 출시 차단 결함을 찾고, 발견한 구체적 결함만 수정·검증. 외부 설정과 활성 플래그는 변경하지 않음.
- 사업 검토 담당: 무료 대체재와 재구독·원가·실제 판매 기준을 공식 자료로 확인.
- Ops 담당: 기존 OPS-24 초안을 인수해 최신 main 기준으로 교차 링크·상태·증거를 갱신. root의 최종 배포 결과로 마감.
- 첫 행동: 로컬 통합본의 Git blob을 원격 저장소에 보존하고 기존 빌드 기록과 새 SHA를 대조. 한도 잔량 미제공, 짧은 단계로 진행.

## 재인수 코드 검토 결과

- 담당: `zipnote_release_review`. 코드 읽기 검토에서 검토 배포를 막는 확정 결함을 발견하지 못했다. `src`·환경변수·운영 설정 변경 없음. 기존 90 단위/16 핵심 UI 통과 기록은 이전 통합본의 결과이며 이번 재인수에서 재실행한 숫자가 아니다. 새 원격 설치·빌드·Preview 응답 검증은 root가 담당한다.
- 확인한 권한 경로: 가입·프로필은 Firebase가 교환한 토큰의 프로젝트/UID를 확인하며 고객 자료는 해당 UID의 Firestore 경로를 사용한다. AI 생성은 활성 플래그·Admin·유지관리 준비 상태가 모두 필요하고, 미설정 요청은 크레딧 예약 전에 실패한다. AI 크레딧은 서버 원장 트랜잭션으로 예약·성공 확정·실패 복구하며 완료 보고서 조회는 요청자의 UID 소유 경로를 따른다.
- 실제 제공 범위: 홈페이지·신청 완료·요금표는 현재 체험을 Pro 비교 기능 30일로 설명하고 AI 생성·정기 메일·실결제를 준비 중으로 구별한다. 공개 UI/상품 상수에서 이전 19,900원·7일 체험 문구를 발견하지 못했다. 결제 검증 어댑터가 실제 checkout·webhook 공개 경로 또는 PG 개통을 대신하지 않는다.
- 월간 메일은 인증된 내부 POST, 발행 승인 월·동의·인증 이메일·유효 권한·중복 원장을 확인하도록 구현되어 있다. 수신해지 GET은 설정을 변경하지 않으며 서명된 POST만 반영한다. 실제 메일 발송·고객 자료 조회·외부 설정 변경은 이 검토에서 실행하지 않았다.
- Preview 인증 제한: `email-auth.ts`와 `returning-login.ts`의 인증 링크 복귀 주소는 `APP_URL` 또는 기존 production 주소다. Preview 화면이 보여도 새 인증 경로가 본 도메인에 배포되기 전 실제 이메일 왕복 성공을 가정할 수 없다. 본 도메인의 새 경로·인증 허용 도메인·기존 UID 복귀를 연결한 다음 실제 왕복을 별도 확인한다.
- AI 출처 검사 범위: `validateGuideGrounding`은 수집된 출처 ID·공식 도메인·지역 태그와 구조를 검사한다. 검색 질의에서 부여한 지역 태그 자체가 문서의 해당 구역/단계 사실 검증은 아니다. 실제 유료 개방 전에 생성 결과의 원문 내용·지역/구역 식별·게시/확인 날짜를 대조하는 품질 검증이 필요하다. 현재 자동 생성 비활성을 유지한다.
- 다음 한 가지: root의 실제 Preview SHA/READY/핵심 응답 결과를 이 기록과 산다 옵스 OPS-24에 연결한다.

### 원격 보존 담당 분리

- Git 읽기는 가능하나 일반 Git push는 인증 미설정으로 실패. GitHub 연결의 Git blob/tree API로 보존을 이어간다.
- PDF 업로드 A: 공개 월간 PDF 목록의 앞 절반. PDF 업로드 B: 나머지 공개 PDF. 두 담당 모두 생성한 blob SHA와 경로만 기록하고 브랜치·트리는 root가 단독 갱신.
- 글꼴/메인 이미지 blob은 root가 보존. 기존 원본 PDF를 변경하지 않는다.

## Preview 500 런타임 결함 수정 (2026-12-07 KST)

- 발견: root가 `dpl_HjrPAaB4Yu1bV9oRnmjgXDXoXhKQ`의 실제 `/api/pro/pass`, `/api/pro/guide` 요청에서 500을 확인했다. CI/build 성공과 분리된 실행 시 모듈 로딩 결함이다. 로그의 `firebase-admin/.../auth → jwks-rsa/src/utils.js → jose/dist/webapi/index.js`에서 `ERR_REQUIRE_ESM`이 발생했다. 앞의 정적 코드 검토 결과만으로 실제 배포 성공을 판단하지 않는다.
- 원인 확인: Next 16.5의 기본 외부 패키지 목록에는 `firebase-admin`이 있다. 설치된 `firebase-admin 14.5.1`은 `jwks-rsa 4.1.0`을 사용하고, 이 패키지는 CommonJS `require('jose')`로 ESM-only `jose 6.2.19`를 로드한다. 로컬 Node 24.22.3에서 `--no-experimental-require-module`로 동일 오류를 재현했다. 해당 플래그는 로컬 재현 조건이며 Vercel의 실제 프로세스 플래그를 조회한 것은 아니다.
- 수정: `next.config.ts`의 `transpilePackages: ["firebase-admin"]`로 SDK와 CJS/ESM 의존 경로를 Next 서버 번들 안에서 처리한다. 예외를 삼키거나 기능을 더 비활성화하지 않았으며 SDK·보안 패키지 버전, lockfile, 운영 환경변수는 바꾸지 않았다.
- 근거: 설치본 `node_modules/next/dist/docs/app/api-reference/config/next-config-js/transpilePackages.md`와 `serverExternalPackages.md`, 공식 [번들 설정](https://nextjs.org/docs/app/api-reference/config/next-config-js/transpilePackages), [기본 외부 패키지](https://nextjs.org/docs/app/api-reference/config/next-config-js/serverExternalPackages), [Node 버전 설정과 build/runtime 차이](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), 실제 설치 패키지의 package.json과 `jwks-rsa/src/utils.js`를 확인했다.
- 회귀 검사: `scripts/verify-server-runtime.mjs`, `npm run test:runtime` 추가. 실제 빌드 산출물의 pass/guide/email-link/verify/login 다섯 API 모듈을 `require(ESM)` 비활성 Node로 로드한다. 원격 Auth·DB·AI·메일 요청은 실행하지 않는다. root가 CI build 직후 해당 명령을 연결한다.
- 검증: 원래 외부 SDK 로딩은 재현 조건에서 `ERR_REQUIRE_ESM`; 수정 후 production build와 TypeScript, 83개 정적 경로 생성 통과. 회귀 검사 다섯 모듈 통과, 수정 config/script ESLint 통과. 동일 플래그의 로컬 production server에서 `/api/pro/pass`, `/api/pro/guide`, `/api/pro/login` 모두 HTTP 200; free/비인증/AI 비활성/재로그인 비활성 응답 확인. 실제 인증·AI·메일·결제는 실행하지 않았다.
- 로컬 환경: 기존 바깥 경로 node_modules symlink 때문에 첫 Turbo 빌드가 패키지 경로를 찾지 못했다. 이미 설치된 동일 의존성을 현재 디렉터리에 복사해 해결했다. 이 변경은 Git에 포함되지 않는다. 검증용 서버는 종료했다.
- 다음 한 가지: root가 수정 SHA를 원격에 보존하고 새 Vercel Preview에서 동일 API HTTP 200과 UI 상태를 다시 확인한다. 로컬 검증을 새 Vercel 완료로 표현하지 않는다.

### 수정 배포의 실제 확인

- 원격 수정 SHA `8ca3637289f48721532ae5723120aa507efadf93`, tree `2eb911a2a0a23d11dc379389db5263b0dc394549`가 로컬 통합 tree와 일치한다.
- Vercel `dpl_Bnxw9FuwLDrScAg1KXjUFAeHWvJ7`, `https://zipnote-k9lertvao-sanda-krs-projects.vercel.app/` READY. `/api/pro/pass`, `/api/pro/guide`, `/api/pro/login` 실제 HTTP 200, private/no-store JSON 확인. 인증되지 않은 요청의 free/disabled 상태가 정상이고 외부 연동을 활성화한 것은 아니다.
- 실제 브라우저에서 수정본 홈과 가이드 진입 후 이용권 확인 중 상태가 끝나고 생성 준비 중 disabled 버튼이 표시됨을 확인했다. 해당 배포의 검증 시점 error/fatal 로그는 없었다.
- CI `47780782835` / job `146498968768`: lint·typecheck·90개 단위 테스트·10개 테이블 RLS·build·5개 모듈 회귀 검사 통과. E2E 37개 최초 성공·1개 재시도 성공. 최초 SDK 오류와 상태 선택자 충돌은 재발하지 않았으며 개발 서버 모드의 첫 실행에서 가이드 준비 상태를 5초 안에 찾지 못했다. 컴파일 지연은 가능한 원인이며 로그로 확정하지 않았다.
- CI의 E2E 실행에 `PLAYWRIGHT_USE_PRODUCTION=true`를 지정해 직전 단계에서 만든 production build로 확인한다. 앱 동작·의존성은 변경하지 않는다. 최종 CI와 Ops 저장 결과는 PR #8 및 OPS-24에 연결한다.
