# 결제 연결 준비 — 집노트 Pro

확인일: **2026-12-07 (Asia/Seoul)**. 이 문서는 준비된 코드와 실제 판매에 남은 조건을 구분한다.

## 현재 결론

**유료 판매는 아직 열리지 않았다.** Pro의 상품안은 월 **19,800원, 부가세 포함**, 관심 지역 보고서와 결제 주기당 AI 비교 가이드 1크레딧이다. `src/lib/plans.ts`의 `paidBilling: "not-open"`을 유지한다. 30일 무료 체험은 카드 등록과 자동 유료 전환이 없다. 가격표나 클라이언트의 `plan` 값은 유료 권한의 근거가 아니다.

포트원 관리자 화면은 로그인 단계에서 막혀 실제 상점·채널·계약 상태를 확인하지 못했다. 이 작업에서 store ID, channel key, API secret, webhook secret은 확보하지 않았다. 실제 운영 사업자 정보도 확인되지 않았다. 상점이나 결제 계정을 임의로 만들지 않았고, 고객에게 과금하거나 결제를 예약하지 않았다.

이번 구현은 **서명 검증 → 결제사 재조회 → 서버 주문 대조 → 원자적 이용권 발급/철회**의 서버 어댑터다. 공개 checkout, 주문 발행 API, 웹훅 HTTP route, 정기 과금 스케줄러는 만들지 않았다. 환경변수 입력만으로 가격표에 결제 버튼이 생기지 않는다.

## 구현된 파일과 책임

| 파일 | 구현 내용 |
| --- | --- |
| `src/lib/billing/contracts.ts` | 월 19,800 KRW 서버 주문, 결제 스냅샷, 이벤트·주기 원장 계약과 런타임 검증 |
| `src/lib/billing/portone.ts` | 공식 `@portone/server-sdk@0.20.4`의 `Webhook.verify`, 읽기 전용 `getPayment`, 구성 확인 |
| `src/lib/billing/reconcile.ts` | 서명 검증 후 들어온 결제를 서버 주문과 대조하고 한 트랜잭션으로 grant/revoke 처리 |
| `src/lib/billing/firestore.ts` | 기존 집노트 전용 Admin app 재사용, Firestore 원장 어댑터, `activePaidGuideEntitlement(uid)` |
| `src/lib/billing/paid-entitlement.ts` | 현재 유효한 paid projection과 원본 grant 이벤트·양방향 원장의 일치 확인 |
| `tests/billing.test.ts` | 외부 요청 없는 합성 서명·승인·중복·환불·권한 검증 |

`portone.ts`는 테스트 가능한 서버 라이브러리이며 비밀값을 매개변수로 받는다. 클라이언트 컴포넌트에서 import하지 않는다. Firestore 연결 파일에는 `server-only`가 있다. 결제 API secret과 webhook secret은 서버 환경에만 저장한다. 브라우저 전달용 설정과 섞지 않는다.

## 원장과 권한

| 경로 | 변경 규칙 |
| --- | --- |
| `billing_orders/{sha256(paymentId)}` | 향후 서버 주문 발행기가 `create`로 한 번만 작성. 결제 ID·UID·상품·금액·상점·채널·주기·결제 가능 기간을 고정 |
| `billing_events/{sha256(provider + storeId + webhookId)}` | 검증한 각 이벤트의 처리 결과를 `create`로 기록. 기존 이벤트 덮어쓰기 없음 |
| `billing_cycles/{sha256(uid + cycleId)}` | 같은 사용자·주기의 결제와 기간을 한 번만 연결 |
| `billing_payment_bindings/{sha256(paymentId)}` | 한 결제를 다른 사용자·주기에 다시 쓰지 못하도록 역방향 연결 고정 |
| `guide_entitlements/{uid}/cycles/{sha256(cycleId)}` | 기존 가이드 원장이 읽는 projection. 고정 신원·기간 유지, 상태만 `paid → revoked` 변경 |

이벤트 원장과 두 방향의 주기 연결은 추가 기록만 허용한다. 사용자에게 적용되는 상태는 projection이다. 환불 시 원본 `granted` 이벤트를 지우지 않고 새 `revoked` 이벤트를 남기며 projection만 철회한다. 모든 변경은 동일 Firestore 트랜잭션에 들어간다. 트랜잭션 실패는 이용권과 이벤트를 함께 롤백한다.

