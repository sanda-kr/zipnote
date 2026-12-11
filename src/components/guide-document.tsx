import type { ReactNode } from "react";
import Link from "next/link";
import { money } from "@/lib/market/seoul";
import type { GuideDocument as GuideData, GuideEvidence } from "@/lib/guide/schema";
import { comparablePeriod, largestComplexShare, type GuideMetrics } from "@/lib/guide/presentation";
import "./guide-document.css";

type Props = {
  document: GuideData;
  evidence: GuideEvidence[];
  metrics: GuideMetrics | null;
  checked: string;
  sample?: boolean;
  tools?: ReactNode;
};
const formatPrice = (value: number | null) => value === null ? "자료 없음" : money(value);
const periodName = (value: string) => `${Number(value.slice(5))}월`;
const date = (value: string) => value.slice(0, 10).replaceAll("-", ".");
const priorityLabel = { first: "먼저", next: "이어서", monitor: "다음 호에" };

function Chapter({ number, category, title, lead }: { number: number; category: string; title: string; lead?: string }) {
  return <header className="guide-doc-chapter"><span className="guide-doc-index">{String(number).padStart(2, "0")}</span><div><p>{category}</p><h2>{title}</h2>{lead && <div className="guide-doc-lead">{lead}</div>}</div></header>;
}
function Bar({ label, value, maximum, previous, suffix, formatValue }: { label: string; value: number | null; maximum: number; previous?: boolean; suffix: string; formatValue?: (value: number) => string }) {
  const width = value === null || maximum <= 0 ? 0 : Math.min(100, value / maximum * 100);
  return <div className={`guide-doc-bar-row${previous ? " is-previous" : ""}`}><span>{label}</span><div className="guide-doc-bar-track" aria-hidden="true"><i style={{ width: `${width}%` }} /></div><strong>{value === null ? "자료 없음" : formatValue ? formatValue(value) : value.toLocaleString("ko-KR") + suffix}</strong></div>;
}

