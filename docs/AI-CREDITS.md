# AI 가이드 이용권·보존 운영

## 현재 상태

월 19,800원 Pro의 월간 지역 보고서와 AI 가이드 1크레딧 구성을 지원하는 서버 코드다. 코드와 사용 가능한 실서비스를 구분한다. 이 작업에서 AI 유료 호출, 실제 고객 대상 시험 메일, 결제나 구독 청구를 실행하지 않았다. Firebase Admin 또는 명시적인 ADC가 설정되지 않으면 저장소는 `null`이며 신규 AI 생성은 허용되지 않는다.

운영 연결은 소유자가 승인한 집노트 전용 서비스 계정 또는 Workload Identity/ADC로 설정한다. 다른 SANDA 사업의 프로젝트나 개발자 컴퓨터의 기본 Google 자격증명을 묵시적으로 사용하지 않는다. 서비스 계정 JSON의 `project_id`는 `sanda-zipnote`여야 한다.

## 권한과 사용 규칙

- 최초 체험 시작일부터 정확히 30일 동안 체험 크레딧 1개를 사용할 수 있다. Firebase Admin Auth에서 현재 UID·이메일 확인·비활성 여부를 다시 확인한다. 화면이나 고객 문서에 적힌 인증 플래그를 신뢰하지 않는다.
- 체험 권한은 Firestore 트랜잭션 안에서 `owners/{uid}`의 ticket과 해당 trial의 owner·plan·started를 대조한다. 요청 본문에서 보낸 등급·시작일·종료일로 권한을 만들지 않는다.
- 유료 권한은 서명 검증과 PG 재조회를 통과한 결제 주기의 별도 서버 기록을 사용한다. `activePaidGuideEntitlement`는 원래 결제 이벤트와 결제·주기 바인딩까지 확인한다. 예약 시 현재 paid 상태와 기간을 트랜잭션 안에서 다시 확인하므로 취소된 projection을 사용할 수 없다.
- 주기당 크레딧은 1개이며 사용하지 않은 크레딧은 다음 주기로 합산하지 않는다. 다음 결제 주기는 서버가 검증한 새로운 cycleId로 분리한다.
- 같은 요청 키와 같은 입력의 재시도는 진행 중 상태 또는 기존 보고서를 반환한다. 같은 키로 다른 입력을 보내거나 사용한 크레딧으로 다른 보고서를 요청하면 거절한다.
- 예약은 300초 동안 유지한다. 모델 호출은 예약 트랜잭션이 완료된 뒤에만 수행하며 트랜잭션 재시도 안에서 모델을 호출하지 않는다. 생성기의 210초 제한보다 긴 예약 기간을 사용한다.
- 완성 보고서 저장과 크레딧 사용 처리는 하나의 트랜잭션이다. 실패하면 일치하는 예약만 해제한다. 이전 작업의 늦은 응답이 새로운 예약을 완료·해제할 수 없다.
- 실패 또는 예약 만료가 3회 누적되면 크레딧을 소비하지 않고 추가 생성을 중단한다. 반복적인 유료 모델 호출을 운영 확인 전까지 막는다. 실패 기록에는 고정 오류 코드만 남기고 제공자 원문·이메일·토큰을 기록하지 않는다.
- 완성한 보고서는 구독 기간과 별개로 유지한다. 조회 API는 인증한 UID의 보고서만 반환하며 고객의 클라이언트가 ledger나 보고서를 직접 쓰지 못한다.

## 계정 삭제 후 재가입 방어와 개인정보

Firebase Auth 계정 삭제 후 같은 이메일로 새로운 UID를 만들더라도 365일 안에 체험 AI를 다시 예약하지 못한다. Admin Auth가 확인한 이메일을 정규화한 뒤 SHA-256 식별값을 만들고, `guide_trial_redemptions/{fingerprint}`에 처음 예약한 UID와 만료 시각을 원자적으로 기록한다. 이메일 평문은 이 문서에 저장하지 않는다.

이 해시는 **가명처리된 개인정보**이며 익명 정보로 취급하지 않는다. 최초 예약부터 365일 동안만 중복 판정에 사용한다. 재시도·생성 실패로 보관 기한을 연장하지 않는다. 만료 자료는 별도의 일일 정리 작업으로 삭제한다. 정상적인 계정의 이용 기록과 완성 보고서는 계정 유지·삭제 요청 정책을 따른다.

수신 등록 삭제는 인증 계정 삭제와 다르다. 수신 고객 문서는 사용자가 직접 삭제할 수 있으며, 인증 이메일·이용권·완성 보고서·중복 방지 정보까지 포함한 삭제 요청은 본인 확인 후 운영팀에서 처리한다. `privacy` 페이지에 항목·목적·기간·방법을 명시한다.

## 저장 경로

