"use client";

import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import type {
  NotificationFrequency,
  Purpose,
  WorkspaceData,
} from "@/lib/domain";
import { formatDate } from "./ui";

export function SettingsView({
  data,
  onSave,
  pending,
}: {
  data: WorkspaceData;
  onSave: (profile: WorkspaceData["profile"]) => void;
  pending: boolean;
}) {
  const [purpose, setPurpose] = useState<Purpose>(data.profile.purpose);
  const [frequency, setFrequency] = useState<NotificationFrequency>(
    data.profile.notificationFrequency,
  );
  const [important, setImportant] = useState(data.profile.importantAlerts);
  const planLabel =
    data.subscription.plan === "free"
      ? "무료 베타"
      : data.subscription.plan === "pro"
        ? "Pro"
        : "Premium";

  return (
    <div className="zn-settings">
      <section
        className="zn-settings-main"
        aria-labelledby="preference-heading"
      >
        <header className="zn-settings-heading">
          <h2 id="preference-heading">이용 설정</h2>
          <p>관심 목적과 브리핑 수신 설정을 관리합니다.</p>
        </header>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSave({
              purpose,
              notificationFrequency: frequency,
              importantAlerts: important,
            });
          }}
        >
          <div className="zn-setting-row">
            <label className="field-label" htmlFor="observation-purpose">
              어떤 목적으로 보고 있나요?
            </label>
            <div className="zn-setting-control">
              <select
                className="form-input"
                id="observation-purpose"
                value={purpose}
                disabled={pending}
                onChange={(event) => setPurpose(event.target.value as Purpose)}
              >
                <option value="move">보유한 집에서 갈아타기</option>
                <option value="invest">투자 후보 비교</option>
                <option value="observe">관심 지역 꾸준히 살펴보기</option>
              </select>
              <p className="settings-note">
                브리핑을 읽는 목적에 맞게 선택해 주세요.
              </p>
            </div>
          </div>
          <fieldset className="zn-setting-fieldset" disabled={pending}>
            <legend className="field-label">브리핑 수신 주기</legend>
            <div className="zn-frequency-options">
              {(
                [
                  {
                    value: "daily",
                    label: "평일 매일",
                    detail: "그날 확인한 변화",
                  },
                  {
                    value: "weekly",
                    label: "주 1회",
                    detail: "한 주의 주요 변화",
                  },
                  {
                    value: "off",
                    label: "웹에서만 보기",
                    detail: "이메일 수신 안 함",
                  },
                ] as const
              ).map((option) => (
                <label className="zn-frequency-option" key={option.value}>
                  <input
                    type="radio"
                    name="frequency"
                    value={option.value}
                    checked={frequency === option.value}
                    onChange={() => setFrequency(option.value)}
                    aria-label={option.label}
                  />
                  <span>
                    <strong>{option.label}</strong>
                    <small>{option.detail}</small>
                  </span>
                </label>
              ))}
            </div>
            <p className="settings-note">
              현재는 수신 설정만 저장하며, 정기 이메일 발송은 준비 중입니다.
            </p>
          </fieldset>
          <div className="zn-setting-row">
            <div>
              <label className="field-label" htmlFor="important-alerts">
                중요한 변경과 정정 알림
              </label>
              <p className="settings-note">
                기존 정보가 바뀌거나 정정됐을 때의 수신 설정입니다.
              </p>
            </div>
            <label className="zn-checkbox-control" htmlFor="important-alerts">
              <input
                id="important-alerts"
                type="checkbox"
                checked={important}
                disabled={pending}
                onChange={(event) => setImportant(event.target.checked)}
                aria-label="중요 변경 알림 수신"
              />
              <span>알림 받기</span>
            </label>
          </div>
          <div className="zn-setting-row">
            <span className="field-label">이메일</span>
            <p className="zn-settings-email">
              {data.user?.email ||
                (data.mode === "demo"
                  ? "샘플 화면에서는 이메일을 수집하지 않습니다."
                  : "연결된 이메일이 없습니다.")}
            </p>
          </div>
          <div className="zn-settings-save">
            <button
              className="button button-primary"
              disabled={pending}
              type="submit"
            >
              <Check size={16} aria-hidden="true" />
              {pending ? "저장 중…" : "설정 저장"}
            </button>
            <p className="settings-note">
              {data.mode === "demo"
                ? "샘플 설정은 현재 화면에서만 적용됩니다. 실제 알림은 발송되지 않습니다."
                : "설정을 저장하면 이후에도 유지됩니다. 이메일 발송 시작 시 별도로 안내합니다."}
            </p>
          </div>
        </form>
      </section>

      <aside
        className="zn-settings-subscription"
        aria-labelledby="subscription-heading"
      >
        <header className="zn-settings-heading">
          <h2 id="subscription-heading">나의 구독</h2>
        </header>
        <dl className="zn-current-plan">
          <div>
            <dt>현재 이용 중</dt>
            <dd>{planLabel}</dd>
          </div>
          {data.subscription.renewalDate && (
            <div>
              <dt>이용 기간</dt>
              <dd>{formatDate(data.subscription.renewalDate, true)}까지</dd>
            </div>
          )}
        </dl>
        <div className="zn-upcoming-plan">
          <div className="zn-upcoming-heading">
            <h3>집노트 Pro</h3>
            <span className="badge">출시 예정</span>
          </div>
          <p className="zn-plan-price">
            <strong>
              19,800<span>원</span>
            </strong>
            <span>/ 월 · 예정 요금</span>
          </p>
          <ul className="zn-plan-features">
            <li>
              <Check size={15} aria-hidden="true" />
              관심 지역 최대 3곳의 월간 보고서
            </li>
            <li>
              <Check size={15} aria-hidden="true" />
              AI 이사·매수 비교 가이드 월 1크레딧
            </li>
            <li>
              <Check size={15} aria-hidden="true" />
              월 1회 이메일 · 수신 신청 시
            </li>
          </ul>
          <p className="zn-billing-notice">
            유료 구독은 아직 시작되지 않았어요. <Link href="/pro">지역 리포트 Pro 1개월 무료 체험 →</Link>
          </p>
          <p className="settings-note">
            예정 가격은 부가세 포함입니다. 제공 기능과 출시 일정은 확정 후
            안내하며, 현재 결제는 발생하지 않습니다.
          </p>
        </div>
      </aside>
    </div>
  );
}
