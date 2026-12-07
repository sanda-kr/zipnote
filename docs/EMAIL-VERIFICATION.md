# 기존 체험 계정의 이메일 소유 확인

## 구현 범위
새 Firebase UID를 만들거나 기존 trial/owner/customer 기록을 합치지 않는다. 현재 HttpOnly 고객 세션을 Google Secure Token API에서 갱신한 다음, `accounts:signInWithEmailLink`에 **현재 `idToken`을 반드시 포함**하여 기존 anonymous UID에 이메일 링크 방식을 연결한다. 반환된 refresh token을 다시 Google에서 검증하고, 기존 UID와 동일하며 Firebase Auth lookup의 이메일·`emailVerified`가 등록 주소와 일치하는 경우에만 성공한다.

등록 폼에 이메일을 적은 것만으로 소유가 확인되지 않는다. `subscribers.emailVerified`는 Firebase token email 일치 규칙으로만 true가 될 수 있고, 크레딧·유료 권한 판단은 이 문서 필드를 신뢰하지 않고 Firebase Auth를 다시 확인해야 한다.

## 엔드포인트와 화면
- `POST /api/pro/email-link`, JSON `{}`: 현재 세션의 subscriber에 저장된 주소만 사용한다. 요청 바디의 임의 수신자·리다이렉트 주소를 받지 않는다. 사용자가 버튼을 누를 때만 Firebase가 메일을 보낸다.
- `GET /api/pro/verify`: Google Auth의 실제 상태와 subscriber 주소 일치를 읽는다. 세션이 없으면 `{verified:false, email:null, requiresRegistration:true}`.
- `POST /api/pro/verify`, JSON `{email, oobCode}`: 같은 브라우저의 기존 세션과 등록 이메일을 검증하고 UID를 연결한다. 다른 UID 생성·로그인·계정 병합으로 우회하지 않는다.
- `/auth/verify`: URL의 단기 코드는 메모리에만 둔 뒤 주소창에서 제거한다. 이메일은 URL에서 받지 않고 기존 세션의 등록 주소 또는 사용자의 입력을 받는다. `no-referrer`, `noindex`를 적용한다.
- 쿠키는 기존 정책대로 HttpOnly, HTTPS Secure, SameSite strict, `/api/pro` 경로다. 인증 링크를 다른 기기에서 열면 기존 계정을 증명할 수 없으므로 원래 브라우저로 안내한다.

모든 인증 응답은 `private, no-store`다. POST는 동일 출처 JSON 요청만 허용한다. 인증 코드·ID token·refresh token을 로그나 응답 본문에 노출하지 않는다. 기존에 인증한 이메일과 새 등록 주소가 다르면 자동 변경하지 않는다.

## 발송 시도 제한
`emailLinkRequests/{uid}`는 이메일 사본 없이 `requestedAt`, `windowStartedAt`, `attempts`만 보관한다. 해당 UID의 subscriber가 있어야 요청할 수 있고, **60초 간격·첫 요청부터 24시간에 최대 5회**를 Firestore 규칙이 강제한다. 서버는 updateTime 전제조건으로 경쟁 요청을 차단한다. delete/list/public read는 허용하지 않는다. 설정 오류로 전송에 실패한 요청도 시도 횟수에 포함한다.

이는 집노트 API 흐름의 제한이며 Firebase의 프로젝트별 전송 한도·남용 방지·이메일 열거 보호를 대체하지 않는다. 열거 보호를 끄거나 기존 이메일 존재 여부를 조회하지 않는다. 모든 잘못된/이미 사용된/다른 계정 연결 오류는 같은 일반 오류로 표시한다.

## 운영 전 필요한 Firebase 설정
1. [집노트 Authentication 공급자](https://console.firebase.google.com/project/sanda-zipnote/authentication/providers)에서 **Email/Password**와 **Email link (passwordless sign-in)**를 활성화한다. Firebase 공식 지침상 둘 다 필요하다.
2. [Authentication 설정](https://console.firebase.google.com/project/sanda-zipnote/authentication/settings)의 Authorized domains에 실제 서비스 호스트 `zipnote-alpha.vercel.app`와 사용하는 커스텀 도메인을 등록한다. `APP_URL`은 HTTPS 서비스 origin과 일치해야 한다. 운영 프로젝트에 localhost를 추가할 필요는 없다. 이메일 열거 보호는 유지한다.
3. 기본 Firebase Hosting의 이메일 액션 처리기를 유지한다. 서버는 `continueUrl = https://zipnote-alpha.vercel.app/auth/verify`와 `canHandleCodeInApp:true`를 지정하며, 사용자에게 돌아오는 이메일 링크를 `/auth/verify`에서 완료한다. `linkDomain`을 생략하면 기본 `sanda-zipnote.firebaseapp.com`이 사용된다. 종료된 `dynamicLinkDomain`은 설정하지 않는다. **Templates의 전역 Custom action URL을 이 signIn 전용 페이지로 바꾸지 않는다**. 공식 문서상 그 설정은 모든 이메일 템플릿에 적용되므로 비밀번호 재설정 등 다른 동작을 깨뜨릴 수 있다.
4. `pilot/firestore.rules` 전체(구독자 verified 조건 + emailLinkRequests 시도 제한)를 해당 집노트 프로젝트에 배포한다. 규칙이 없으면 발송 예약이 거부되어 실패한다.
5. 사용자가 직접 승인한 실제 이메일로 링크 도착 → 같은 브라우저에서 완료 → UID 불변 → Auth verified → 기존 trial 만료일/관심지역 불변을 운영 검증한다. 이 구현 작업에서는 실제 이메일을 발송하지 않았다.

이메일 링크 공급자가 비활성화되었거나 도메인·한도가 막힌 경우 성공으로 표시하지 않고 503/429로 종료한다. 주소를 옮겨 새 계정에 무료 쿠폰을 발급하는 fallback은 없다. 수신정보 삭제와 Firebase 인증계정 삭제는 별도이며, 기존 이용권과 재발급 방지 기록을 임의로 초기화하지 않는다.

## 공식 근거
- Firebase Web 이메일 링크 인증, 계정 연결, 같은 기기 제한, URL 이메일 전달 금지: https://firebase.google.com/docs/auth/web/email-link-auth
- `sendOobCode` 요청과 기본 Firebase Hosting linkDomain: https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/accounts/sendOobCode
- `signInWithEmailLink`의 `idToken`을 통한 기존 사용자 연결: https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/accounts/signInWithEmailLink
- 현재 인증 사용자 lookup: https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/accounts/lookup
- 이메일 열거 보호 유지: https://docs.cloud.google.com/identity-platform/docs/admin/email-enumeration-protection
- Custom action URL은 모든 템플릿에 적용됨: https://firebase.google.com/docs/auth/custom-email-handler

## 검증
`tests/email-auth-policy.test.ts` 3개가 통과했다. 등록 이메일/코드 경계, UID/이메일/verified 불일치 거절, 60초 및 24시간·5회 경계, 손상된 시도 기록을 확인한다. Route Handler를 직접 호출해 비로그인 GET이 verified:false, 교차 출처 POST가403, 세션 없는 POST가401이며 메일이 전송되지 않음을 확인했다. 해당 새 TS/TSX ESLint도 통과했다. 인증 공급자 성공 경로는 실제 메일 전송 없이 구현·정적 검증했으며 공급자 설정과 사용자의 실제 링크 완료는 운영 확인이 필요하다.