| 경로 | 기록 | 접근 |
| --- | --- | --- |
| `guide_credit_cycles/{sha256(uid, source, cycleId)}` | 주기·예약·완료·실패 횟수 | 서버만 읽고 쓰기 |
| `guide_reports/{uid}/items/{jobId}` | 완성한 보고서와 소유 UID | 서버가 본인 확인 후 읽기, 서버만 쓰기 |
| `guide_trial_redemptions/{sha256(verifiedEmail)}` | 가명 식별값에 연결된 UID·365일 만료 | 서버만 읽고 쓰기 |
| `guide_entitlements/{uid}/cycles/{sha256(cycleId)}` | 검증된 결제 주기 projection | 검증된 webhook/admin만 쓰기 |
| `maintenance_status/guide_redemptions` | 마지막 정리 성공 시각·정책 버전 | 서버만 읽고 쓰기 |

기존 Firestore 규칙의 기본 거부가 이 경로들에 적용된다. 공개/소유자 클라이언트 쓰기를 새로 허용하지 않는다. 서버 SDK는 관리자 권한을 사용하므로 각각의 서버 함수가 UID·실제 권한·주기와 입력을 검증한다.

## 활성화 순서

1. 소유자가 집노트 프로젝트 전용 서버 인증을 승인하여 `FIREBASE_SERVICE_ACCOUNT_JSON`에 설정하거나, 실제 Workload Identity/ADC를 구성한 뒤 `ZIPNOTE_FIREBASE_USE_ADC=true`를 설정한다. 값을 채팅이나 저장소에 붙여 넣지 않는다.
2. 32자 이상의 무작위 헤더 안전 `CRON_SECRET`을 운영 환경에 설정한다. `/api/pro/maintenance`는 정확한 Bearer 인증만 허용하며, 서버 인증이 없으면 503으로 거절한다.
3. `vercel.json`의 일일 정리 일정(UTC 18:20, 한국시간 다음 날 03:20)을 운영 배포한다. Vercel의 실제 일정 활성 상태와 인증된 수동/예약 실행을 확인한다. 플랫폼 요금제에 따라 실행 시각의 정밀도는 다를 수 있다.
4. 정리 함수가 만료 자료를 처리하고 `maintenance_status/guide_redemptions`에 서버 성공 시각을 기록하는지 확인한다. 메일 제공자 설정이나 월간 발송 활성화와 독립적인 작업이다. 한 실행에서 최대 1,000개를 정리하며 추가 backlog가 남으면 503으로 운영 확인을 요구한다.
5. 정상 실행 확인 후 `ZIPNOTE_GUIDE_RETENTION_CONFIRMED=true`를 설정한다. 이후에도 신규 AI 예약은 48시간 이내의 정리 성공 기록을 확인한다. 성공 기록이 오래되거나 인증·정리 작업에 문제가 생기면 신규 예약을 차단한다. 이미 저장된 보고서를 읽는 권한은 유지한다.
6. 모델 제공자 연결·비용 한도·실제 검증 사용자 흐름을 확인한 뒤 `ZIPNOTE_AI_ENABLED=true`를 설정한다. 유료 결제는 별도의 검증된 PG 연결과 판매 조건이 필요하다.

현재 정리 작업이 실제 가동된 것으로 단정하지 않는다. 관리자 인증이 없는 상태에서는 AI 예약 자체가 거부되어 이 가명 식별값도 생성되지 않는다. 설정과 소스만으로 연결·정기 삭제·결제·실제 발송 완료를 보고하지 않는다.

## 함수 계약

- `getLedgerAdminApp(): App | null`: 집노트 전용 Admin App. 메일·결제 어댑터에서도 공유한다.
- `getAdminLedger(): GuideLedgerStore | null`: 실제 Firestore 트랜잭션 어댑터.
- `reserveGuideCredit(store, actor, entitlement, { requestId, inputHash })`: 예약/진행 중/기존 완료 결과를 구분한다.
- `completeGuideCredit(store, reservation, payload)`: 보고서와 사용 처리를 원자적으로 저장한다.
- `releaseGuideCredit(store, reservation, reasonCode)`: 현재 작업의 실패만 처리한다.
- `getGuideCreditStatus`, `getOwnedGuide`, `listOwnedGuides`: 상태와 본인 보고서 조회.
- `purgeExpiredTrialRedemptions`: 만료 중복 방지 자료를 트랜잭션으로 정리한다. 만료 문서가 다른 요청으로 갱신되는 경합도 보호한다.

## 검증 근거

순수 정책 테스트는 날짜 경계, 이메일 확인, 조작한 기간, 동시 요청 24개, 멱등 완료, 재시도 제한, 만료 예약 fencing, 완료/크레딧 원자성, 소유자 격리, 주기 미이월, 동일 이메일 새 UID 차단, 365일 정책, 정리 gate를 확인한다. 이는 실제 관리자 IAM이나 실제 PG·모델 호출까지 검증한 결과가 아니다.

Firebase Admin 14.5.1과 AI SDK 7.1.1을 정확한 버전으로 설치했다. 공식 문서와 로컬 타입을 확인했다.

- https://firebase.google.com/support/release-notes/admin/node
- https://firebase.google.com/docs/admin/setup
- https://firebase.google.com/docs/auth/admin/manage-users
- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs
- https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing
