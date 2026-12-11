# 기존 이메일 계정 재로그인

2026-12-07 구현. 현재 Admin 인증과 운영 키가 없으므로 기본 disabled이며 화면에서도 준비 중이다. 이 문서는 메일의 실제 발송 또는 관리자 IAM 연결을 검증했다는 의미가 아니다.

## 계정과 세션

- `/auth/verify`는 등록한 익명 UID에 이메일을 연결한다. `/auth/login`은 이미 이메일 소유를 확인한 기존 UID에 다시 로그인한다. 두 흐름을 섞거나 계정 생성·자동 병합으로 대체하지 않는다.
- `/api/pro/login`은 동일한 안내만 반환한다. Next `after()`에서 Admin `getUserByEmail`로 현재 존재·활성·verified 상태를 확인한 주소에만 Firebase 로그인 링크를 요청한다. 없는 계정, disabled, 미확인 주소, 제공자 실패 여부를 응답 본문·상태·발송 대기 시간으로 구별하지 않는다.
- 256비트 무작위 요청 쿠키는 HttpOnly, `/api/pro/login`, SameSite strict, 15분이다. 요청 문서에는 난수와 이메일의 HMAC, 기존 UID, 유효기간만 기록한다. 이메일과 IP 원문, 이메일 action code를 로그나 요청 문서에 보관하지 않는다.
- 요청 쿠키와 독립적으로 생성한256비트 mailbox proof는 이메일 링크에만 전달한다. 브라우저 요청 응답·쿠키에는 포함하지 않으며, 서버 문서에는 도메인을 분리한 HMAC만 저장한다. callback은 이 proof를 상수시간 비교로 먼저 확인한 후에만 UID·pending 상태·Auth 조회·OOB 제공자 호출로 진행한다. 따라서 임의 OOB 코드와 요청 쿠키로 계정 존재 여부를 탐색할 수 없다. 페이지는 OOB 코드와 proof를 메모리에만 두고 주소에서 즉시 제거한다.
- callback은 같은 브라우저의 요청 쿠키와 입력한 이메일을 대조하고, Firestore transaction으로 1회 사용을 확정한다. 코드 입력 실패·네트워크 오류에도 같은 요청을 다시 인증하지 않는다. 사용자는 새 링크를 요청한다.
- Firebase 로그인 결과가 예상한 기존 UID인지, `isNewUser`가 true가 아닌지, 실제 Admin ID-token 검증의 UID·이메일·verified 값이 같은지, 인증 시각이 최근 5분인지 확인한다. 새 UID 결과에는 세션을 발급하지 않으며 signup fallback이 없다.
- 성공 시 동일 UID의 refresh token을 기존 `/api/pro` HttpOnly 쿠키로, Firebase가 발급한 최대14일 계정 세션을 `/` HttpOnly 쿠키로 함께 설정한다. `/api/pro/guide`, 설정·수신삭제, 이메일 확인은 기존 `customerSession`과 `customerIdentity` 경로를 그대로 사용한다.
- `viewer()`는 Firebase 계정 세션의 서명·취소·현재 계정 상태를 확인하고 UID의 원래 trial 또는 검증된 paid entitlement를 읽는다. 새 trial이나 복구코드를 발급하지 않는다. `/api/pro/pass`도 복구코드가 없을 때 인증 UID의 기존 이용권을 읽는다.
- 로그아웃은 두 인증 쿠키와 복구코드 쿠키·요청 쿠키를 지운다. 계정 삭제/모든 기기 토큰 취소와는 다르다. 기존 복구코드 데이터와 시작 시각은 유지한다.
- 서버 페이지 세션은 최대14일이며 만료 시 이메일 로그인이 다시 필요할 수 있다. 고객 API refresh 세션은 기존의 별도 수명을 유지한다. 고객 설정용 refresh token을 페이지 쿠키로 넓혀 노출하지 않는다.

## 요청 제한과 보존

`customer_login_limits`와 `customer_login_requests`는 클라이언트 규칙상 기본 거절이다. Admin transaction만 기록한다.

- 이메일: 60초 간격, rolling24시간5회.
- 신뢰된 Vercel IP: 시간당10회, rolling24시간30회.
- 전체 서비스: 시간당30회, rolling24시간100회. Firebase 자체 제한도 별도로 적용된다.
- 이메일과 IP 키는 전용 `ZIPNOTE_LOGIN_HMAC_SECRET`으로 HMAC한다. Vercel에서는 관리되는 `x-vercel-forwarded-for`의 단일 유효 IP만 신뢰한다. 로컬에서는 임의 전달 헤더를 무시하고 공통 bucket을 쓴다.
- 일회 요청은15분, rate 기록은 마지막 요청부터2일 후 만료한다. 만료 시각 이후 일일 `/api/pro/maintenance`가 삭제한다. 정리 완료 시각이48시간 이상 오래되면 새로운 로그인 요청을 차단한다. 메일 작업이나 AI 활성화 여부와 무관하게 정리된다.
- rate 숫자는 요청 수 기준이므로 이메일 계정 존재 여부와 무관하다. quota 초과 시도는 새로운 요청을 발급하지 않는다. 운영자는 실제 트래픽과 Firebase 발송 한도 안에서 숫자를 변경할 수 있다.

## 활성화 전 확인

1. 집노트 프로젝트의 승인된 Admin 자격 증명 또는 명시적 ADC/WIF 연결을 제공한다. 다른 사업 자격 증명은 사용하지 않는다.
2. Firebase 이메일 링크 로그인과 실제 HTTPS `APP_URL`의 승인 도메인을 확인한다. 브라우저 쿠키 때문에 로그인은 동일한 production origin에서 요청·완료해야 한다.
3. 별도32자 이상 base64url HMAC 비밀값과 `CRON_SECRET`을 서버 환경변수에 설정한다.
4. production 일일 cron과 `/api/pro/maintenance`의 정상 실행을 확인한다. 그다음 `ZIPNOTE_LOGIN_RETENTION_CONFIRMED=true`, `ZIPNOTE_LOGIN_ENABLED=true`로 설정한다.
5. 운영자가 소유한 이메일로 기존 UID·세션·유료 이용권을 확인하는 승인된 검증을 한다. 이번 구현 중에는 실제 로그인 이메일을 도구로 보내지 않았다.

## 검증

순수 정책 및 로그인 흐름 테스트는 동일 UID의 API/page 세션, 미확인·disabled·변경 UID 거절, 새 UID 거절, 잘못된 토큰·오래된 인증 거절, 제공자 실패 시 fallback 부재, HMAC 분리, 신뢰 IP, 요청 제한·만료를 확인한다. 실제 Firebase Admin와 이메일 수신 검증은 연결 이후 별도 확인이 필요하다.

공식 근거:
- https://firebase.google.com/docs/auth/admin/manage-cookies
- https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/accounts/signInWithEmailLink
- https://vercel.com/docs/headers/request-headers
