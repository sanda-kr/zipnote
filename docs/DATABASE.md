# 집노트 데이터베이스

## 현재 범위

초기 스키마는 Supabase Auth, 개인 관심 목록, 프로필·알림 설정, 발행 콘텐츠, 보고서 피드백, 서버 소유 구독 상태를 연결한다. **실거래 수집, 뉴스 계약, 유료 결제와 이메일 발송 워커는 이 스키마만으로 실행되지 않는다.**

- 마이그레이션: `supabase/migrations/20261204061241_zipnote_initial.sql`
- 로컬 설정: Supabase CLI 3.5.0이 생성한 `supabase/config.jsonc`
- 타입 계약: `src/lib/database.types.ts`
- 로컬 예시 데이터: `supabase/seed.sql`
- SQL 접근 제어 검증: `supabase/tests/rls.sql`

이번 마이그레이션에는 실제 시장 데이터, 테스트 회원, 결제 내역을 넣지 않는다. 새로운 집노트 전용 프로젝트를 대상으로 한다. 다른 서비스 프로젝트에 적용해서 데이터베이스를 공유하는 배포 방식은 검증하지 않았다.

## 테이블과 접근 범위

| 테이블 | 역할 | 고객 접근 |
| --- | --- | --- |
| `profiles` | 이름, 관찰 목적, 알림 빈도 | 본인 조회·설정 수정 |
| `regions` | 법정동 5자리 지역코드와 표시 이름 | 공개 읽기 |
| `complexes` | 단지 식별·주소·면적 설명 | 공개 읽기 |
| `watchlist_items` | 보유/후보 단지, 개인 메모 | 본인 조회·추가·수정·삭제 |
| `sources` | 출처와 사용 조건 기록 | 활성 출처 읽기 |
| `events` | 거래·정책·개발·정정 사건 | 발행 시각이 지난 발행/정정 사건만 읽기 |
| `reports` | 공개 또는 개인 보고서 | 발행된 공개 보고서와 본인 개인 보고서만 읽기 |
| `report_feedback` | 보고서 도움 여부·댓글 | 읽을 수 있는 보고서에 본인 피드백 작성·수정·삭제 |
| `subscriptions` | 서버가 관리하는 이용 권한 | 본인 조회만 가능 |
| `ingest_runs` | 수집 결과·실패·처리 건수 | 고객 역할에 공개하지 않음 |

모든 `public` 테이블에 RLS를 활성화하고, 프로젝트 기본 권한을 회수한 뒤 필요한 역할과 작업에만 명시적으로 `GRANT`했다. RLS는 행 접근을 제한하고, `GRANT`는 테이블과 수정 가능한 열을 제한한다.

`profiles`는 고객이 `display_name`, `purpose`, `notification_frequency`, `important_alerts`만 수정할 수 있다. 관심 목록은 `kind`, `note`, 피드백은 `helpful`, `comment`만 수정한다. 클라이언트는 소유자 ID, 생성 시각, 구독 상태를 갱신할 수 없다.

## 인증과 회원 초기화

Auth의 `auth.users`에 회원이 생기면 내부 트리거가 빈 프로필과 `free` 구독 행을 만든다. 사용자 편집이 가능한 메타데이터에서 역할이나 유료 요금제를 읽지 않는다. 이름도 초기에는 비워 두고 프로필 수정 흐름으로 설정한다.

이 초기화는 로그인 세션 생성 전 Auth 시스템이 호출하므로 `auth.uid()`가 존재하지 않을 수 있다. 따라서 `zipnote_private.bootstrap_auth_user()`는 Auth 회원 삽입 트리거라는 실행 문맥을 검사한다. 함수는 노출하지 않은 별도 스키마에 두고 빈 `search_path`, 전체 이름의 테이블 참조, 외부 실행 권한 회수를 적용했다. 일반 고객용 함수나 RPC에서 이 권한 우회 방식을 사용하지 않는다.

`zipnote_private`를 Supabase Data API 노출 스키마에 추가하지 않는다. 프로필과 구독 초기화 실패는 가입을 실패시킬 수 있으므로 실제 프로젝트 연결 후 회원 생성도 검증해야 한다.

## 관심 목록 한도

초기 무료 베타와 Pro의 관심 단지 한도는 10개다. 향후 Premium은 서버가 확인한 구독 상태가 `active` 또는 이용기간이 남은 `canceled`이고 `current_period_end`가 미래인 경우에만 50개다. 이 스키마가 유료 상품을 활성화하거나 결제를 수행하는 것은 아니다.

한도는 API의 사전 확인 외에 DB `BEFORE INSERT` 트리거에서도 검사한다. 같은 회원의 삽입은 트랜잭션 advisory lock으로 직렬화해 여러 요청이 동시에 한도를 넘는 문제를 방지한다. 해당 함수는 `SECURITY INVOKER`로 실행하며 조회는 RLS를 따른다. 이미 저장된 같은 단지에 대한 요청은 유니크 제약으로 중복을 막는다.

## 발행과 공개 범위

- `reports.audience = public`이면 `user_id`는 비어 있어야 한다.
- `reports.audience = private`이면 소유자 `user_id`가 반드시 있어야 한다.
- `draft`와 미래 발행 시각의 보고서는 소유자에게도 발행 전 공개하지 않는다.
- 고객은 콘텐츠를 발행·변경할 수 없다. 검수한 서버 또는 관리자가 처리한다.
- 실제 발행 사건에는 HTTPS 원문 링크가 있어야 한다. 가상 예시만 출처 링크 없이 허용한다.
- `first_seen_at`은 집노트의 최초 관측 시각이다. 계약일·신고일·원문 게시일과 동일한 의미로 사용하지 않는다.

