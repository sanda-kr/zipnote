# 집노트 연결·배포 가이드

## 1. 실행 환경

Node.js 24, npm, Git을 준비한다. 로컬 Supabase 전체 스택을 실행하려면 Docker도 필요하다. 웹 샘플 확인이나 PGlite DB 검증에는 Docker가 필요하지 않다.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

## 2. Supabase 프로젝트

집노트 전용 프로젝트를 SANDA의 선택한 조직에 준비한다. 다른 서비스의 DB를 재사용하지 않는다. 프로젝트 생성 비용은 해당 조직의 플랜·한도를 확인한다.

`supabase/migrations/`의 SQL만 새 프로젝트에 적용한다. `seed.sql`은 가상 로컬 자료이므로 운영 프로젝트에는 적용하지 않는다. CLI 명령은 설치된 3.5 버전의 `--help`와 [DB 설계 문서](DATABASE.md)를 기준으로 확인한다.

Supabase CLI 3.x는 DB 명령이 로컬을 기본 대상으로 한다. hosted DB를 변경할 때는 선택한 remote를 명시해야 하며, 자동 실행은 해당 변경의 승인을 확보한 뒤 사용한다. [공식 변경 안내](https://supabase.com/changelog/supabase-cli-v3)

## 3. 환경변수

| 변수 | 용도 | 노출 범위 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 전용 프로젝트 API URL | 공개 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 공개용 클라이언트 키 | 공개, DB RLS가 접근 통제 |
| `APP_URL` | 로그인 콜백을 만드는 앱 기준 주소 | 서버 |

실제 키는 `.env.local` 또는 배포 환경의 변수 관리 기능에 저장한다. `.env.local`은 Git에서 제외한다. `SUPABASE_SECRET_KEY`나 legacy `service_role`을 `NEXT_PUBLIC_` 변수에 넣지 않는다.

## 4. Auth URL과 이메일

로컬에서는 Supabase Auth URL Configuration에 다음 주소를 등록한다.

- Site URL: `http://localhost:3000`
- Redirect URL: `http://localhost:3000/auth/callback`

배포 시에는 실제 HTTPS 도메인을 사용하고 `APP_URL`과 Site URL, Redirect URL을 일치시킨다. 와일드카드로 모든 도메인을 허용하지 않는다. 프리뷰 로그인을 제공할 경우 프리뷰 URL도 제한된 범위로 설정한다.

매직 링크는 요청한 브라우저에서 열어야 PKCE 검증 쿠키와 연결된다. 쿠키가 없는 다른 브라우저나 만료된 링크는 다시 로그인하도록 안내한다.

로그인 메일의 실제 수신, 발송 제한, 스팸 분류와 SMTP 연결은 프로젝트에서 확인한다. 정기 리포트 발송은 Auth 이메일과 별도로 구현해야 한다.

## 5. 원천 데이터 적재

앱은 가상 단지를 실제 회원 목록에 섞지 않는다. 운영자가 출처·사용 권한을 확인한 다음 지역과 실제 단지 목록을 먼저 등록한다. 이후 공개 이벤트와 보고서를 작성한다.

실제 이벤트는 다음 정보를 남긴다.

- 연결 단지 또는 지역.
- 거래·정책·정비사업·정정 분류.
- 실제 원문 링크와 공개·최초 수집 시점.
- 해당되는 경우 계약일.
- 검수 상태와 실제 발행 시각.

사용자에게 보여주는 본문은 확인한 사실·해석·추가 확인 사항을 구분한다. 데이터가 없을 때 가상 값으로 채우지 않는다.

## 6. 웹 배포

Vercel 등 Next.js Node 런타임을 지원하는 환경에 저장소를 연결할 수 있다. 루트 디렉터리는 저장소 루트, 설치는 `npm ci`, 빌드는 `npm run build`, 런타임은 Node.js 24로 맞춘다.

정적 export는 사용하지 않는다. 인증 쿠키·서버 액션·회원별 보고서에 서버 런타임이 필요하다. 배포 전에 실제 도메인으로 `APP_URL`과 Supabase 인증 URL을 설정한다.

집노트의 실제 Vercel 프로젝트·프로덕션 주소·환경변수 구성은 [배포 문서](DEPLOYMENT.md)에 기록한다. 배포별 성공 여부는 Vercel의 상태와 해당 커밋으로 확인한다.

## 7. 연결 후 확인

1. 샘플 화면에 가상 데이터 표시가 보이는지 확인한다.
2. 실제 이메일로 로그인한 뒤 다른 사용자의 자료가 보이지 않는지 확인한다.
3. 관심 단지를 추가·삭제하고 새로고침 후 저장 결과를 확인한다.
4. 개인 보고서와 draft·미래 발행 자료의 접근 제한을 확인한다.
5. 알림 설정을 저장하고 재접속 후 값을 확인한다.
6. 연결 오류 시 가짜 가격이나 정상 갱신 메시지가 표시되지 않는지 확인한다.
