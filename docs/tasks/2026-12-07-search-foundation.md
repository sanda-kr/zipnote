# 집노트 검색 진입 개선 — 2026-12-07

## 목적
대표의 전사 서비스 SEO 요청에 따라 현재 공개 집노트의 수집·대표 URL·검색어별 콘텐츠 구조를 개선한다.

## 범위와 첫 행동
AGENTS.md와 최신 작업 문서를 먼저 읽는다. 현재 production https://zipnote-alpha.vercel.app/ 기준 메타데이터·공개 페이지·sitemap·robots를 점검한다. 실제 기능은 청약 캘린더·지역 시세·주택시장 리포트이며 없는 기능이나 투자 수익을 보장하지 않는다.

## 완료 조건
공개 페이지별 고유 제목/설명/canonical/OG, 정상 robots.txt, 공개 정상 URL만 포함한 사이트맵, 확인된 서비스 정보를 쓰는 JSON-LD, 적절한 내부 링크를 갖춘다. 내부 로그인·결제·회원 화면은 색인에서 제외하고 데이터/결제 동작은 보존한다. typecheck/빌드 및 렌더 결과를 검증하고 기록한다.

## 권한과 담당
현재 요청이 기존 사이트의 가역적 SEO 수정과 배포 권한을 제공한다. 구현 담당은 로컬 커밋 및 검증까지, 원격 반영·배포는 조정자 /root가 진행한다. 작업 위치 /workspace/scratch/16acca3a7519/zipnote.

## 기록
- 조정자가 구현 배정 전 계획 저장. 첫 행동: 작업 지침과 현재 소스 검토.
- 구현: 공개 페이지별 metadata/canonical/OG, robots/sitemap, 브랜드 공유 이미지, WebSite·WebPage·Article·BreadcrumbList JSON-LD, 홈 설명 및 내부 링크. 로그인·가상 데모·회원 noindex와 기존 데이터·권한·이용권 로직 보존.
- 로컬 검증 완료: typecheck·lint·production build·diff check, sitemap 43개 URL의 HTTP/HTML 메타 검증, JSON-LD 36개 페이지 파싱, noindex 경로 6개, 404 경로 2개, robots와 1200×630 PNG. production/preview/development 메타 분기 직접 검사 통과.
- 상세 기록: `docs/SEO.md`, `docs/IMPLEMENTATION.md`, 제품 결정 D014. 원격 반영·배포·실제 프로덕션 확인은 조정자 담당. 검색엔진 등록이나 순위 상승은 아직 완료·측정한 것으로 간주하지 않는다.