기존 Firestore 규칙에서 위 경로에 대한 클라이언트 접근은 기본 거부 상태다. 이 어댑터는 서버 Admin만 쓴다. 운영 서비스 계정의 권한과 프로젝트가 실제로 맞는지는 배포 전 확인해야 한다. 합성 테스트는 실제 Firestore IAM 또는 원격 트랜잭션 성공을 증명하지 않는다.

`activePaidGuideEntitlement(uid)`는 다음을 모두 확인한 경우에만 `{ source: "paid", cycleId, startsAt, endsAt }`를 반환한다.

- 현재 서버에 지정된 상점·채널과 일치한다.
- projection이 해당 UID 소유이고 `status=paid`, `paymentVerified=true`이다.
- 시작·종료 시각과 검증 시각이 유효하고 현재가 결제 주기 안에 있다.
- 원본 grant 이벤트가 `PAID`, 19,800원, 취소 0원, `outcome=granted`로 기록되어 있다.
- 결제와 주기의 양방향 고정 원장이 모두 같은 UID·결제 ID·기간을 가리킨다.

같은 UID에 유효한 유료 주기가 겹치면 자동으로 하나를 고르지 않고 운영 확인으로 막는다. 이 helper는 권한을 **발견**하는 용도다. AI 가이드 예약은 기존 `admin-ledger.ts`가 Firestore 트랜잭션에서 상태를 다시 확인한다. 조회 직후 환불되어도 새 예약의 최종 권한 확인에서 걸러진다.

helper는 이 어댑터가 작성한 canonical ISO 문자열의 `endsAt` 단일 필드 색인을 사용한다. 다른 이전 시스템의 Timestamp 형식 문서를 임의로 수용하지 않는다. 상점/채널 이동, 여러 PG 동시 운영, 과거 결제 데이터 이관은 별도 계획이 필요하다.

## 승인 처리 규칙

1. HTTP route를 연결할 때 **수신한 원문 그대로** `request.text()`와 필수 헤더를 넘긴다. JSON을 파싱한 뒤 다시 문자열로 만들어 검증하면 안 된다. 공식 SDK가 서명과 서명 시각을 확인한다.
2. 지원하는 거래 이벤트만 처리한다. 결제·환불·분쟁 알림에서 payment ID를 얻고 공식 SDK의 `getPayment`로 현재 결제 상태를 조회한다. 이벤트에 적힌 `Paid`만으로 이용권을 열지 않는다.
3. `storeId`, `channel.key`, 결제 ID, `version=V2`, `channel.type=LIVE`, `currency=KRW`, 총액 19,800원을 검증한다. V2 실제/테스트 여부는 존재하지 않는 `isTest` 필드를 가정하지 않고 `channel.type`으로 구분한다.
4. 같은 결제 ID로 서버가 이미 발행한 주문이 있어야 한다. `customData`, 결제창 고객 ID, 이메일, 클라이언트가 제출한 금액·기간은 권한의 근거로 쓰지 않는다.
5. 승인 시 실제 결제액도 19,800원이어야 하며 현재 상품은 할인·면세 0원만 허용한다. 결제 승인 시각이 해당 주문의 결제 가능 기간 안에 있어야 한다. 다른 할인 정책은 출시 전 별도 결정과 테스트가 필요하다.
6. 주기의 UID·시작·종료·결제 ID를 고정한 뒤 원장을 원자적으로 기록한다. 같은 이벤트 ID의 재전달은 `duplicate`, 다른 이벤트 ID로 같은 결제가 재전달되면 `already-granted`가 된다. 둘 다 새 크레딧을 주지 않는다.

월간 이용 기간은 **서버 invoice의 시작·종료**를 따른다. 웹훅 수신일에 30일을 더하거나 매월 1일에 초기화하지 않는다. 이번 어댑터는 월 주기의 28~31일 범위를 확인한다. 31일 결제 고객의 다음 달 말일 처리, 최초 결제 시각과 갱신 기준일은 아직 주문 발행기에서 결정해야 한다. `cycleId`는 invoice마다 새로 만들고 같은 invoice 재시도에는 그대로 쓴다. 같은 고객에게 기간이 겹치는 invoice를 발행하지 않는 책임도 향후 주문 발행기에 있다.

