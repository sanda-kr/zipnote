# 집노트 월요일판

지난 월요일부터 일요일까지의 서울 거래·정부 발표를 정리하고 이번 주 청약 접수를 확인한다. 한국시간 월요일 오전 8시 이후 사이트에 발행한다. 첫 호는 지난 주 자료를 현재 확인해서 만든 소급호로 실제 작성일을 보존한다. 로컬 Ollama가 공식 자료를 편집하며 사실값과 일정은 원본에서 계산한다.

## 발행과 재실행

- 웹 보관함은 `/weekly`, 각 호는 `/weekly/YYYY-MM-DD`에서 읽는다. 호수는 한국시간 월요일, 실제 발행일은 별개다. 첫 호는 2026년 11월 30일 기준의 소급호다. 회원 DB나 메일 주소 없이 사이트에서 확인할 수 있다.
- 지난주 월~일 계약 거래와 보도자료, 일요일까지 결정된 금리를 정리한다. 서울 매매는 최근 12주, 자치구 표는 최근 주와 앞선 4주를 비교한다. 신고 시차가 있으므로 잠정 집계다. LH 달력의 표시 항목 중 주거 공고 상세에서 접수기간과 공고일을 확인한 최대 10개를 싣는다. 3기 신도시 모집공고의 특별·1·2순위, 별도로 원문을 확인한 분양 공고도 포함한다. 자료 확인일 이후의 수정 공고는 원문 링크에서 확인한다.
- 한국은행 기준금리와 개인의 주담대 약정금리를 구분한다. 정부 발표는 정책브리핑 주택 검색에서 해당 주 원문과 PDF를 열어 확인한다. Ollama가 보도자료의 읽는 순서와 핵심 근거 구절을 고른다. 모델이 고른 근거가 원문에 존재하는지 검사하고, 그 구절과 숫자가 일치하는 요약만 두 번째 사실 검증을 거친다. 검증에서 탈락한 요약은 생략하며 원문 링크를 유지한다. 거래·금리·날짜는 코드로 산출한다. 첫 호의 별도 편집 요약은 기관 원본과 대조했다.
- 개발 환경에서 `npm run report:weekly -- 2026-11-30 /tmp/edition.json`으로 새 자료를 점검한다. Node 24, pdftotext, localhost Ollama의 qwen3:14b가 필요하다. pdftotext 경로는 ZIPNOTE_PDFTOTEXT로 지정한다. 결측 응답이나 모델 오류는 실패로 종료하고 다음 점검에서 재시도한다.
- 기본 편집기는 `ZIPNOTE_EDITOR=ollama`다. 추후 운영자가 `ZIPNOTE_EDITOR=anthropic`, `ZIPNOTE_CLAUDE_MODEL`, `ANTHROPIC_API_KEY`를 함께 설정하면 Claude Messages 도구 출력으로 전환한다. 운영 중 클라우드 자동 대체는 없다. 후속 설정 파일은 사용자 Library의 SANDA/Zipnote Weekly/editor.env(권한 600)다. 이 파일에 청약홈 승인키도 설정할 수 있다.
- Mac 사용자 LaunchAgent `kr.sanda.zipnote.weekly`는 매일 한국시간 08:00, 로그인 직후와 시간 단위로 확인한다. 청약 달력은 일별로 갱신하고 주간지는 월요일 08:00 이후 지난주 자료를 발행한다. 백그라운드 실행 파일은 사용자 Library의 별도 경로에 설치한다. 발행을 놓치면 마지막 호의 다음 월요일부터 차례로 보충한다. GitHub contents API로 새 호 하나만 생성하고 기존 호에는 덮어쓰지 않는다. Git 연동 Vercel이 사이트에 반영한다. 이메일 발송은 꺼져 있다.
- 설치/업데이트는 저장소에서 `python3 scripts/weekly/install.py`로 실행한다. 모델은 루프백으로만 호출하며 원본에 있는 공개 자료만 편집기에 제공한다.

## 조사한 공공 자료원

