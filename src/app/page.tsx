import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ArrowRight, Check, MapPin, FileText, Sparkles } from "lucide-react";
import { issues, readIssue } from "@/lib/weekly/archive";
import { catalogs } from "@/lib/weekly/catalog";
import { DeskHeader, DeskFoot, Price } from "@/components/property-desk";
import { ProAccess } from "@/components/pro-access";
import { StructuredData } from "@/components/structured-data";
import { absoluteUrl, pageMetadata, siteDescription } from "@/lib/seo";
import "./home.css";

export const metadata = pageMetadata({title: "관심 지역을 깊이 읽는 월간 부동산 리포트", description: siteDescription, path: "/"});

export default async function HomePage() {
  const [[issue], [calendar]] = await Promise.all([issues(), catalogs()]);
  const weekly = await readIssue(issue);
  const lastWeek = weekly.market.weeks.at(-1)!;
  const max = Math.max(...weekly.market.weeks.map((week) => week.n), 1);
  return (
    <>
      <StructuredData data={{"@context": "https://schema.org", "@type": "WebSite", "@id": absoluteUrl("/#website"), name: "집노트", alternateName: "ZIPNOTE", url: absoluteUrl("/"), description: siteDescription, inLanguage: "ko-KR", publisher: { "@type": "Organization", name: "산다" }}} />
      <DeskHeader />
      <main id="main-content" className="zn-home">
        <section className="zn-hero" aria-labelledby="hero-title">
          <Image className="zn-hero-city" src="/images/zipnote-city-editorial.png" alt="" fill sizes="100vw" preload />
          <div className="zn-hero-inner zn-width">
            <div className="zn-hero-copy">
              <p className="zn-kicker"><span /> A CLOSER LOOK AT YOUR NEXT HOME</p>
              <h1 id="hero-title">관심 있는 동네의 변화,<br /><em>한 달에 한 권으로.</em></h1>
              <p className="zn-hero-deck">이사와 매수를 고민하는 당신에게.<br />궁금한 지역의 실거래부터 청약, 다음에 살펴볼 변화까지<br className="zn-desktop-break" /> 차분하게 읽을 수 있는 한 권으로 정리합니다.</p>
              <div className="zn-hero-actions"><Link className="zn-button" href="#start">내 관심 지역 등록하기 <ArrowRight size={17} aria-hidden /></Link><Link className="zn-text-link" href="/monthly/2026-12/11440">이번 달 보고서 읽기 <ArrowUpRight size={16} aria-hidden /></Link></div>
              <p className="zn-hero-assurance"><Check size={14} aria-hidden /> Pro 비교 기능 30일 무료 · 카드 등록·자동 결제 없음</p>
              <div className="zn-hero-regions"><span>이번 달 살펴볼 동네</span><Link href="/monthly/2026-12/11440">마포구</Link><Link href="/monthly/2026-12/11200">성동구</Link><Link href="/monthly/2026-12/11680">강남구</Link></div>
            </div>
            <Link href="/monthly/2026-12/11440" className="zn-report-display" aria-label="2026년 12월 마포구 주택시장 리포트 읽기">
              <div className="zn-book-back" aria-hidden="true"><span>CONTENTS</span><b>01 &nbsp; 한눈에 보는 마포구</b><b>02 &nbsp; 가격대별 거래 분포</b><b>03 &nbsp; 주요 단지와 청약</b><div className="zn-back-lines" /></div>
              <div className="zn-book-cover">
                <div className="zn-book-top"><span>ZIPNOTE RESEARCH</span><span>MONTHLY / 12</span></div>
                <div className="zn-book-title"><small>2026.12</small><h2>마포구<br />주택시장 리포트</h2><p>거래의 숫자 너머,<br />우리 동네의 흐름을 읽다.</p></div>
                <div className="zn-book-chart" aria-hidden="true"><span>서울 아파트 · 최근 12주 거래량</span><div>{weekly.market.weeks.map((week) => <i key={week.start} style={{ height: `${Math.max(4, week.n / max * 100)}%` }} />)}</div><small>{weekly.market.weeks[0].start} — {lastWeek.end}</small></div>
                <div className="zn-book-foot"><b>집노트.</b><span>국토교통부 실거래 자료 기반<br />2026년 11월 계약 · 12월 7일 확인</span></div>
              </div>
              <span className="zn-cover-caption">실제 12월호를 펼쳐보세요 <ArrowUpRight size={14} aria-hidden /></span>
            </Link>
          </div>
          <span className="zn-image-note">도시 이미지: AI 생성</span>
        </section>
        <section className="zn-market-strip zn-width" aria-label="최신 자료 요약">
          <div className="zn-strip-label"><span className="zn-kicker">MARKET NOTES</span><strong>숫자로 보는 이번 주</strong><small>{issue.replaceAll("-", ".")} 기준</small></div>
          <div><span>서울 주간 아파트 거래</span><strong>{lastWeek.n.toLocaleString()}<small>건</small></strong><p>{lastWeek.start.slice(5)}–{lastWeek.end.slice(5)} 계약 · 잠정</p></div>
          <div><span>서울 전용 84㎡대 중앙값</span><strong><Price v={lastWeek.median} /></strong><p>위 계약 주간 표본 {lastWeek.band}건</p></div>
          <div><span>청약 캘린더 수록 공고</span><strong>{calendar.entries.length}<small>건</small></strong><p>{calendar.checked} 확인 · 선별 수록</p></div>
        </section>
        <section className="zn-editorial zn-width">
          <div className="zn-section-heading"><div><p className="zn-kicker">THE MONTHLY EDITION</p><h2>우리 동네를 읽는 새로운 습관</h2></div><Link href="/monthly">서울 25개 구 모두 보기 <ArrowUpRight size={16} aria-hidden /></Link></div>
          <div className="zn-edition-grid">{[{code:"11440",name:"마포구",title:["거래가 모이는 곳에서","지역의 변화를 읽습니다."],tag:"2026년 11월 실거래",color:"forest"},{code:"11200",name:"성동구",title:["익숙한 동네도","숫자로 보면 달라집니다."],tag:"가격대·면적별 거래",color:"sage"},{code:"11680",name:"강남구",title:["평균 너머의 차이,","단지별로 짚어봅니다."],tag:"주요 단지·청약 일정",color:"sand"}].map((region) => <Link key={region.code} href={`/monthly/2026-12/${region.code}`} className={`zn-edition zn-edition-${region.color}`}><div className="zn-edition-art"><span>ZIPNOTE / MONTHLY</span><h3>{region.name}<br />주택시장 리포트</h3><div className="zn-edition-number">12<span>2026</span></div><span>SEOUL · {region.name}</span></div><div className="zn-edition-meta"><span>{region.tag}</span><strong>{region.title.map((text)=><span key={text}>{text}</span>)}</strong><small>12월호 읽기 <ArrowUpRight size={15} aria-hidden /></small></div></Link>)}</div>
          <p className="zn-source-note">국토교통부 신고 자료를 계약일 기준으로 집계합니다. 신고 시차·취소·정정과 거래 구성 변화에 따라 수치가 달라질 수 있습니다.</p>
        </section>
        <section className="zn-purpose-band"><div className="zn-width zn-purpose-inner"><div><p className="zn-kicker">ONE SUBSCRIPTION, TWO WAYS TO READ</p><h2>꾸준히 살펴보고,<br />결정할 때 더 깊이.</h2><p>월간 리포트로 변화를 놓치지 않고,<br />지역을 좁힐 때는 한 번의 깊은 조사를.</p><Link className="zn-text-link" href="/pricing">월 19,800원 상품 구성 보기 <ArrowRight size={16} aria-hidden /></Link></div><div className="zn-product-columns"><article><span className="zn-product-icon"><FileText size={23} aria-hidden /></span><span className="zn-overline">01 / MONTHLY</span><h3>관심 지역 월간 리포트</h3><p>실거래·거래량·가격대·청약을 같은 기준으로 읽습니다. 지난달과 무엇이 달라졌는지 확인하세요.</p><Link href="/monthly">이번 달 발행호 <ArrowUpRight size={15} aria-hidden /></Link></article><article><span className="zn-product-icon"><Sparkles size={23} aria-hidden /></span><span className="zn-overline">02 / RESEARCH GUIDE</span><h3>이사·매수 AI 가이드</h3><p>2~3개 지역의 정비사업, 공개 자료와 최근 뉴스를 조사해 지역별 쟁점과 향후 시나리오를 정리하는 보고서입니다.</p><small>출시 준비 · 월 1회 사용권 · 미사용분 이월 없음</small><Link href="/guide">보고서 구성 살펴보기 <ArrowUpRight size={15} aria-hidden /></Link></article></div></div></section>
        <section className="zn-tools-grid zn-width"><div className="zn-calendar-block"><div className="zn-section-heading"><div><p className="zn-kicker">DATES TO NOTE</p><h2>같이 챙겨볼 청약 일정</h2></div><Link href="/calendar">전체 일정 <ArrowUpRight size={15} aria-hidden /></Link></div><div className="zn-notice-list">{calendar.entries.slice(0,4).map((entry)=> <Link href={`/calendar/${entry.id}`} key={entry.id}><div><small>{entry.region} · {entry.kind}</small><strong>{entry.name}</strong></div><ArrowUpRight size={18} aria-hidden /></Link>)}</div><p className="zn-source-note">{calendar.checked} 확인. 신청 자격과 일정 변경은 각 모집기관 원문을 확인하세요.</p></div><div className="zn-compare-callout"><MapPin size={25} strokeWidth={1.4} aria-hidden /><p className="zn-kicker">YOUR SHORTLIST</p><h2>동네에서 단지까지,<br />후보를 좁혀보세요.</h2><p>관심 아파트의 최근 실제 계약과 자금 계획을 나란히 비교해 볼 수 있습니다.</p><Link className="zn-button zn-button-outline" href="/research">내 후보 비교하기 <ArrowRight size={16} aria-hidden /></Link><Link className="zn-subtle-link" href={`/weekly/${issue}`}>이번 주 시장 브리핑 읽기 ↗</Link></div></section>
        <section id="start" className="zn-start zn-width" aria-labelledby="start-title"><div className="zn-start-copy"><p className="zn-kicker">BEGIN WITH YOUR NEIGHBORHOOD</p><h2 id="start-title">내가 궁금한 지역부터<br />시작해 보세요.</h2><p>이메일과 관심 있는 서울 지역을 등록하면<br />30일 동안 Pro 비교 기능을 이용할 수 있습니다.</p><ul><li><Check size={16} aria-hidden /> 카드 등록과 자동 결제가 없습니다.</li><li><Check size={16} aria-hidden /> 관심 지역은 최대 3곳까지 저장합니다.</li><li><Check size={16} aria-hidden /> 월간 이메일 수신 신청은 별도로 선택합니다.</li></ul><p className="zn-start-note">월간 보고서는 지금 웹에서 읽을 수 있습니다.<br />이메일 정기 발송과 AI 가이드는 출시 준비 중입니다.</p></div><div className="zn-signup"><ProAccess compact /></div></section>
      </main>
      <DeskFoot />
    </>
  );
}