`guide_credit_cycles`를 이 결제 어댑터가 직접 새로 고치지 않는다. 검증된 entitlement를 기존 가이드 원장이 읽으면 해당 주기에 1크레딧이 생긴다. 완료본 다시 보기·동일 버전 다운로드는 크레딧을 사용하지 않으며, 실패 복원·동시 작업 제한·비이월은 기존 가이드 원장이 처리한다.

## 환불·분쟁·순서 뒤바뀜

포트원 알림과 브라우저 완료 응답의 도착 순서는 보장되지 않으므로, 최신 결제 조회를 기준으로 처리한다. 부분 환불 또는 전액 환불을 확인하면 **새 AI 사용을 중지**하고 운영 확인 상태로 둔다. 원래 주기는 보존하며 미사용 크레딧을 새로 발급하지 않는다. 고객에게 적용할 최종 부분 환불 정책 자체를 이 코드로 확정하는 것은 아니다.

환불이 먼저 도착한 결제에도 고정 연결과 철회 기록을 만든다. 이후 늦게 온 `PAID` 스냅샷으로 이용권이 살아나지 않는다. 분쟁이 해소되어도 자동 복구하지 않는다. 운영자가 원장을 검토한 뒤 별도 기록과 정책으로 해결해야 한다.

결제 완료 알림인데 조회 결과가 아직 `PAY_PENDING`이거나, 취소 알림인데 현재 조회가 취소를 보여주지 않으면 503 성격의 `PROVIDER_STATE_PENDING`을 반환한다. 성공 이벤트로 기록하지 않아 재전달 때 다시 검증할 수 있다. 실제 route는 이러한 일시 오류를 2xx로 숨기지 않아야 한다.

이미 생성된 보고서의 열람 유지와 진행 중인 AI 작업의 환불 처리 기준은 최종 상품/환불 정책에서 정한다. 현재 기존 가이드 원장은 완료된 보고서를 소유자에게 읽게 하며, 취소 즉시 이미 만들어진 파일을 지우는 기능은 추가하지 않았다.

## 배포 전에 남은 일

| 순서 | 해야 할 일 | 현재 상태 |
| --- | --- | --- |
| 1 | 운영자가 기존 포트원 계정에 로그인해 운영 사업자와 상점 소유권 확인 | 로그인 벽, 미확인 |
| 2 | 판매 주체·고객 문의 수단·정기 결제/해지/환불 조건·적용되는 사업자 고지 정리 | 실제 운영자 정보 필요 |
| 3 | 해당 상점의 실제 PG 계약, 정기 결제 지원 방식, 실연동 channel key 확인 | 미확인 |
| 4 | 서버에 API secret·webhook secret·store/channel 저장, 테스트/운영 분리 | 미설정 |
| 5 | 주문 발행·checkout·서명 웹훅 HTTP route·환불 운영 도구 연결 | 이번 범위에서는 미연결 |
| 6 | 이메일 확인, 월간 보고서 전달, AI 비용 제한과 1크레딧 원장의 운영 구성 검증 | 각 기능의 실제 운영 준비 상태와 함께 확인 |
| 7 | 테스트 PG로 실패·중복·환불 검증, Firestore 격리 환경에서 원자성·규칙 확인 | 합성 테스트만 완료 |
| 8 | 운영자가 승인한 실제 결제와 취소를 최소 건수로 검증하고 영수증·이용권·정산을 대조 | 수행하지 않음 |
| 9 | 실제 판매 준비가 끝난 뒤 결제 버튼과 paidBilling 상태를 함께 변경 | `not-open` 유지 |

서버 구성 이름은 `PORTONE_STORE_ID`, `PORTONE_CHANNEL_KEY`, `PORTONE_API_SECRET`, `PORTONE_WEBHOOK_SECRET`이다. Admin 구성은 기존 `FIREBASE_SERVICE_ACCOUNT_JSON` 또는 명시적으로 허용한 집노트 ADC 설정을 재사용한다. `readPortOneConfiguration()`이 값을 반환하는 것은 필수 입력이 있다는 뜻일 뿐, 그 키가 유효하거나 상점 계약이 승인됐다는 뜻이 아니다.

향후 HTTP route에는 본문 제한, 서버 전용 비밀값, 30초 이내 응답, 재시도 가능한 오류와 중복 성공의 구분, 처리 실패 알림, 결제사와 내부 원장의 정기 대조가 필요하다. 누락된 웹훅은 결제사 이벤트/결제 조회로 운영자가 복구해야 한다. 복구 작업에도 검증한 결제·서버 주문과 append-only 기록을 사용하며 DB에 임의의 `paid=true`를 넣지 않는다.

