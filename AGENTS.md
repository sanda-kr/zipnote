# 집노트 작업 지침

## 제품 기준

- 브랜드는 **집노트 (ZIPNOTE)**, 저장소는 `sanda-kr/zipnote`다.
- `docs/PRODUCT-PLAN.md`는 사업 가설, `docs/PRODUCT-DECISIONS.md`는 구현 결정, `docs/IMPLEMENTATION.md`는 실제 구현 상태를 설명한다.
- 기획서의 목표·가격·예시를 현재 운영 실적으로 표현하지 않는다.
- 사용자에게 보이는 문구는 자연스러운 한국어를 기본으로 한다.

## 구현 원칙

- Next.js App Router, TypeScript strict, Supabase SSR과 명시적인 RLS를 사용한다.
- Next.js 및 Supabase의 현재 공식 문서를 확인한 뒤 관련 기능을 변경한다.
- 의존성은 정확한 버전을 고정하고 `package-lock.json`을 함께 갱신한다.
- 실제 DB 조회 실패 또는 빈 결과를 샘플 데이터로 대체하지 않는다.
- `src/lib/demo-data.ts`의 가상 데이터는 명시적인 샘플 화면에만 사용한다.
- 계약일·원문 게시일·최초 확인일을 구분한다. 출처가 없는 수치를 만들어 채우지 않는다.
- 브라우저나 `NEXT_PUBLIC_*` 환경변수에는 서비스 역할 키·시크릿을 넣지 않는다.
- 서버 액션에서 사용자를 확인하고 DB 소유권 정책을 함께 적용한다.
- 스키마 변경은 migration으로 기록하고, seed는 로컬 가상 예시로 한정한다.
- 다른 SANDA 서비스의 DB에 집노트 스키마를 섞지 않는다.

## 검증과 기록

- 변경 위험에 맞춰 `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:db`, `npm run build`를 사용한다.
- 사용자 흐름 변경은 필요한 Playwright 시나리오로 확인한다.
- 권한 검증은 UI 숨김이 아니라 데이터 접근 결과를 확인한다.
- 구축되지 않은 연동은 `docs/IMPLEMENTATION.md`에 명확히 기록한다.
- 외부 연결 상태와 검증 결과를 사실대로 보고하며 비밀정보를 커밋하지 않는다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
