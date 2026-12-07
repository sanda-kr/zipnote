# 월간 지역 리포트 이메일 워커

## 현재 상태

월간 이메일 발송 코드와 수신해지 경로를 구현했다. **기본 상태는 비활성화이며, 실제 이메일은 한 건도 보내지 않았다.** 발송 공급자 키·발신 도메인·서버 인증·예약 실행과 운영 승인이 준비되기 전에는 자동 발송이 가동된 것으로 표시하지 않는다. 공개 월간 웹 보고서와 PDF는 발송 상태와 별개로 읽을 수 있다.

`POST /api/internal/monthly-email`은 CRON_SECRET으로 인증한 운영 작업만 받는다. GET 경로 및 자동 cron 등록은 만들지 않았다. 모든 결과는 private/no-store이고 이메일 주소·인증 토큰·수신해지 서명·본문을 응답이나 로그로 내보내지 않는다. 필요 시 다음 배치를 시작할 수 있는 UID 커서는 인증된 운영 응답에만 포함한다.

## 발행과 수신 대상

`src/lib/monthly/editions.ts`에 실제 검수·발행한 고정 스냅샷만 `status: published`로 기록한다. 이메일은 **Asia/Seoul 현재 월의 최신 발행본**만 대상으로 하며 발행일이 미래이면 거절한다. `MONTHLY_EMAIL_RELEASE_MONTH`도 정확히 그 달이어야 한다. 다음 달로 넘어가면 남아 있는 이전 달 설정으로 과거호를 자동 발송하지 않는다.

작업 시작 시 서울 25개 구의 실제 원본을 로드한다. 자료가 없거나 출처 발행본이 다르면 수신자를 예약하기 전에 실패한다. 관심 지역 1~3곳의 거래량, 84㎡ 중앙값과 표본 수, 계약 기간·확인일, 웹 보고서와 PDF 링크를 한 이메일에 담는다. 실제 공개 보고서와 동일한 계산 결과를 사용하며, PDF를 첨부하거나 이메일 주소를 외부 링크에 포함하지 않는다.

계정마다 다음 조건을 모두 확인한다.

- Firebase Admin Auth 조회에서 계정이 활성 상태이고 이메일 소유가 확인되어 있다.
- Auth 이메일과 subscriber 저장 이메일이 정규화 후 일치한다. 사용자가 편집 가능한 `emailVerified` 플래그만으로 발송을 허용하지 않는다.
- 월간 수신 동의가 true이고 cadence가 monthly이며 현재 개인정보 동의 버전·시점을 확인할 수 있다.
- 관심 지역이 현재 지원하는 서울 구 코드 1~3개이고 중복이 없다.
- 해당 UID가 소유한 체험권이 유효하거나, 서버에서 검증한 결제 주기가 유효하다.

체험권은 `owners/{uid}.ticket`으로 연결된 `trials/{ticket}`의 owner와 불변 started를 확인하고 **30일**로 계산한다. 클라이언트가 제출한 종료일은 사용하지 않는다. 유료 기간은 billing의 `activePaidGuideEntitlement`와 같은 `verifiedActivePaidGrant` 검증을 공유한다. `guide_entitlements/{uid}/cycles/{sha256(cycleId)}`의 현재 상태뿐 아니라 원래 결제 주기·결제 식별자 바인딩·승인 이벤트를 확인하고 금액·통화·상점·채널·기간까지 일치해야 한다. 클라이언트 plan/paid 플래그만으로 발송하지 않는다. 현재 코드가 실제 PG 운영 연동 완료를 의미하지 않는다.

유료 발급기의 startsAt/endsAt는 billing 어댑터와 동일한 **정규화된 ISO 문자열**이다. 공유 발견 함수가 종료일이 현재 이후인 주기를 최대 12개 확인하고, 워커는 해당 주기와 결제 근거를 발송 예약 트랜잭션 안에서 다시 읽는다. 발견 이후 회수·취소되거나 정보가 불완전하면 발송하지 않는다. 결제 설정이 없으면 유료 경로는 열리지 않으며, 별도로 유효한 체험권은 기존 기준대로 판단한다.

## 운영 환경변수

아래 값은 모두 서버 환경변수이며 NEXT_PUBLIC 접두어를 사용하지 않는다. 저장소에는 실제 키를 넣지 않는다.