## 정기 결제 방식의 남은 선택

처음부터 별도의 PG 계약을 전제로 코드를 고정하지 않는다. 실제 상점이 지원하는 포트원 구독 등록 기능을 쓸지, billing key와 예약 결제를 직접 운영할지 확인해야 한다. 두 방식 모두 실제 청구를 일으킬 수 있는 API다. 현재 어댑터는 어느 방식의 청구 API도 호출하지 않는다.

판매 초기 검증은 월 결제로 한정한다. 연간 결제는 초기 결제와 두 번의 갱신을 실제로 관찰한 다음 판단한다. 30일 무료 체험 뒤 자동 청구를 원하지 않는 현재 안내를 지켜, 유료 전환 시 사용자의 명시적 구매/정기 결제 동의가 있어야 한다. 무료 체험 신청을 billing key 발급 동의로 취급하지 않는다.

기존 Pro 비교 기능의 `pass.access()`는 원본 trial의 불변 owner UID로 `activePaidGuideEntitlement()`를 조회하도록 연결됐다. 유효한 유료 주기가 확인될 때만 응답의 plan을 `pro`, 종료일을 해당 주기 종료일로 적용하며 trial 시작일이나 소유자 문서를 바꾸지 않는다. AI API의 유료 entitlement 우선 조회도 같은 helper를 사용하는 통합 대상이다. 단순한 가격 관심 응답이나 trial 문서의 클라이언트 plan 값을 유료 권한으로 올리면 안 된다.

## 검증 결과와 한계

2026-12-07 기준 아래 명령을 실행했다.

```bash
node --import tsx --test tests/billing.test.ts
npx eslint src/lib/billing tests/billing.test.ts
npx tsc --noEmit
```

테스트는 로컬에서 만든 서명을 **실제 공식 SDK**에 전달한다. 서명 누락·변조·만료, 잘못된 상점·채널·통화·금액, 테스트 결제 차단, 24개 동시 중복, 이벤트 ID 충돌, UID/주기 재사용, 부분·전액 환불, 환불 선도착, 분쟁, 결제사 지연, 원자적 롤백, 가짜 paid projection 거절을 확인한다. 실제 PG 승인, 포트원 live webhook, 원격 Firestore 쓰기, 실제 고객 결제는 확인하지 않았다.

## 공식 근거

모두 2026-12-07 확인. 코드 검증은 설치한 공식 SDK 0.20.4의 타입·구현과 함께 대조했다.

- [포트원 V2 퀵 가이드](https://developers.portone.io/opi/ko/quick-guide/payment?v=v2): 상점·채널 연결, 서버의 결제 단건 조회와 주문 금액 검증.
- [포트원 V2 웹훅 연동](https://developers.portone.io/opi/ko/integration/webhook/readme-v2?v=v2): 원문/필수 헤더, 서명 검증, 최신 결제 조회, 재전달, 응답 순서와 타임아웃.
- [공식 서버 SDK](https://github.com/portone-io/server-sdk/tree/main/javascript): `PaymentClient`와 `Webhook.verify`.
- [Webhook.verify 타입](https://portone-io.github.io/server-sdk/js/functions/Webhook.verify.html): 검증 입력과 예외.
- [PaidPayment 타입](https://portone-io.github.io/server-sdk/js/types/Payment.PaidPayment.html), [SelectedChannel 타입](https://portone-io.github.io/server-sdk/js/types/Common.SelectedChannel.html), [PaymentAmount 타입](https://portone-io.github.io/server-sdk/js/types/Payment.PaymentAmount.html): 사용한 승인·상점·채널·금액 필드.
- [V2 결제 REST API](https://developers.portone.io/api/rest-v2/payment?v=v2): 결제 조회와 상태별 데이터.
- [빌링키를 이용한 결제](https://developers.portone.io/opi/ko/integration/start/v2/billing/payment?v=v2), [예약 결제](https://developers.portone.io/opi/ko/integration/start/v2/billing/schedule?v=v2): 직접 운영하는 정기 결제 방식.
- [빌링키로 구독 등록하기](https://developers.portone.io/opi/ko/extra/subscription/billing-key?v=v2): 현재 구독 기능과 첫 청구 시점. 실제 지원 PG는 상점 계약 확인 후 선택.
