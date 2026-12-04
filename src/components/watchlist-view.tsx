"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeftRight, Check, Plus, Search, Trash2, X } from "lucide-react";
import type { Complex, WatchKind } from "@/lib/domain";
import { EmptyState } from "./ui";

type WatchFilter = WatchKind | "all";
type WatchSort = "added" | "name" | "district";

function matchesQuery(complex: Complex, query: string) {
  const text = `${complex.name} ${complex.district} ${complex.address}`
    .normalize("NFKC")
    .toLocaleLowerCase("ko-KR");
  return text.includes(
    query.trim().normalize("NFKC").toLocaleLowerCase("ko-KR"),
  );
}

export function WatchlistView({
  watchlist,
  onAdd,
  onRemove,
  pending = false,
  compact = false,
}: {
  watchlist: Complex[];
  onAdd: () => void;
  onRemove?: (complex: Complex) => void;
  pending?: boolean;
  compact?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<WatchFilter>("all");
  const [sort, setSort] = useState<WatchSort>("added");
  const scrollHintId = useId();
  const filtered = watchlist
    .filter(
      (complex) =>
        matchesQuery(complex, query) &&
        (filter === "all" || complex.kind === filter),
    )
    .toSorted((a, b) =>
      sort === "added" ? 0 : a[sort].localeCompare(b[sort], "ko"),
    );
  const hasSamplePrices = watchlist.some(
    (complex) => complex.isSample && complex.samplePrice,
  );
  const columnCount = 5 + Number(hasSamplePrices) + Number(!!onRemove);

  if (!watchlist.length)
    return (
      <EmptyState
        title="등록한 관심 단지가 없습니다"
        description="보유 주택이나 비교할 단지를 등록하면 같은 항목으로 확인할 수 있습니다."
        action={
          <button className="button button-primary" onClick={onAdd}>
            <Plus size={16} />
            관심 단지 추가
          </button>
        }
      />
    );

  return (
    <div className={`zn-watchlist${compact ? " zn-watchlist-compact" : ""}`}>
      {!compact && (
        <div className="zn-watchlist-toolbar">
          <label className="zn-search-field">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="단지명 또는 지역 검색"
              aria-label="관심 단지 검색"
            />
          </label>
          <div
            className="zn-watch-filters"
            role="group"
            aria-label="관심 단지 구분"
          >
            {(
              [
                ["all", "전체"],
                ["owned", "보유"],
                ["candidate", "매수 후보"],
              ] as const
            ).map(([value, label]) => (
              <button
                className={filter === value ? "is-selected" : ""}
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                key={value}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="zn-sort-field">
            <span className="sr-only">관심 단지 정렬</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as WatchSort)}
            >
              <option value="added">등록 순</option>
              <option value="name">단지명 순</option>
              <option value="district">지역명 순</option>
            </select>
          </label>
        </div>
      )}
      <div className="zn-table-caption">
        <span aria-live="polite">
          {compact
            ? `${watchlist.length}개 단지`
            : `${filtered.length}개 결과 · 전체 ${watchlist.length}개 단지`}
        </span>
        <span>
          {hasSamplePrices
            ? "표시된 금액은 가상 예시입니다"
            : "등록된 단지 기본 정보"}
        </span>
      </div>
      <p className="zn-table-mobile-hint" id={scrollHintId}>
        <ArrowLeftRight size={14} aria-hidden="true" />
        {hasSamplePrices
          ? "가로로 밀어 예시 금액과 준공 정보를 확인하세요."
          : "가로로 밀어 준공 정보와 세대수를 확인하세요."}
      </p>
      <div
        className="zn-table-scroll"
        tabIndex={0}
        role="region"
        aria-label="관심 단지 비교 표, 가로로 스크롤 가능"
        aria-describedby={scrollHintId}
      >
        <table className="zn-watch-table">
          <caption className="sr-only">관심 단지 기본 정보 비교</caption>
          <thead>
            <tr>
              <th scope="col">단지 / 지역</th>
              <th scope="col">구분</th>
              <th scope="col">전용면적</th>
              <th scope="col" className="zn-number">
                준공
              </th>
              <th scope="col" className="zn-number">
                세대수
              </th>
              {hasSamplePrices && (
                <th scope="col" className="zn-number">
                  예시 거래금액
                </th>
              )}
              {onRemove && (
                <th scope="col" className="zn-management-heading">
                  관리
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {filtered.map((complex) => (
              <tr key={complex.id}>
                <th scope="row">
                  <span className="zn-complex-name">{complex.name}</span>
                  <span className="zn-complex-region">
                    {complex.district}
                    {complex.isSample ? " · 가상 단지" : ""}
                  </span>
                </th>
                <td>
                  <span
                    className={`zn-watch-kind${complex.kind === "owned" ? " is-owned" : ""}`}
                  >
                    {complex.kind === "owned" ? "보유" : "매수 후보"}
                  </span>
                </td>
                <td>
                  {complex.areaLabel.replace(/^전용\s*/, "") || "확인 중"}
                </td>
                <td className="zn-number">
                  {complex.builtYear ? `${complex.builtYear}년` : "—"}
                </td>
                <td className="zn-number">
                  {complex.households
                    ? complex.households.toLocaleString("ko-KR")
                    : "—"}
                </td>
                {hasSamplePrices && (
                  <td className="zn-number zn-price">
                    {complex.isSample ? complex.samplePrice || "—" : "—"}
                  </td>
                )}
                {onRemove && (
                  <td className="zn-remove-cell">
                    <button
                      className="zn-icon-button"
                      disabled={pending}
                      onClick={() => onRemove(complex)}
                      aria-label={`${complex.name} 관심 목록에서 삭제`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {!filtered.length && (
              <tr>
                <td colSpan={columnCount} className="zn-no-results">
                  일치하는 단지가 없습니다. 검색어나 구분을 변경해 주세요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {!compact && (
        <p className="zn-table-note">
          거래금액은 면적·층·계약일에 따라 달라집니다. 가격을 비교할 때는 거래
          조건을 함께 확인하세요.
        </p>
      )}
    </div>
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
  const filtered = catalog.filter((complex) => matchesQuery(complex, query));
  const ids = new Set(watchlist.map((complex) => complex.id));
  return (
    <dialog
      ref={dialog}
      className="zn-modal"
      aria-labelledby="add-watchlist-title"
      aria-describedby="add-watchlist-description"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        ) {
          onClose();
        }
      }}
    >
      <div className="zn-modal-header">
        <h2 id="add-watchlist-title">관심 단지 추가</h2>
        <button className="zn-icon-button" aria-label="닫기" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      <p id="add-watchlist-description" className="zn-modal-description">
        보유 주택과 매수 후보를 구분해 등록합니다.
      </p>
      <div className="zn-modal-controls">
        <label className="zn-search-field">
          <Search size={17} aria-hidden="true" />
          <input
            autoFocus
            type="search"
            aria-label="단지명 또는 지역 검색"
            placeholder="단지명 또는 지역을 검색하세요"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="zn-kind-field">
          <span>등록 구분</span>
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as WatchKind)}
          >
            <option value="candidate">매수 후보</option>
            <option value="owned">보유한 집</option>
          </select>
        </label>
      </div>
      <div className="zn-catalog-count" aria-live="polite">
        검색 결과 {filtered.length}건
      </div>
      <div className="zn-catalog-list">
        {filtered.length ? (
          filtered.map((complex) => (
            <div className="zn-catalog-item" key={complex.id}>
              <div>
                <strong>{complex.name}</strong>
                <p>
                  {complex.district} · {complex.areaLabel}
                  {complex.isSample ? " · 가상 예시" : ""}
                </p>
              </div>
              <button
                className="button button-secondary"
                disabled={pending || ids.has(complex.id)}
                onClick={() => onAdd(complex, kind)}
                aria-label={`${complex.name} ${ids.has(complex.id) ? "등록됨" : "추가"}`}
              >
                {ids.has(complex.id) ? <Check size={14} /> : <Plus size={14} />}
                {ids.has(complex.id) ? "등록됨" : "추가"}
              </button>
            </div>
          ))
        ) : (
          <div className="zn-catalog-empty">
            <strong>
              {catalog.length
                ? "검색 결과가 없습니다"
                : "등록 가능한 단지 정보를 준비 중입니다"}
            </strong>
            <p>
              {catalog.length
                ? "단지명이나 지역을 다시 확인해 주세요."
                : "단지 정보가 준비되면 이곳에서 검색하고 등록할 수 있습니다."}
            </p>
          </div>
        )}
      </div>
      <div className="zn-modal-footer">
        <span>등록한 단지는 관심 단지에서 관리할 수 있습니다.</span>
        <button className="button button-secondary" onClick={onClose}>
          완료
        </button>
      </div>
    </dialog>
  );
}
