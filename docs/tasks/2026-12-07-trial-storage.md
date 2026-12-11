# 2026-12-07 이메일 등록과 1개월 체험

## 구현 목표

사용자가 이메일과 필수 개인정보 수집 동의를 제출한 뒤 실제 저장에 성공한 경우에만 Pro 체험을 연다. 카드를 받거나 자동 결제를 시작하지 않는다. 1개월은 시작 시점부터 30일로 화면과 개인정보 안내에 함께 명시한다. 기존 복구코드와 시작 시점은 보존한다.

## 확인한 기존 상태

- 전용 Firebase 프로젝트는 `sanda-zipnote`이며, 기존 Firestore 규칙은 익명 인증 사용자의 `owners`, `trials`, `signals` 생성만 허용한다.
- 기존 체험 기록에는 이메일이 없다. `signals.enabled`는 검증 가격에 대한 관심 의사이며, 마케팅 이메일 수신 동의로 해석하지 않는다.
- 공개 가능한 무작위 체험 코드 조회 응답에 이메일이나 개인정보 동의를 추가하지 않는다.
- 기존 Supabase 회원 코드는 별도 경로다. 다른 사업의 운영 데이터베이스는 사용하지 않는다.

## 저장 경로 결정과 외부 의존성

권장 경로는 같은 Firebase의 `subscribers/{uid}`에 이메일, 동의 버전, 동의 시각, 선택 동의를 저장하고 인증 소유자만 읽고 삭제하도록 제한하는 것이다. 이는 새 컬렉션에 대한 최소 규칙 추가 배포가 필요하다. 기존 허용 필드를 다른 목적으로 쓰거나 공개 쓰기 규칙으로 바꾸지 않는다.

Firebase Auth의 일반 이메일 필드도 REST API가 지원하지만, 현재 공식 API 문서는 이메일 열거 보호가 켜져 있으면 일반 사용자의 미인증 이메일 변경을 거절한다고 명시한다. 이 보호 기능을 끄거나 `displayName`, `photoUrl`에 이메일·동의 데이터를 숨기는 방법은 사용하지 않는다. 규칙 또는 관리자 연결을 실제 확인하기 전에는 이메일 저장 완료로 보고하지 않는다.

## 재시도·보안 기준

- 같은 체험 복구코드와 인증 소유자로 재시도하며 시작 시간을 재설정하지 않는다.
- 서버가 검증한 Firebase 인증을 사용하고 이메일이나 인증 토큰을 로그에 남기지 않는다.
- 이메일 저장 실패 시 체험 성공 화면이나 저장 완료 메시지를 표시하지 않는다.
- 마케팅은 별도 선택 동의이며 이번 작업에서는 메시지를 발송하지 않는다.
- 만료 시점에는 무료 열람으로 돌아가며, 상태 API와 개인정보 응답은 캐시하지 않는다.
- 개인정보 삭제 동작은 실제 저장소 삭제 응답을 확인한 뒤 완료로 표시한다.

## 공식 문서

- Firebase Auth REST: https://firebase.google.com/docs/reference/rest/auth
- Identity Platform accounts.update: https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/accounts/update
- Firestore 접근 제어와 원자적 기록: https://firebase.google.com/docs/firestore/security/rules-conditions
- Firestore 규칙 배포: https://firebase.google.com/docs/firestore/security/get-started

## 구현 상태

- 이메일·서울25구 중 최대3곳·월간 리포트 수신·마케팅 별도 동의·서버 시각을 `subscribers/{uid}`에 저장한다. 새 체험과 고객 문서 생성은 하나의 commit이다.
- refresh token은 서버에서 Google SecureToken으로 검증·갱신하며 HttpOnly/Secure/SameSite strict 쿠키로 보관한다. 쿠키 범위는 `/api/pro`다. Google 응답의 project_id는 숫자 project number일 수 있어, Google이 발급한 ID token의 프로젝트 aud/iss와 subject·만료를 대조한다.
- 기존 원본 시작일과 256비트 복구코드를 유지하며 체험은 30일로 계산한다. 같은 UID의 두 번째 trial 발급은 거절한다. 이메일 소유 확인 전 등록만으로 동일 인물 여부를 보장하지 않는다.
- `/pro` 및 홈의 공통 `ProAccess compact` 폼과 `/privacy` 안내, 수신 설정 변경·삭제를 구현했다. 수신 등록 삭제 후 인증 계정 이메일과 이용권이 유지된다는 점을 명시한다.
- 이메일 확인 링크는 reports 담당의 `/api/pro/email-link`, `/api/pro/verify`, `/auth/verify`와 연결한다. 실제 이메일 소유 확인 이후만 인증 완료를 표시하고 확인 요청 없이 자동으로 메일을 보내지 않는다.
- 월 19,800원으로 상품 문구를 정리했으며 실제 카드 등록·과금은 없다. 검증된 paid entitlement가 있을 때만 기존 이용권 조회가 Pro와 실제 결제 주기 종료일을 반환한다.
- 서버 전용 AI 크레딧, 실패 비용 제한, 중복 이메일 재가입 방지, 별도 정리 gate는 [AI-CREDITS.md](../AI-CREDITS.md)에 기록한다.

## 검증 상태

담당 파일 TypeScript·ESLint·diff 검사와 체험 정책 테스트를 통과했다. 실서비스와 분리한 크레딧 상태기에서 동시 요청·실패·소유자·만료 검증을 통과했다. Firestore 규칙은 부모 에이전트가 운영 콘솔에서 게시를 확인했다.

실제 Firebase 검증은 부모 에이전트가 `scripts/research/verify-trial.mjs --run-synthetic`로 실행하여 통과를 확인했다. 이 스크립트는 .invalid 고객 등록 1건과 임시 익명 ID 2개를 사용하여, 서버 30일 기간·동일 코드 재시도·다른 코드 재발급 거절·소유자/공개/list 권한·수신 정보 수정·삭제·로그아웃을 확인했다. 메일은 보내지 않았으며 수신 고객 문서와 임시 Auth ID는 finally에서 삭제했다. 최초 시도는 응답 시간 경계에서 timeout이 있었고, 요청 제한을60초로 늘린 두 번째 시도에서 모든 검증을 통과했다. 부모 에이전트는 운영 콘솔에서 두 시도의 시험 metadata6건 및 늦게 생성된 시험 subscriber1건을 모두 식별해 삭제하고 subscribers가 비어 있음을 확인했다. 총 임시 Auth ID3건은 스크립트에서 삭제했다. 실제 고객 자료를 시험 정리에 사용하지 않았다.

## 기존 계정 재로그인 추가

별도 `/auth/login`, `/api/pro/login` 및 `/api/pro/login/complete`는 이미 이메일 확인을 마친 기존 Firebase UID로만 돌아온다. 같은 UID의 고객 refresh cookie와 최대14일 서버 계정 cookie를 함께 발급해 비교 viewer와 AI·수신설정 API가 같은 계정을 사용한다. 원래 trial 시작·복구코드는 변경하지 않는다. Admin·HMAC 비밀값·일일 정리 작업의 실제 준비 전에는 API와 UI 모두 준비 중으로 닫힌다. 요청 제한·보존·활성화 조건과 검증은 [RETURNING-LOGIN.md](../RETURNING-LOGIN.md)에 기록했다. 실제 로그인 이메일을 도구로 발송하지 않았다.

브라우저 폼 검증은 root의 통합 Playwright 흐름에 포함한다. source 및 순수 테스트만으로 실제 이메일 수신·관리자 SDK 연결·AI 생성·PG 수납·월간 발송까지 성공했다고 간주하지 않는다.