export function GuideDocument({ document: d, evidence, metrics, checked, sample = false, tools }: Props) {
  const cite = (ids: string[]) => <span className="guide-doc-citations">{ids.map((id) => {
    const source = evidence.find((entry) => entry.id === id);
    return source ? <a key={id} href={`#guide-source-${id}`} aria-label={`출처 ${id}: ${source.title}`}>[{id}]</a> : null;
  })}</span>;
  const metricRows = metrics?.regions ?? [];
  const maxCount = Math.max(1, ...metricRows.flatMap((region) => [region.current.available ? region.current.count : 0, region.previous.available ? region.previous.count : 0]));
  const maxMedian = Math.max(1, ...metricRows.flatMap((region) => [region.current.available ? region.current.bandMedian ?? 0 : 0, region.previous.available ? region.previous.bandMedian ?? 0 : 0]));
  const currentMonth = metricRows[0]?.current.month;
  const priorMonth = metricRows[0]?.previous.month;
  const periodLabel = currentMonth ? `${currentMonth} 계약 · ${priorMonth} 비교` : "이전 보고서의 자료 기준";
  const compareRows = [
    { label: "일반 아파트 매매", value: (row: typeof metricRows[number]) => row.current.available ? `${row.current.count.toLocaleString("ko-KR")}건` : "자료 없음" },
    { label: "84㎡대 계약 표본", value: (row: typeof metricRows[number]) => row.current.available ? `${row.current.bandCount}건` : "자료 없음" },
    { label: "84㎡대 중앙값", value: (row: typeof metricRows[number]) => row.current.available ? formatPrice(row.current.bandMedian) : "자료 없음" },
  ];
  const actions = d.nextActions ?? d.nextSteps.map((check, index) => ({ priority: (index === 0 ? "first" : index < 3 ? "next" : "monitor") as "first" | "next" | "monitor", title: check, reason: "기존 보고서에 기록된 확인 순서입니다.", check, sourceIds: [] }));
  const finalChapter = 4 + d.regions.length;
  const sourceGroups = evidence.reduce<GuideEvidence[][]>((groups, source) => {
    const shared = source.kind === "data" ? groups.find((group) => group[0].kind === "data" && group[0].url === source.url && group[0].title === source.title && group[0].checked === source.checked && group[0].dateLabel === source.dateLabel) : undefined;
    if (shared) shared.push(source); else groups.push([source]);
    return groups;
  }, []);

  return <article className="guide-document">
    {tools && <div className="guide-doc-tools">{tools}</div>}
    <div className="guide-doc-page guide-doc-front">
      <header className="guide-doc-cover">
        <div className="guide-doc-mast"><b>집노트 <span>ZIPNOTE</span></b><span>REGIONAL RESEARCH / {metrics?.edition ?? checked.slice(0, 7)}</span></div>
        <p className="guide-doc-edition">{sample ? "공개 예시 · 크레딧 차감 없음" : "내 지역 비교 보고서 · AI 작성"}</p>
        <h1>{d.title}</h1>
        <p className="guide-doc-summary">{d.summary}</p>
        <div className="guide-doc-meta"><span>{d.regions.map((region) => region.name).join(" · ")}</span><span>{periodLabel}</span><span>자료 확인 {date(checked)}</span></div>
      </header>
      <section className="guide-doc-executive" aria-labelledby="guide-conclusions">
        <p className="guide-doc-kicker">THE READING IN THREE POINTS</p><h2 id="guide-conclusions">먼저 읽을 결론</h2>
        <ol className="guide-doc-findings">{d.keyFindings.slice(0, 3).map((finding, index) => <li key={index}>
          <span className="guide-doc-number">0{index + 1}</span><div><h3>{finding.title ?? `결론 ${index + 1}`}</h3>
            {finding.evidence ? <p><b className="guide-doc-label">근거</b>{finding.evidence} {cite(finding.sourceIds)}</p> : <p>{finding.text} {cite(finding.sourceIds)}</p>}
            {finding.interpretation && <p><b className="guide-doc-label">해석</b>{finding.interpretation}</p>}
            {finding.action && <p className="guide-doc-action-line"><b>다음 행동</b>{finding.action}</p>}
          </div>
        </li>)}</ol>
        {d.keyFindings.length > 3 && <div className="guide-doc-legacy-findings"><h3>함께 확인할 내용</h3><ul>{d.keyFindings.slice(3).map((finding, index) => <li key={index}>{finding.text} {cite(finding.sourceIds)}</li>)}</ul></div>}
        <p className="guide-doc-note">{sample ? "이 보고서는 2026.12.07 확인 자료로 편집한 고정 공개 예시입니다. " : "이 보고서는 아래에 표시한 자료 확인 시점의 리서치입니다. "}사실·해석·조건을 구별해 읽고, 실제 후보 주소와 최신 원문으로 결정을 좁혀가세요.</p>
      </section>
    </div>

    <section className="guide-doc-page">
      <Chapter number={2} category="SIDE BY SIDE" title="지역을 같은 기준에 놓으면" lead="비교 기준을 먼저 맞추고, 차이가 내 선택에 어떤 의미가 있는지 읽습니다." />
      {metrics ? <>
        <div className="guide-doc-table-wrap"><table className="guide-doc-table"><caption>표 1. {periodLabel} · 일반 매매, 취소·권리 거래 제외</caption><thead><tr><th scope="col">비교 기준</th>{metricRows.map((row) => <th key={row.code} scope="col">{row.name}</th>)}</tr></thead><tbody>{compareRows.map((item) => <tr key={item.label}><th scope="row">{item.label}</th>{metricRows.map((row) => <td key={row.code}>{item.value(row)}</td>)}</tr>)}</tbody></table></div>
        <div className="guide-doc-mobile-matrix">{compareRows.map((item) => <div key={item.label}><h3>{item.label}</h3><dl>{metricRows.map((row) => <div key={row.code}><dt>{row.name}</dt><dd>{item.value(row)}</dd></div>)}</dl></div>)}</div>
        <p className="guide-doc-note">84㎡대는 전용 84㎡ 이상 85㎡ 미만입니다. 두 중앙값의 차이는 동일 주택의 가격 차이나 상승률이 아닙니다. {cite(metricRows.map((row) => row.sourceId))}</p>
      </> : <p className="guide-doc-note">이전 보고서에는 도표로 대조할 수 있는 보관 자료가 없습니다. 본문의 출처와 표본을 확인하세요. 수치가 확인되지 않은 항목은 비워 두었습니다.</p>}
      <div className="guide-doc-comparisons">{d.comparison.map((row, index) => <div className="guide-doc-comparison" key={index}>
        <div className="guide-doc-comparison-title"><h3>{row.topic}</h3><span>{row.kind === "fact" ? "확인한 사실" : "해석"}</span></div>
        <dl>{row.notes.map((note) => <div key={note.code}><dt>{d.regions.find((region) => region.code === note.code)?.name ?? note.code}</dt><dd>{note.text}</dd></div>)}</dl>
        {row.meaning && <p><b>차이의 의미</b> {row.meaning}</p>}{row.nextCheck && <p className="guide-doc-action-line"><b>확인 행동</b>{row.nextCheck}</p>}{cite(row.sourceIds)}
      </div>)}</div>
    </section>

    <section className="guide-doc-page">
      <Chapter number={3} category="WHAT THE NUMBERS SHOW" title="거래량보다 거래 구성을 함께" lead="확인한 계약 자료로 전체 거래와 84㎡대 표본을 나눠 비교합니다. 단지 집중은 전체 건수를 해석할 때 함께 봅니다." />
      {metrics ? <>
        <figure className="guide-doc-chart"><figcaption><span>그림 1 · 계약 건수</span><h3>얼마나 거래됐는가</h3></figcaption>{metricRows.map((row) => <div className="guide-doc-chart-group" key={row.code}><h4>{row.name}</h4><Bar label={periodName(row.current.month)} value={row.current.available ? row.current.count : null} maximum={maxCount} suffix="건" /><Bar label={periodName(row.previous.month)} value={row.previous.available ? row.previous.count : null} maximum={maxCount} suffix="건" previous />{!comparablePeriod(row) && <small>전체 기간이 맞지 않아 증감률은 계산하지 않습니다.</small>}</div>)}</figure>
        <figure className="guide-doc-chart"><figcaption><span>그림 2 · 전용 84㎡ 이상 85㎡ 미만</span><h3>같은 면적대라도 표본은 다릅니다</h3></figcaption>{metricRows.map((row) => <div className="guide-doc-chart-group" key={row.code}><h4>{row.name} <small>{periodName(row.current.month)} {row.current.bandCount}건 / {periodName(row.previous.month)} {row.previous.bandCount}건</small></h4><Bar label={periodName(row.current.month)} value={row.current.available ? row.current.bandMedian : null} maximum={maxMedian} suffix="" formatValue={money} /><Bar label={periodName(row.previous.month)} value={row.previous.available ? row.previous.bandMedian : null} maximum={maxMedian} suffix="" formatValue={money} previous /></div>)}</figure>
        <div className="guide-doc-concentration"><h3>전체 건수를 읽기 전에, 거래 집중을 확인하세요</h3>{metricRows.map((row) => {
          const share = largestComplexShare(row);
          return <div key={row.code}><div><p><b>{row.name}</b> {row.largestComplex ? `${row.largestComplex.dong} ${row.largestComplex.name}` : "단지 분포 없음"}</p><small>{row.largestComplex ? `${row.largestComplex.count} / 전체 ${row.current.count}건` : ""}</small></div><strong>{share === null ? "자료 없음" : `${share.toFixed(1)}%`}</strong></div>;
        })}<p className="guide-doc-note"><b>읽는 기준</b> 최근 계약은 신고가 더해질 수 있으며 거래량은 인기도 순위가 아닙니다. 중앙값은 그달 거래의 가운데 값으로, 단지·연식·층 구성이 달라 동일 주택 가격의 변화로 읽지 않습니다. 집중도는 가장 많은 한 단지의 비중입니다. 해당 단지의 면적·거래 조건을 함께 확인하세요. {cite(metricRows.map((row) => row.sourceId))}</p></div>
      </> : <div className="guide-doc-empty"><h3>보존된 수치 근거가 없습니다</h3><p>당시 계약 기간과 숫자를 아래 출처에서 다시 확인해야 합니다. 문장에 적힌 수치만으로 비교 도표를 채우지 않았습니다.</p></div>}
    </section>

    {d.regions.map((region, index) => <section className="guide-doc-page" key={region.code}>
      <Chapter number={4 + index} category="PROJECTS & CHANGES" title={`${region.name}, 무엇이 확인됐나`} lead={region.overview} />
      <h3 className="guide-doc-section-title">정비사업 · 단계와 미확정 항목</h3>
      {region.developments.map((project, projectIndex) => <div className="guide-doc-project" key={projectIndex}>
        <div className="guide-doc-project-top"><div><p>공식 자료 기준</p><h3>{project.name}</h3></div><strong>{project.stage}</strong></div>
        <p>{project.fact} {cite(project.sourceIds)}</p>{project.asOf && <p className="guide-doc-source-date">기준·확인 시점 {project.asOf}</p>}
        <dl><div><dt>이번에 확인한 변화</dt><dd>{project.change ?? "이전 확인본과의 단계 변화는 이전 보고서에서 별도 검증하지 않았습니다."}</dd></div><div><dt>아직 확정하지 못한 것</dt><dd>{project.unconfirmed?.join(" · ") ?? "후속 인가·착공·입주 일정과 개별 부담금은 최신 공식 문서로 확인해야 합니다."}</dd></div><div><dt>다음 확인</dt><dd>{project.nextCheck}</dd></div></dl>
      </div>)}
      <h3 className="guide-doc-section-title">최근 공고·소식 · 사실과 해석</h3>
      {region.news.map((news, newsIndex) => <div className="guide-doc-news" key={newsIndex}><h3>{news.title}</h3><p><b className="guide-doc-label">확인 내용</b>{news.fact} {cite(news.sourceIds)}</p><p><b className="guide-doc-label">해석</b>{news.interpretation}</p></div>)}
      <div className="guide-doc-two-column"><div><h3>관심을 가질 이유</h3><ul>{region.strengths.map((item) => <li key={item}>{item}</li>)}</ul></div><div><h3>판단에 남은 빈칸</h3><ul>{region.limitations.map((item) => <li key={item}>{item}</li>)}</ul></div></div>
    </section>)}

    <section className="guide-doc-page">
      <Chapter number={finalChapter} category="CONDITIONS & DECISION SIGNALS" title="어떤 신호가 나오면 판단을 바꿀까" lead="아래는 확정된 전망이 아닙니다. 현재 판단을 유지하거나 다시 비교할 조건입니다." />
      {d.scenarios.map((scenario) => <div key={scenario.name} className="guide-doc-scenario"><div><span>{scenario.name}</span><h3>{scenario.name === "기준" ? "현재 확인한 범위에서 비교를 계속한다" : scenario.name === "개선" ? "확인 가능한 조건이 좋아질 때 다시 본다" : "조건이 불리해지면 범위를 다시 좁힌다"}</h3></div><p>{scenario.interpretation}</p><ul>{scenario.conditions.map((condition) => <li key={condition}>{condition}</li>)}</ul>{scenario.signals ? <dl>{scenario.signals.map((signal, index) => <div key={index}><dt>관찰할 신호</dt><dd>{signal.signal} {cite(signal.sourceIds)}<p><b>확인되면</b> {signal.response}</p></dd></div>)}</dl> : <p className="guide-doc-note">이전 보고서에는 판단을 바꿀 신호가 별도로 정리되어 있지 않습니다. 위 조건이 공식 자료에서 확인되는지 점검하세요.</p>}<p className="guide-doc-note"><b>남은 불확실성</b> {scenario.uncertainty}</p></div>)}
    </section>

    <section className="guide-doc-page">
      <Chapter number={finalChapter + 1} category="YOUR NEXT DECISION" title="다음 행동, 무엇부터 확인할까" lead="보고서를 더 읽는 것보다, 아래 확인 결과를 남기는 것이 다음 비교의 출발점입니다." />
      <ol className="guide-doc-next-actions">{actions.map((action, index) => <li key={index}><span>{priorityLabel[action.priority]}</span><div><h3>{action.title}</h3><p>{action.reason}</p><p className="guide-doc-action-line"><b>확인·기록</b>{action.check}</p>{cite(action.sourceIds)}</div></li>)}</ol>
      <div className="guide-doc-limitations"><h3>이 보고서가 아직 답하지 못하는 것</h3><ul>{d.limitations.map((limit) => <li key={limit}>{limit}</li>)}</ul></div>
      <nav className="guide-doc-related" aria-label="후속 조사"><Link href="/research">후보 단지 비교 →</Link>{metricRows.map((row) => <Link key={row.code} href={`/monthly/${metrics!.edition}/${row.code}`}>{row.name} 월간 보고서 →</Link>)}</nav>
    </section>

    <section className="guide-doc-page guide-doc-sources">
      <Chapter number={finalChapter + 2} category="SOURCES & METHODOLOGY" title="자료와 작성 기준" lead="숫자의 계약 기간, 문서의 발행·수정 시점, 확인한 날짜를 따로 보존합니다." />
      <div className="guide-doc-method"><p><b>거래 자료</b> {periodLabel}. 일반 아파트 매매를 집계하며 취소·권리 거래를 제외합니다. 거래량·중앙값은 발행 당시 고정 원본에서 계산했고, 이후 신고·취소·정정이 반영될 수 있습니다.</p><p><b>해석 범위</b> 지역별 집계를 후보 단지의 가격지수나 수요 예측으로 확장하지 않습니다. 공식 단계와 공람·기사·계획을 구분하고 확인되지 않은 일정·가격·개인 대출 가능액을 만들지 않습니다.</p></div>
      <ol>{sourceGroups.map((group) => {
        const source = group[0];
        return <li key={source.id}><div>{group.map((entry) => <span id={`guide-source-${entry.id}`} key={entry.id}>[{entry.id}] {group.length > 1 ? d.regions.find((region) => region.code === entry.region)?.name : ""}</span>)}<b>{source.kind === "official" ? "공식 자료" : source.kind === "news" ? "보도 자료" : "거래 집계"}</b>{source.publisher && <small>{source.publisher}</small>}</div><a href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a><p>{source.dateLabel ?? `${source.dateType === "updated" ? "수정일" : source.dateType === "published" ? "발행일" : "원문 날짜"} ${source.published ?? "확인되지 않음"} · 자료 확인 ${source.checked}`}</p>{source.retrieval === "verified-source" && <p className="guide-doc-source-note">{source.excerpt}</p>}{source.retrieval === "search-excerpt" && <small>검색 결과의 제목·발췌를 근거로 사용했습니다. 계약 전 원문 전체와 최신 공고를 확인하세요.</small>}</li>;
      })}</ol>
      <p className="guide-doc-note">{sample ? "AI가 작성하고 자료를 대조한 고정 공개 예시이며 실시간 생성 결과가 아닙니다. " : "AI 작성 결과의 해석과 조건은 향후 가격·사업 진행을 보장하지 않습니다. "}개별 매물의 권리관계·입주 가능일·생활 동선은 해당 기관·중개 상담·현장에서 추가 확인해야 합니다.</p>
      <div className="guide-doc-end"><b>집노트</b><span>관심 지역의 변화에서, 다음 확인까지.</span></div>
    </section>
  </article>;
}
