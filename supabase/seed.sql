-- LOCAL DEVELOPMENT ONLY. Every apartment, event, and report below is fictional.
-- No auth users, real transactions, paid plans, or billing records are seeded.
-- Do not pass --include-seed when pushing migrations to a hosted project.

insert into public.regions (code, name) values
  ('11440', '서울 마포구'),
  ('11200', '서울 성동구'),
  ('41135', '성남 분당구')
on conflict (code) do nothing;

insert into public.complexes (id, region_code, name, address, built_year, households, area_label, is_sample)
values
  ('11111111-1111-4111-8111-111111111111', '11440', '연남 숲길마을', '가상 예시 주소 · 마포구 연남동', 2016, 480, '전용 84㎡', true),
  ('22222222-2222-4222-8222-222222222222', '11200', '성수 리버가든', '가상 예시 주소 · 성동구 성수동', 2019, 720, '전용 59㎡', true),
  ('33333333-3333-4333-8333-333333333333', '41135', '분당 느티마을', '가상 예시 주소 · 분당구 정자동', 2004, 960, '전용 84㎡', true),
  ('44444444-4444-4444-8444-444444444444', '11440', '망원 한강테라스', '가상 예시 주소 · 마포구 망원동', 2017, 360, '전용 74㎡', true),
  ('55555555-5555-4555-8555-555555555555', '11200', '왕십리 햇살정원', '가상 예시 주소 · 성동구 행당동', 2018, 640, '전용 84㎡', true)
on conflict (id) do nothing;

insert into public.events (
  id, complex_id, region_code, category, title, summary, impact,
  verification_note, first_seen_at, contract_date, published_at, status, is_sample
) values
  (
    '61111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', '11440', 'trade',
    '관심 평형에 새 거래가 확인됐어요',
    '전용 84㎡ 거래가 새로 공개된 상황을 보여주는 가상 예시입니다.',
    '같은 단지와 평형의 거래라도 계약일·층·조건을 맞춰 비교해야 합니다.',
    '실제 거래가 아닙니다. 공식 기관의 자료를 재현한 것으로 해석하지 마세요.',
    '2026-12-04T07:10:00+09:00', '2026-11-20', '2026-12-04T08:00:00+09:00', 'published', true
  ),
  (
    '62222222-2222-4222-8222-222222222222', null, '11200', 'development',
    '정비계획, 지금 어느 단계일까요?',
    '주민공람 공고가 게시된 상황을 설명하는 보고서 형식 예시입니다.',
    '관심 단지가 사업 구역 안에 있는지는 별도로 확인하는 항목입니다.',
    '실제 공고가 아닙니다. 주민공람과 최종 사업 확정을 구분합니다.',
    '2026-12-03T12:00:00+09:00', null, '2026-12-03T13:00:00+09:00', 'published', true
  ),
  (
    '63333333-3333-4333-8333-333333333333', '33333333-3333-4333-8333-333333333333', '41135', 'correction',
    '이전 거래의 정정도 놓치지 않도록',
    '지난 보고서의 거래가 정정된 상황을 보여주는 가상 예시입니다.',
    '이전에 저장한 비교 자료에도 정정 이력이 이어지는 흐름을 설명합니다.',
    '실제 취소나 정정 사건이 아닙니다.',
    '2026-12-02T16:00:00+09:00', '2026-11-12', '2026-12-02T17:00:00+09:00', 'corrected', true
  )
on conflict (id) do nothing;

insert into public.reports (
  id, title, slug, summary, body, published_at, status, audience, is_sample
) values (
  '71111111-1111-4111-8111-111111111111',
  '나의 관심 단지, 이번 주의 변화',
  'weekly-sample',
  '가상의 단지와 사건으로 보여주는 집노트 주간 리포트 형식입니다.',
  '{
    "periodLabel": "12월 첫째 주 · 가상 예시",
    "readingMinutes": 4,
    "sections": [
      {"heading": "예시 보고서 안내", "content": "단지명, 사건과 조건은 서비스 형식을 보여주기 위한 가상 데이터입니다. 실제 투자 판단에 사용하지 마세요."},
      {"heading": "새 거래를 확인할 때", "content": "계약일과 최초 확인일을 나누고 면적·층·거래 조건을 함께 비교하는 형식입니다."},
      {"heading": "공고를 확인할 때", "content": "사업 단계, 대상 구역과 게시일을 함께 확인합니다. 이 예시에는 실제 공식 공고를 연결하지 않았습니다."},
      {"heading": "다음에 확인할 질문", "content": "같은 조건으로 거래를 비교했는지, 과거 자료의 정정이 있었는지 확인합니다."}
    ]
  }'::jsonb,
  '2026-12-04T08:00:00+09:00', 'published', 'public', true
)
on conflict (id) do nothing;