| 분야 | 공식 창구 | 이번 연결 범위 |
| --- | --- | --- |
| 서울 아파트 매매 | [서울시 실거래](https://data.seoul.go.kr/dataList/OA-21275/S/1/datasetView.do) | HTTPS 월별 원본. 취소·권리 거래를 제외하고 계약일로 재집계 |
| 전국 아파트 매매·임대차 | [매매 상세](https://www.data.go.kr/data/15126468/openapi.do), [전월세](https://www.data.go.kr/data/15126474/openapi.do) | 공공데이터포털 키 필요. 서울 주간 수치에 전국 자료 혼합 안 함 |
| 분양·공공임대 일정 | [청약홈 APT API](https://www.data.go.kr/data/15098547/openapi.do), [LH 공고 API](https://www.data.go.kr/data/15058530/openapi.do), [LH 달력](https://apply.lh.or.kr/lhapply/apply/sc/list.do?mi=1312), [3기 신도시 공고](https://www.xn--3-3u6ey6lv7rsa.kr/kor/CMS/Board/Board.do?mCode=MN023) | LH·3기 신도시 공개 원문 사용. 전국 청약홈 APT 경로는 승인된 APPLYHOME_SERVICE_KEY 등록 시 활성 |
| 국토부·범정부 주거정책 | [대한민국 정책브리핑](https://www.korea.kr/briefing/pressReleaseList.do) | 검색 결과의 실제 발표일·기관, 개별 원문과 첨부 자료 |
| 정책금리·대출금리 | [한국은행 금리 이력](https://www.bok.or.kr/portal/singl/baseRate/list.do?dataSecd=00001&menuNo=200643), [ECOS](https://ecos.bok.or.kr/api/), [주택금융통계](https://houstat.hf.go.kr/research/portal/openapi/openApiIntroPage.do), [금융위 주택금융상품](https://www.data.go.kr/data/15178802/openapi.do) | 결정일별 기준금리 연결. 대출 상품별 공시와 신규취급 평균은 별도 자료 |
| 가격·전세지수, 분양가 | [한국부동산원 R-ONE](https://www.reb.or.kr/r-one/portal/openapi/openApiDevPage.do), [HUG 분양가격지수](https://www.data.go.kr/data/15058820/openapi.do) | 조사 완료. 표본지수·분양가격과 실제 계약 중앙값을 구분 |
| 미분양·착공·준공·인구 | [국토교통 통계누리](https://stat.molit.go.kr/portal/cate/statMetaView.do?hRsId=32), [KOSIS API](https://kosis.kr/openapi/introduce/introduce_01List.do) | 조사 완료. 기준월과 발표일을 분리해 확장 가능 |
| 건물·토지·공시가격 | [건축물대장](https://www.data.go.kr/data/15134735/openapi.do), [개별공시지가](https://www.data.go.kr/data/15124014/openapi.do) | 조사 완료. 지번·지역코드 매칭이 필요한 단지 단위 자료 |

## 운영 확인 · 2026-12-04

- 첫 호의 원본 독립 계산 결과는 서울 일반 매매 290건, 전용 84㎡대 66건, 해당 중앙값 93,750만원이다. 청약 공고 12개에서 단계별 일정 16개를 확인했다.
- 운영 홈페이지에서 320px와 1280px로 첫 호, 12주·25개 구 표, 금리, 정부 발표 5개, 접수 일정 및 보관함을 확인했다. 같은 입력으로 로컬 편집 워커를 처음부터 다시 실행하는 검사도 통과했다.
- 운영 호수 조회 뒤 LaunchAgent가 정상 종료했으며 다음 실행 대상은 2026-12-07 08:00 KST로 확인했다. 미래 회차의 실제 발행 시각은 해당 실행 뒤 확인할 수 있다.

청약 달력과 지역 조사통계의 일별 갱신, 행정구역·면적 매칭 및 생활시설 출처는 [청약·지역 분석 운영 기준](PROPERTY-DESK.md)에 기록했다. 월요일판의 발행 당시 집계는 보존하고, 해당 주의 단지별 추가 확인일은 본문에 따로 표시한다.
