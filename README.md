# 집노트 · ZIPNOTE

**관심 있는 집과 동네의 변화를 읽다.**

집노트는 관심 단지의 공개 거래, 정책·공고와 변화 이력을 정리하는 부동산 리서치 서비스다. 현재 저장소는 사업 기획을 바탕으로 만든 **Next.js + Supabase 초기 앱**이다.

**서비스 주소:** [zipnote-alpha.vercel.app](https://zipnote-alpha.vercel.app) · [샘플 둘러보기](https://zipnote-alpha.vercel.app/demo)

![집노트 샘플 대시보드 — 모든 단지·거래 정보는 가상 예시](docs/screenshots/dashboard.png)

[첫 화면](docs/screenshots/home.png) · [모바일 화면](docs/screenshots/mobile.png)

## 현재 범위

- 편집형 샘플 첫 지면과 반응형 브리핑 워크스페이스.
- 이메일 매직 링크 로그인과 서버에서 확인하는 회원 화면.
- 관심 단지 검색·보유/후보 필터·정렬·추가·삭제, 비교와 브리핑·리포트 열람.
- 관찰 목적·알림 설정 저장, 리포트 피드백 저장.
- 10개 테이블, 사용자별 RLS, 발행된 공개 자료와 개인 보고서의 접근 분리.
- 무료 초기 계정과 서버 전용 구독 상태. 유료 결제는 활성화하지 않았다.
- 자동 빌드·타입·린트·인증 입력·DB 권한·브라우저 흐름 검증.

[서울 아파트 실거래 리포트](https://zipnote-alpha.vercel.app/market)는 서울시 공개 원본에서 25개 자치구의 직전 두 계약월을 집계한다. [마포구 샘플 PDF](https://zipnote-alpha.vercel.app/reports/mapo-2026-11.pdf)와 [수집·재생성 방법](docs/PUBLIC-DATA.md)을 제공한다. 개별 단지 DB 적재, 정책 검수·발행, 정기 리포트 이메일 발송, PG 결제는 후속 구현 대상이다. Supabase 프로젝트 연결과 원천 자료 적재가 없으면 실제 회원 화면은 빈 상태를 보여주며, 가상 자료를 실제 자료처럼 대체하지 않는다.

## 빠르게 실행

Node.js 24 LTS와 npm을 권장한다.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

`http://localhost:3000`에서 첫 화면, `/demo`에서 샘플 경험을 볼 수 있다. Supabase 환경변수를 비워 두어도 두 화면은 동작한다. 샘플 단지·거래·공고·가격은 가상이다.

## 실제 Supabase 연결

1. **집노트 전용 Supabase 프로젝트**를 준비한다. 실제 사업에 사용할 조직과 프로젝트를 확인한다.
2. `supabase/migrations/`의 SQL을 해당 프로젝트에 적용한다. 로컬 seed는 운영 프로젝트에 실행하지 않는다.
3. `.env.local`을 설정한다.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
APP_URL=http://localhost:3000
```

4. Supabase Auth의 URL Configuration에 앱의 Site URL과 `/auth/callback` 리다이렉트 URL을 등록한다.
5. 이메일 링크를 요청한 **같은 브라우저**에서 링크를 열어 로그인한다. 이 구현은 PKCE를 사용한다.
6. 원천과 권한을 확인한 실제 단지 목록을 적재한 뒤 관심 목록을 이용한다.

배포 환경의 `APP_URL`은 명시적인 HTTPS origin이어야 한다. 웹 앱에는 서비스 역할 키나 secret key가 필요하지 않다. 기본 Auth 메일의 발송 제한과 실제 수신 여부는 프로젝트 연결 후 확인하고, 운영용 SMTP는 별도로 구성한다.

자세한 절차와 CLI 3.x 명령은 [연결 가이드](docs/SETUP.md), 스키마와 로컬 seed는 [DB 설계](docs/DATABASE.md)를 참고한다.

## 주요 경로

| 경로 | 내용 | 접근 |
| --- | --- | --- |
| `/` | 샘플 에디션과 구독 안내 | 공개 |
| `/market`, `/market/sample` | 서울시 실거래 월간 리포트와 날짜가 고정된 실제 자료 보관본 | 공개 |
| `/demo` | 가상 데이터 기반 샘플 워크스페이스 | 공개 |
| `/login` | 이메일 로그인 | 공개 |
| `/auth/callback` | 로그인 코드 교환 | 공개 엔드포인트, 코드 검증 |
| `/dashboard` | 나의 브리핑 | 로그인 필요 |
| `/watchlist` | 관심 단지와 비교 | 로그인 필요 |
| `/reports` | 공개·본인 리포트 | 로그인 필요 |
| `/reports/[slug]` | 리포트 상세와 피드백 | 로그인 필요 및 RLS |
| `/settings` | 목적·알림 설정 | 로그인 필요 |

## 개발 명령

```bash
npm run lint
npm run typecheck
npm test
npm run test:db
npm run build
npx playwright install chromium
npm run test:e2e
```

`test:db`는 PGlite의 실제 PostgreSQL 엔진에 최소 Auth 인터페이스를 준비한 뒤 migration과 RLS SQL을 실행한다. 호스팅된 Supabase Auth·REST 연동 시험을 대체하지 않는다. 실제 로컬 Supabase가 있으면 `supabase/tests/rls.sql`도 실행할 수 있다.

Playwright는 기본적으로 브라우저를 설치해서 사용한다. 기존 Chromium을 쓰는 환경에서는 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`로 경로를 지정할 수 있다.

## 구조

| 경로 | 역할 |
| --- | --- |
| `src/app` | 공개 페이지, 회원 화면, 인증 콜백 |
| `src/components` | 대시보드·관심 목록·보고서·설정 UI |
| `src/lib/supabase` | SSR·브라우저 클라이언트와 세션 갱신 |
| `src/lib/actions` | 인증된 서버 변경 작업 |
| `src/lib/data.ts` | 실제 데이터 조회와 화면 모델 변환 |
| `src/lib/demo-data.ts` | 샘플 화면 전용 가상 자료 |
| `supabase` | DB 설정, migration, 로컬 seed, RLS 검증 |
| `docs` | 기획서, 제품 결정, 구현 상태, 연결 가이드 |

## 제품 문서

- [사업·제품 기획서](docs/PRODUCT-PLAN.md)
- [디자인 리서치와 개편 기준](docs/DESIGN-RESEARCH.md)
- [제품 및 기술 결정](docs/PRODUCT-DECISIONS.md)
- [실제 구현 상태와 후속 작업](docs/IMPLEMENTATION.md)
- [프로젝트 연결·배포 가이드](docs/SETUP.md)
- [Vercel 배포 대상과 환경변수](docs/DEPLOYMENT.md)
- [데이터 구조·접근 권한](docs/DATABASE.md)

기획서의 가격·고객 목표·수익 모델은 검증 가정이다. 초기 앱에서 실제 결제를 받거나 최신 시장 데이터를 자동 수집하고 있다는 의미가 아니다.

## 집노트 월요일판

[주간 리포트](https://zipnote-alpha.vercel.app/weekly)는 지난주 서울 매매와 직전 12주 흐름, 정부 발표, 한국은행 금리, 이번 주 청약 접수를 담는다. Mac의 로컬 모델이 보도자료 원문을 편집하고 월요일 오전 8시 한국시간 이후 사이트에 새 호를 보관한다. [운영 방법과 조사한 공식 자료원](docs/WEEKLY.md).