보고서 본문의 권장 JSON 형식은 다음과 같다. 타입은 JSON이며 화면에서는 불완전한 내용도 안전하게 처리한다.

```json
{
  "periodLabel": "12월 첫째 주",
  "readingMinutes": 4,
  "sections": [
    {
      "heading": "이번 주 확인한 변화",
      "content": "출처와 시점을 확인한 요약",
      "sourceUrl": "https://example.org/official-source"
    }
  ]
}
```

## 로컬 개발

Node.js 22 이상과 Docker를 준비한다. 저장소의 CLI는 3.5.0으로 고정되어 있다. 아래 명령은 해당 버전의 `--help`를 확인한 형식이다. CLI 3은 로컬을 기본 대상으로 삼으므로 과거의 `--local` 플래그에 의존하지 않는다.

```bash
npm ci
npx supabase start
npx supabase status
```

표시된 로컬 API URL과 공개 키를 `.env.local`에 설정한다. 키를 로그, 커밋, 문서에 붙이지 않는다. 로컬 이메일은 Supabase의 테스트 SMTP UI에서 확인하며 실제 수신자에게 전송하지 않는다.

처음부터 로컬 DB를 다시 만드는 경우 아래 명령을 실행한다. **현재 로컬 DB 데이터가 지워지는 명령**이므로 필요한 데이터를 보관한 뒤 사용한다.

```bash
npx supabase db reset
npx supabase migration list
```

예시 단지·사건·보고서는 모두 `is_sample = true`다. 지역코드는 식별 구조를 설명하기 위해 사용하며, 단지와 사건은 실제 자료가 아니다. Auth 회원을 미리 만들거나 유료 이용 권한을 부여하지 않는다. 실제 화면의 조회는 예시 데이터와 구분되어야 하며, 연결 실패를 예시 데이터로 덮지 않는다.

## 새 마이그레이션과 타입

```bash
npx supabase migration new descriptive_change_name
npx supabase db push
npx supabase migration list
npx supabase gen types typescript --schema public > /tmp/zipnote-database.types.ts
```

현재 타입 파일은 최초 스키마와 일치하도록 작성한 계약이다. 실제 프로젝트 연결 뒤 생성 타입으로 갱신할 때는 앱이 가져오는 추가 타입 별칭과 함께 확인한다. 위 명령의 종료 코드와 임시 파일 내용을 확인한 후 타입 계약을 교체한다. 실패 출력으로 기존 타입 파일을 덮지 않는다.

## 호스팅 프로젝트 연결

조직, 지역, 비용을 확인한 집노트 전용 프로젝트가 준비된 뒤 진행한다. 아래 `PROJECT_REF`는 실제 집노트 프로젝트 식별자로 바꿔 사용한다.

```bash
npx supabase db push --remote=PROJECT_REF --dry-run
npx supabase db push --remote=PROJECT_REF
npx supabase migration list --remote=PROJECT_REF
```

호스팅 프로젝트에 `db reset`이나 `--include-seed`를 사용하지 않는다. 첫 배포는 스키마만 반영한다. 실제 카탈로그·원천 수집은 별도 데이터 검증 후 채운다. `NEXT_PUBLIC_SUPABASE_URL`과 publishable key만 프런트엔드에 제공하며, 서버 secret/service-role 키는 이 초기 앱에서 필요하지 않다.

대시보드의 Auth Site URL과 redirect URL은 실제 배포 주소에 맞춘다. 개발 URL의 `/auth/callback`, `/auth/confirm`이 로컬 설정에 포함되어 있다. 공개 배포에서 넓은 wildcard redirect를 임의로 허용하지 않는다.

## 검증

저장소의 `npm run test:db`는 임베디드 PostgreSQL에서 Auth 테이블과 JWT 헬퍼의 최소 형태를 준비한 뒤 마이그레이션과 SQL 접근 제어 테스트를 실행한다. Supabase Auth 서비스, PostgREST, SMTP까지 포함한 종단 간 검증은 아니다.

로컬 Supabase 전체 스택에서는 `psql`로 같은 SQL 테스트를 실행할 수 있다.

```bash
psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
```

테스트는 두 가상 회원과 콘텐츠를 트랜잭션 안에 만든 후 롤백한다. 검사 범위는 다음과 같다.

- 익명 사용자의 개인 정보와 미발행 보고서 접근 차단.
- 회원 A/B 간 관심 목록·개인 보고서 분리.
- 사용자 메타데이터를 통한 유료 등급 지정 차단.
- 직접 구독 변경과 소유자 변경 차단.
- 읽을 수 없는 개인 보고서에 대한 피드백 차단.
- 무료 베타 10개 관심 단지 한도와 본인 수정 동작.
- 수집 진단 테이블의 고객 접근 차단.

Supabase 프로젝트에 실제 적용한 뒤에는 보안·성능 advisors와 회원 생성, 로그인, 관심 목록 저장을 추가로 확인한다. 아직 수행하지 않은 호스팅 검증을 통과로 표시하지 않는다.

## 공식 근거

- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security): 노출 스키마의 RLS와 최소 권한.
- [Supabase 사용자 데이터](https://supabase.com/docs/guides/auth/managing-user-data): Auth 회원에 연결하는 프로필과 가입 트리거.
- [Supabase SSR 클라이언트](https://supabase.com/docs/guides/auth/server-side/creating-a-client): 공개 키와 서버 세션 처리.
- [Supabase CLI 변경 안내](https://supabase.com/changelog/supabase-cli-v3): CLI 3의 로컬 기본 대상과 명시적인 원격 대상.
