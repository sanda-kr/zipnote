# 집노트 검색 진입 기준

기준일: 2026-12-07. 이 문서는 구현된 검색 수집 설정과 운영 확인 방법을 설명한다. 검색 순위·검색량·유입 증가를 관측한 보고서가 아니다.

## 대표 주소

현재 공개 주소는 `https://zipnote-alpha.vercel.app`이다. `src/lib/seo.ts`는 유효한 HTTPS origin인 `APP_URL`을 사용하며, 값이 없거나 로컬 개발 주소이면 확인된 현재 프로덕션 주소를 사용한다. 미리보기의 `VERCEL_URL`, 요청 Host, 사용자 입력을 대표 주소로 사용하지 않는다. 커스텀 도메인으로 옮길 때는 `APP_URL`, 기존 도메인의 리다이렉트, Supabase Auth URL을 함께 점검하고 새 프로덕션 빌드를 만든다.

루트 layout은 `metadataBase`와 브랜드 기본값만 제공한다. 각 공개 페이지가 자신의 canonical·제목·설명·Open Graph·Twitter 정보를 선언하므로 하위 페이지가 홈 canonical을 상속하지 않는다. 지역·호수·자치구 선택 같은 쿼리 매개변수는 해당 도구의 기본 경로로 정규화한다. 청약 상세와 주간 발행본은 각 고유 경로를 사용한다.

## 공개 페이지와 검색 의도

| 경로 | 표현하는 실제 내용 |
| --- | --- |
| `/` | 아파트 실거래가 비교, 청약 캘린더, 지역 시세와 주택시장 리포트 |
| `/research` | 서울 아파트·전용면적별 12주 실거래와 개인 자금 비교 |
| `/calendar` | 수록된 분양·임대 공고의 접수 일정과 공급조건 |
| `/calendar/[id]` | 해당 공고의 이름·지역·공급유형, 주택형·모집기관 원문 |
| `/regions` | 한국부동산원 조사에 따른 지역별 중위 매매가·전세가 |
| `/market` | 서울 25개 자치구 월간 실거래 비교 |
| `/market/sample` | 실제 서울시 자료로 만든 2026년 11월 마포구 고정 발행본 |
| `/weekly` | 주택시장 월요일 리포트 보관함 |
| `/weekly/[issue]` | 해당 집계 기간의 실거래·정책·기준금리·청약 일정 |
| `/pro` | 무료 분석과 Pro 체험의 제공 범위·이용 안내 |

키워드는 실제 기능과 페이지 내용에 맞춰 선정했다. 검색량·경쟁도 조사 수치로 간주하지 않는다. 사용자의 자금 비교는 투자 수익이나 대출 승인 보장이 아니다. 서울 실거래와 전국 조사 통계, 실제 자료 보관본과 가상 데모를 구분한다.

## 수집·색인

- `app/robots.ts`는 공개 HTML을 수집할 수 있게 하고, 인증 콜백과 API 경로의 수집을 제한한다. HTML의 `noindex`를 읽을 수 있게 로그인·데모 페이지까지 robots로 차단하지 않는다.
- `/login`, 가상 자료 `/demo`, 회원 워크스페이스는 `noindex`를 유지한다. 개인정보 보호는 기존 서버 인증과 RLS가 담당한다.
- `app/sitemap.ts`는 공개 페이지, 현재 저장된 청약 상세, 실제 발행된 주간지와 실자료 보관본만 나열한다. 회원 화면·로그인·가상 자료·API·임의 쿼리를 포함하지 않는다. 근거 없는 수정일을 생성하지 않는다.
- `VERCEL_ENV=preview` 또는 `development`에서는 페이지가 `noindex`이고 sitemap은 비어 있다. `production`에서는 공개 페이지가 `index`이다. Vercel의 미리보기 응답 헤더도 최종 응답에서 확인한다.
- 공개 프로덕션 도메인의 응답을 검사한다. 인증된 배포 미리보기의 정상 응답만으로 검색로봇 접근을 확인했다고 보고하지 않는다.

## 구조화 데이터와 공유

홈의 `WebSite`, 청약 상세의 `WebPage`·`BreadcrumbList`, 주간 발행본의 `Article`·`BreadcrumbList`를 서버 HTML에 표시한다. 주간지의 `datePublished`는 기준호 날짜가 아니라 실제 `publishedAt`을 사용한다. 허위 리뷰·가격·평점·발행 이력을 넣지 않는다. 외부 공고 제목 등 문자열은 JSON 직렬화 후 `<`를 이스케이프한다.

`app/opengraph-image.tsx`는 외부 이미지·폰트 요청 없이 1200×630 PNG를 생성한다. 공개 페이지별 제목·설명·주소는 고유하게 유지하고 집노트 브랜드 이미지를 공유한다. 이것은 공유 미리보기용이며 검색 순위 개선을 보장하지 않는다.

## 소유 확인과 운영

`GOOGLE_SITE_VERIFICATION`, `NAVER_SITE_VERIFICATION`은 선택 환경변수다. Search Console 또는 네이버 서치어드바이저가 이 도메인에 발급한 실제 코드만 입력한다. 빈 값에서는 확인 태그가 나오지 않는다. 코드를 지원한 것과 실제 소유 확인·사이트맵 제출 완료는 구분한다.

등록·소유 확인 이후 각 서비스 자체의 `/sitemap.xml`을 제출한다. 네이버 소유 확인은 JavaScript 실행을 기대하지 않으므로 최초 HTML의 `<head>`에 확인 태그가 있는지 검사한다.

검색 성과는 한국/모바일·데스크톱, 브랜드/일반 검색어, 유입 페이지별로 노출·클릭·CTR·평균 순위와 실제 사용 전환을 비교한다. 변경 직전 같은 길이의 기간을 기준선으로 보존하고 수집·색인 상태를 먼저 확인한다. 현재 이 변경에 대한 순위·전환 개선은 아직 측정하지 않았다.

## 확인한 공식 문서

- [Google SEO 기본 가이드](https://developers.google.com/search/docs/fundamentals/seo-starter-guide): 메타 keywords를 사용하지 않으며 검색 1위를 보장하는 설정은 없다.
- [Google canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing), [sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
- [Google 구조화 데이터 기준](https://developers.google.com/search/docs/appearance/structured-data/sd-policies): 보이는 내용과 일치하는 실제 정보만 사용한다.
- [Google 검색 변경 이력](https://developers.google.com/search/updates): FAQ 리치 결과는 2026-05-07 종료되어 추가하지 않았다. `llms.txt`는 검색 순위 작업의 완료 기준으로 삼지 않는다.
- [네이버 콘텐츠 권장 사항](https://searchadvisor.naver.com/guide/content-basic), [대표 URL](https://searchadvisor.naver.com/guide/markup-structure), [소유 확인](https://searchadvisor.naver.com/guide/faq-start-register), [사이트맵 제출](https://searchadvisor.naver.com/guide/request-feed).
- [Next.js Metadata](https://nextjs.org/docs/app/api-reference/functions/generate-metadata), [JSON-LD](https://nextjs.org/docs/app/guides/json-ld), [robots](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots), [sitemap](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap). 설치된 Next.js 16.5의 `node_modules/next/dist/docs`도 함께 확인했다.
- [Vercel 응답 헤더](https://vercel.com/docs/headers/response-headers).