| 변수 | 역할 |
| --- | --- |
| `CRON_SECRET` | 공백 없는 32자 이상 예약 작업 토큰. `Authorization: Bearer …`로 전달 |
| `MONTHLY_EMAIL_ENABLED` | 정확히 `true`일 때만 작업 경로 활성화. 기본 미설정은 503 |
| `MONTHLY_EMAIL_RELEASE_MONTH` | 검수·운영 승인한 현재 발행월. 이번 구현의 자료는 `2026-12` |
| `MONTHLY_EMAIL_MODE` | 기본은 dry-run. 실제 발송에는 정확히 `live` 필요 |
| `APP_URL` | 실제 HTTPS 서비스 origin. 예: `https://zipnote-alpha.vercel.app` |
| `MONTHLY_EMAIL_FROM` | Resend에서 인증한 전용 도메인의 실제 이메일 주소. 표시 이름 없이 주소만 입력 |
| `MONTHLY_EMAIL_UNSUBSCRIBE_SECRET` | CRON_SECRET과 별도로 생성한 32자 이상 서명키 |
| `MONTHLY_EMAIL_UNSUBSCRIBE_PREVIOUS_SECRET` | 선택 항목. 키 교체 후 예전 이메일의 수신해지 링크 유지용 이전 키 |
| `RESEND_API_KEY` | 실제 발송에만 필요한 Resend 서버 키. dry-run에서는 요구하지 않음 |
| `MONTHLY_EMAIL_ONE_CLICK_READY` | DKIM이 두 수신해지 헤더를 서명하고 실제 POST 해지가 작동하는지 검증한 뒤 `true`로 설정 |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | 집노트 전용 Firebase 서버 자격 증명. 기존 AI 이용권 Admin 초기화와 공유 |
| `ZIPNOTE_FIREBASE_USE_ADC` | 명시적으로 승인한 Google 환경의 기본 자격 증명을 사용할 때만 `true`. 다른 호스트 자격 증명을 자동 채택하지 않음 |

미설정·불완전한 release/provider/admin 설정은 503으로 닫힌다. 미설정 CRON_SECRET도 503, 잘못된 Bearer는 401이다. dry-run도 실제 수신 조건을 확인하므로 release month·Admin·발신 주소·서명키 설정이 필요하다. 반면 실제 Resend 키나 발송 mode는 dry-run에 필요하지 않다.

## 실행과 배치

요청 JSON은 `{}` 또는 `{"dryRun":true,"limit":5,"cursor":null}`이다. dryRun을 생략하면 true다. 실제 전송은 요청의 `dryRun:false`와 서버의 live 설정이 모두 있어야 한다. 클라이언트가 이메일, 지역, 본문, 발행월을 임의로 지정할 수 없다.

한 호출에서 기본 5개, 최대 10개 수신 동의 계정을 검토한다. 각 계정의 소유 확인과 이용권을 조회한 뒤 발송 가능 여부를 판단한다. 한 작업은 약 40초가 지나면 다음 계정을 시작하지 않고, provider HTTP 호출은 8초 제한이다. Firestore 읽기나 호스팅 제한으로 중단되더라도 예약된 발송은 자동 재시도 대상으로 되돌리지 않는다.

응답은 checked·eligible·previewed·accepted·skipped·duplicate·cancelled·rejected·unknown, more, nextCursor를 제공한다. accepted는 **공급자가 요청을 수락했다는 뜻이며 실제 수신함 도착을 의미하지 않는다**. 이메일 본문과 주소는 반환하지 않는다. more=true이면 인증된 호출자가 nextCursor로 다음 배치를 이어간다. checked=0이거나 needs_review 응답이면 반복 실행을 멈추고 운영 상태를 확인한다. 예약 실행기는 호출 횟수와 실행 시간을 별도로 제한해야 한다.

자동 예약은 등록하지 않았다. Vercel Cron의 기본 GET 호출과 혼동하지 않도록 POST를 지원하는 운영 실행기에서 위 인증 요청을 구성해야 한다. 실제 발송을 허용하기 전에는 활성화된 dry-run의 대상 수와 제외 사유를 운영 자료와 대조한다.

## 중복 방지와 불확실한 결과

`monthly_deliveries/{sha256(month + NUL + uid)}`가 영구적인 해당 발행월의 발송 시도 경계다. Firebase Admin만 접근하며 현재 Firestore 규칙의 기본 거절로 클라이언트 읽기·쓰기는 불가능하다. 문서에는 UID·발행월·관심 지역·출처·본문 해시·공급자 ID·상태만 기록하고 이메일 주소, 본문, 토큰을 복사하지 않는다.

1. 현재 Auth를 조회하고, Firestore 트랜잭션에서 구독·체험/결제 기록과 기존 발송을 읽는다.
2. 동의·주소·기간이 앞서 준비한 이메일과 일치할 때 **외부 요청 전에 attempting 문서를 생성**한다.
3. 동의·소유·기간을 다시 확인한다. 바뀌면 cancelled로 종료한다.
4. Resend `/emails`에 한 계정의 한 주소만 전송한다. 월+UID로 만든 고정 Idempotency-Key를 전달한다.
5. 수락 응답은 accepted, 명확한 거절은 rejected, timeout·5xx·응답 이상은 unknown으로 기록한다.

