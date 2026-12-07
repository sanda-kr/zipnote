# 집노트 Vercel 배포

기준일: 2026-12-07

## 2026-12-07 개편 검토 배포

이번 개편은 `codex/zipnote-proptech-redesign-20261207` 브랜치에서 검토한다. 실제 사용자가 지정한 월 19,800원·월간 지역 리포트·AI 비교 가이드 1크레딧 구성이며, 현재 체험은 Pro 비교 기능 30일이다. 정식 AI 패키지의 체험 모집은 핵심 연결을 완료한 뒤 시작한다.

- 로컬 통합 검사: lint, typecheck, 90개 단위 테스트, 최종 production build(83개 정적 경로) 통과.
- 최종 변경 후 브라우저 검사: production 빌드에서 데스크톱·모바일 가입/수신변경/삭제, 연구 비교, AI 비활성·재시도, 재로그인 UI/API 경계 16개 통과. 앞선 전체 32개 시나리오도 확인했고 기존 회원 콜백의 production 환경 기대값을 수정해 재검증했다.
- 실제 Firebase 합성 가입 검사: 소유자 저장·조회, 타인·공개 조회 거절, 30일 고정·재발급 거절, 수신 변경·삭제 확인. 시험 문서와 Auth 계정 정리 완료.
- 월간 PDF 25개(각 5쪽), 기존 시장 보고서와 주간 보고서의 한글·표·페이지 구분 확인.
- Firebase 이메일 링크 공급자와 `zipnote-alpha.vercel.app` 승인 도메인 설정 완료. 실제 인증메일 왕복, AI 모델 실행, PG 승인/취소, 월간 발송은 미검증이다.

현재 팀의 Hobby 상태에서 정식 상업 운영·유료 판매를 열지 않는다. 상업 운영은 [현행 Vercel 약관 §4](https://vercel.com/legal/terms)에 맞는 요금제로 전환해야 한다. Firebase Spark 이메일 링크 로그인 발송은 [하루 5통](https://firebase.google.com/docs/auth/limits)이며 공개 모집 전에 인증 처리량을 확보한다.

프로덕션에 `APP_URL`과 별도로 유지관리 인증키·수신해지 서명키를 설정했다. 이 설정만으로 AI·월간 메일·결제가 활성화되지는 않는다. 비밀값은 이 저장소에 보관하지 않는다. 전용 Firebase Admin, 실제 AI 사용 가능 모델/예산, PG, 발신 도메인·키 연결은 아직 필요하다. [출시 검토](LAUNCH-REVIEW.md), [이메일](MONTHLY-EMAIL.md), [결제](BILLING.md), [재로그인](RETURNING-LOGIN.md)을 따른다.

이하 기존 운영 주소·프로젝트 설정은 12월 4일 배포 기반의 기록이다. 새로운 검토 배포의 SHA와 URL은 실제 READY 확인 뒤 아래 기록에 추가한다. 코드 push나 검토 배포를 실제 판매 개시로 간주하지 않는다.

## 배포 대상

| 항목 | 설정 |
| --- | --- |
| 서비스 주소 | https://zipnote-alpha.vercel.app |
| Vercel 팀 | `sanda-krs-projects` |
| Vercel 프로젝트 | `zipnote` |
| 프로젝트 ID | `prj_eBj1vS58VSfjOM7cFO5Wwp9xylIq` |
| GitHub | `sanda-kr/zipnote` |
| 프로덕션 브랜치 | `main` |
| Framework | Next.js |
| Root Directory | 저장소 루트 |
| Node.js | `24.x` |
| 설치 / 빌드 | `npm ci` / `npm run build` |
| 함수 리전 | 서울 `icn1` |

Vercel의 프로젝트 설정과 Git 연결을 사용한다. 설치·빌드 명령, 프레임워크와 함수 리전은 `vercel.json`에도 기록했다. 별도 GitHub Actions 배포 토큰은 사용하지 않는다. Vercel 대시보드에서 선택한 소유 팀과 프로젝트가 위 대상과 일치하는지 확인한다.

## 환경변수

프로덕션 환경에는 다음 값을 등록한다.

```dotenv
APP_URL=https://zipnote-alpha.vercel.app
```

`APP_URL`은 로그인 콜백의 기준 origin이다. 프로덕션에는 `http://localhost:3000`을 사용하지 않는다. 커스텀 도메인으로 변경하면 이 값과 Supabase Auth URL을 함께 변경하고 다시 배포한다.

현재 집노트 전용 Supabase 프로젝트는 SANDA 조직 연결을 기다리고 있으므로 다음 두 변수는 미설정 상태다.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

다른 서비스의 DB 값이나 자리표시자를 넣지 않는다. 집노트 프로젝트를 준비한 뒤 공개 URL·publishable key만 등록하고 재배포한다. 웹 앱 배포에 secret key나 service-role key는 필요하지 않다.

## 현재 공개 범위

- `/`: 주요 브리핑·관심 단지 표·리포트를 읽을 수 있는 샘플 에디션과 구독 안내.
- `/demo`: 가상 단지·가격을 사용하는 샘플 워크스페이스.
- `/market`: 서울 25개 구 실제 월별 집계. `/market/sample`: 날짜가 고정된 실자료 보관본과 PDF.
- `/login`: Supabase 연결 전에는 계정 연결 준비 중 안내.
- 회원 경로는 연결 준비 중 로그인 화면으로 이동한다.

샘플에서 변경한 관심 목록과 설정은 계정 DB에 저장되지 않는다. 서울 월간 거래 리포트는 회원 DB와 독립적으로 서울시 원본을 조회한다. 정기 메일 발송·유료 결제는 아직 활성화하지 않았다.

## 배포 확인

Vercel에서 프로덕션 배포가 `READY`가 된 뒤 다음을 확인한다.

1. 배포의 Git SHA가 의도한 `main` 커밋과 일치하는지 확인한다.
2. 서비스 주소의 `/`, `/demo`, `/login`, `/icon.svg` 응답을 확인한다.
3. 샘플의 메뉴 이동, 관심 단지 추가·삭제, 리포트 열람을 확인한다.
4. `/dashboard`와 `/auth/callback`이 설정된 서비스 주소의 로그인 준비 화면으로 이동하는지 확인한다.
5. `APP_URL` 변경 후에는 이전 빌드를 그대로 사용하지 않고 새 배포를 만든다.

기존 배포 접근 보호는 유지한다. 프로덕션 도메인과 보호된 프리뷰 주소를 구분하고, 보호된 프리뷰 확인에는 Vercel의 인증된 접근 수단을 사용한다.
