"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Check,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { Complex, WatchKind } from "@/lib/domain";
import { EmptyState } from "./ui";
import { Sparkline } from "./sparkline";

export function WatchCard({
  complex,
  onRemove,
}: {
  complex: Complex;
  onRemove?: () => void;
}) {
  return (
    <article className="watch-card">
      <div className="watch-card-top">
        <div>
          <h3>{complex.name}</h3>
          <p className="watch-card-location">
            {complex.district} · {complex.areaLabel}
          </p>
        </div>
        {onRemove ? (
          <button
            className="icon-button"
            onClick={onRemove}
            aria-label={`${complex.name} 관심 목록에서 삭제`}
          >
            <Trash2 size={14} />
          </button>
        ) : (
          <span
            className={`badge ${complex.kind === "owned" ? "badge-green" : "badge-neutral"}`}
          >
            {complex.kind === "owned" ? "보유" : "관심"}
          </span>
        )}
      </div>
      {complex.isSample && complex.samplePrice ? (
        <div className="watch-price-row">
          <div>
            <strong>{complex.samplePrice}</strong>
            <p>
              예시 거래 가격{" "}
              {complex.sampleChange && (
                <span className="watch-change">
                  {complex.sampleChange.startsWith("-") ? (
                    <ArrowDownRight size={10} />
                  ) : (
                    <ArrowUpRight size={10} />
                  )}
                  {complex.sampleChange}
                </span>
              )}
            </p>
          </div>
          {complex.sampleSeries && <Sparkline points={complex.sampleSeries} />}
        </div>
      ) : (
        <p className="watch-live-meta">
          {complex.builtYear
            ? `${complex.builtYear}년 준공`
            : "준공 정보 확인 중"}
          {complex.households
            ? ` · ${complex.households.toLocaleString()}세대`
            : ""}
        </p>
      )}
      <div className="watch-card-footer">
        <span>
          {complex.isSample
            ? "가상 단지 · 예시 데이터"
            : "공개 자료 기반으로 관찰"}
        </span>
        <span>
          {onRemove
            ? complex.kind === "owned"
              ? "보유 단지"
              : "매수 후보"
            : "관찰 중"}
        </span>
      </div>
    </article>
  );
}

export function WatchlistView({
  watchlist,
  onAdd,
  onRemove,
}: {
  watchlist: Complex[];
  onAdd: () => void;
  onRemove: (complex: Complex) => void;
}) {
  if (!watchlist.length)
    return (
      <EmptyState
        title="첫 번째 관심 단지를 담아보세요"
        description="보유한 집과 매수 후보를 함께 등록하면 비교를 이어갈 수 있어요."
        action={
          <button className="button button-primary" onClick={onAdd}>
            <Plus size={16} />
            관심 단지 추가
          </button>
        }
      />
    );
  return (
    <>
      <div className="watchlist-grid">
        {watchlist.map((complex) => (
          <WatchCard
            complex={complex}
            key={complex.id}
            onRemove={() => onRemove(complex)}
          />
        ))}
      </div>
      <section className="panel comparison">
        <div className="comparison-header">
          <h2>나란히 보면 더 잘 보여요</h2>
          <p>
            등록한 단지 중 앞의 3곳을 같은 항목으로 비교해 보세요. 거래 조건에
            따라 가격은 달라질 수 있어요.
          </p>
        </div>
        <div className="table-wrap">
          <table>
            <caption className="sr-only">관심 단지 기본 정보 비교</caption>
            <thead>
              <tr>
                <th scope="col">비교 항목</th>
                {watchlist.slice(0, 3).map((c) => (
                  <th key={c.id} scope="col">
                    {c.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ["지역", (c: Complex) => c.district],
                ["전용면적", (c: Complex) => c.areaLabel],
                [
                  "준공",
                  (c: Complex) =>
                    c.builtYear ? `${c.builtYear}년` : "자료 없음",
                ],
                [
                  "세대수",
                  (c: Complex) =>
                    c.households
                      ? `${c.households.toLocaleString()}세대`
                      : "자료 없음",
                ],
                [
                  "구분",
                  (c: Complex) =>
                    c.kind === "owned" ? "보유 단지" : "매수 후보",
                ],
              ].map(([label, render]) => (
                <tr key={label as string}>
                  <th scope="row">{label as string}</th>
                  {watchlist.slice(0, 3).map((c) => (
                    <td key={c.id}>{(render as (c: Complex) => string)(c)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export function AddWatchlistDialog({
  catalog,
  watchlist,
  pending,
  onAdd,
  onClose,
}: {
  catalog: Complex[];
  watchlist: Complex[];
  pending: boolean;
  onAdd: (complex: Complex, kind: WatchKind) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<WatchKind>("candidate");
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const filtered = catalog.filter((c) =>
    `${c.name} ${c.district} ${c.address}`.includes(query.trim()),
  );
  const ids = new Set(watchlist.map((c) => c.id));
  return (
    <dialog
      ref={dialog}
      className="modal"
      aria-labelledby="add-watchlist-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-heading">
        <h2 id="add-watchlist-title">관심 단지를 담아보세요</h2>
        <button className="icon-button" aria-label="닫기" onClick={onClose}>
          <X size={19} />
        </button>
      </div>
      <p>보유한 집과 매수 후보를 함께 관찰할 수 있어요.</p>
      <label className="input-wrap">
        <Search size={17} />
        <input
          autoFocus
          type="search"
          aria-label="단지명 또는 지역 검색"
          placeholder="단지명 또는 지역을 검색하세요"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <label className="kind-row">
        어떤 집인가요?
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as WatchKind)}
        >
          <option value="candidate">매수 후보</option>
          <option value="owned">보유한 집</option>
        </select>
      </label>
      <div className="catalog-list">
        {filtered.length ? (
          filtered.map((c) => (
            <div className="catalog-item" key={c.id}>
              <div>
                <strong>{c.name}</strong>
                <p>
                  {c.district} · {c.areaLabel}
                  {c.isSample ? " · 예시 단지" : ""}
                </p>
              </div>
              <button
                className="button button-secondary button-small"
                disabled={pending || ids.has(c.id)}
                onClick={() => onAdd(c, kind)}
              >
                {ids.has(c.id) ? (
                  <>
                    <Check size={14} />
                    등록됨
                  </>
                ) : (
                  <>
                    <Plus size={14} />
                    추가
                  </>
                )}
              </button>
            </div>
          ))
        ) : (
          <div className="empty-state">
            <Building2 size={22} />
            <h3>
              {catalog.length
                ? "일치하는 단지를 찾지 못했어요"
                : "단지 목록을 준비하고 있어요"}
            </h3>
            <p>
              {catalog.length
                ? "다른 단지명이나 지역으로 검색해 보세요."
                : "공개 데이터 연결이 완료되면 검색과 등록을 시작할 수 있어요."}
            </p>
          </div>
        )}
      </div>
    </dialog>
  );
}