attempting/accepted/unknown/rejected/cancelled 중 어떤 기록이 있어도 자동으로 다시 보내지 않는다. 공급자 수락 후 Firestore 결과 저장에 실패하거나 프로세스가 종료되면 attempting이 남으며 다음 실행은 이를 건너뛴다. 결과를 알 수 없는 상황에서 유실보다 중복 방지를 우선한다. 문제가 생긴 배치는 중단하고 needs_review로 표시한다.

Resend의 Idempotency-Key 보존은 24시간이다. 이 코드의 중복 방지는 그 기간에 의존하지 않는다. 상태 확인 없이 문서를 삭제·초기화하거나 키를 바꿔 보내는 운영 절차를 사용하지 않는다. 공급자 이벤트 조회·실제 수신 확인·운영 판단을 통한 수동 조정은 별도 절차이며 자동 재발송 기능은 제공하지 않는다. 발송 기록의 보존·삭제 작업도 아직 예약하지 않았다.

## 수신해지

이메일 본문과 List-Unsubscribe 헤더는 같은 `/email/unsubscribe?token=…` HTTPS 주소를 사용한다. 토큰은 UID와 월간 수신해지 전용 HMAC 서명만 담고 이메일·로그인 자격 증명은 담지 않는다. 수신해지 외의 계정 작업 권한은 없다. 토큰은 해당 발행월이 끝난 뒤에도 쓸 수 있도록 만료 시간을 두지 않으며, 키 교체 시 이전 키를 유지할 수 있다.

- **GET**: 서명 검증 후 확인 화면만 표시한다. DB를 조회하거나 변경하지 않는다. 이메일 보안 스캐너의 링크 방문으로 해지되지 않는다.
- **사용자 POST**: 같은 출처 확인 폼의 명시적인 버튼을 누르면 monthlyReportOptIn=false와 monthlyUpdatedAt만 변경한다.
- **One-click POST**: `List-Unsubscribe=One-Click`를 application/x-www-form-urlencoded 또는 multipart/form-data로 받는다. 서명된 URL만으로 확인하므로 쿠키·로그인·리다이렉트·추가 확인을 요구하지 않고 빈 200을 돌려준다.

삭제된 구독 문서를 다시 만들지 않으며 이미 해지된 경우에도 성공한다. 마케팅 수신 설정·인증 계정·이용권은 변경하지 않는다. 해지 이후의 예약은 차단되지만 공급자 요청이 이미 시작된 이메일은 도착할 수 있다. 월간 발송을 일시 중단해도 서명키와 Admin 설정은 유지해 기존 메일의 해지 요청을 처리해야 한다.

One-click 헤더를 구현한 사실만으로 수신함의 해지 버튼 노출을 보장할 수 없다. 운영 도메인의 유효한 DKIM 서명에 List-Unsubscribe와 List-Unsubscribe-Post가 포함되는지 실제 전달된 원문에서 확인한 뒤 ready 설정을 켠다. 이번 작업에서는 실제 메일을 전송하지 않았으므로 이 공급자 검증은 아직 수행하지 않았다.

## 검증

`tests/monthly-mail.test.ts`의 10개 테스트가 통과했다. 기본 비활성화·live 분리, KST 월 경계·미발행 차단, verified 이메일과 유효 이용권, 서명 변조·이전 키, 두 One-click form 형식, 실제 마포구 수치(69건·16.5억·11월 계약), dry-run 무변경·무발송, 동시 실행과 재시도 중복 방지, 발송 후 상태 저장 실패, 발송 직전 동의 변경을 확인한다. 새 billing 공통 검증기를 연결한 뒤 결제 테스트 18개와 함께 실행해 총 28개가 통과했다.

전송 함수는 테스트 더블을 주입했다. 새 파일 ESLint와 전체 typecheck도 통과했다. Route Handler 직접 검증에서 미설정/disabled 작업은 503, 잘못된 Bearer는 401, 서명된 수신해지 GET은 DB 없이 확인 폼을 반환하고, 잘못된 토큰의 POST는 400으로 거절했다. 실제 Resend 호출·메일 발송·운영 수신자 변경은 하지 않았다.

## 공식 문서

- Resend REST `/emails`와 `from/to/html/text/headers`: https://resend.com/docs/api-reference/emails/send-email
- Idempotency-Key와 24시간 보존: https://resend.com/docs/dashboard/emails/idempotency-keys
- 직접 관리하는 구독 목록의 해지 헤더·GET/POST: https://resend.com/docs/dashboard/emails/add-unsubscribe-to-transactional-emails
- RFC 8058의 POST 형식·쿠키 불필요·DKIM 서명 요건: https://www.rfc-editor.org/rfc/rfc8058
