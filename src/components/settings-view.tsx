"use client";

import { useState } from "react";
import { Check, Mail } from "lucide-react";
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
  return (
    <div className="settings-grid">
      <section className="panel settings-panel">
        <h2>내게 맞는 집노트</h2>
        <p>관찰 목적과 소식을 받아볼 주기를 설정해 주세요.</p>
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
          <div className="settings-fields">
            <div className="field">
              <label htmlFor="observation-purpose">
                어떤 목적으로 보고 있나요?
              </label>
              <select
                id="observation-purpose"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as Purpose)}
              >
                <option value="move">보유한 집에서 갈아타기</option>
                <option value="invest">투자 후보 비교</option>
                <option value="observe">관심 지역 꾸준히 살펴보기</option>
              </select>
            </div>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="field-label">브리핑 수신 주기</legend>
              <div className="frequency-options">
                {(
                  [
                    { value: "daily", label: "평일 매일" },
                    { value: "weekly", label: "주 1회" },
                    { value: "off", label: "웹에서만 보기" },
                  ] as const
                ).map((option) => (
                  <label className="frequency-option" key={option.value}>
                    <input
                      type="radio"
                      name="frequency"
                      value={option.value}
                      checked={frequency === option.value}
                      onChange={() => setFrequency(option.value)}
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="toggle-field">
              <div>
                <span className="field-label">중요한 변경과 정정 알림</span>
                <p>중요한 정보가 바뀔 때 알림을 받아볼지 선택해요.</p>
              </div>
              <input
                type="checkbox"
                checked={important}
                onChange={(e) => setImportant(e.target.checked)}
                aria-label="중요 변경 알림 수신"
              />
            </label>
            <div>
              <span className="field-label">이메일</span>
              <p className="settings-note" style={{ marginTop: 6 }}>
                {data.user?.email ||
                  "샘플 화면에서는 이메일을 수집하지 않아요."}
              </p>
            </div>
          </div>
          <button
            className="button button-primary"
            disabled={pending}
            type="submit"
          >
            <Check size={15} />
            {pending ? "저장 중…" : "설정 저장"}
          </button>
          <p className="settings-note">
            {data.mode === "demo"
              ? "샘플에서 바꾼 설정은 이 화면에서만 적용돼요."
              : "지금은 알림 수신 설정을 저장할 수 있어요. 정기 이메일 발송은 서비스 준비가 끝난 뒤 별도로 안내할게요."}
          </p>
        </form>
      </section>
      <aside className="panel settings-panel">
        <span className="badge badge-green">
          {data.subscription.plan === "free"
            ? "무료 베타"
            : data.subscription.plan.toUpperCase()}
        </span>
        <h2 style={{ marginTop: 15 }}>나의 구독</h2>
        <p>
          {data.subscription.plan === "free"
            ? "기본 기능을 먼저 경험해 보세요."
            : "현재 구독 상태를 확인하세요."}
        </p>
        {data.subscription.renewalDate && (
          <p className="settings-note">
            현재 이용 기간: {formatDate(data.subscription.renewalDate, true)}
            까지
          </p>
        )}
        <div
          style={{
            borderTop: "1px solid var(--line)",
            marginTop: 24,
            paddingTop: 23,
          }}
        >
          <p className="eyebrow">COMING NEXT</p>
          <h3 style={{ fontSize: 18, fontWeight: 700 }}>집노트 Pro</h3>
          <div className="plan-price">
            19,900<small> 원 / 월 · 출시 예정</small>
          </div>
          <ul className="plan-features">
            <li>
              <Check size={15} />
              관심 지역·단지 지속 추적
            </li>
            <li>
              <Check size={15} />
              개인화 브리핑과 주간 리포트
            </li>
            <li>
              <Check size={15} />
              중요한 변화와 정정 알림
            </li>
          </ul>
          <div className="sample-strip">
            <Mail size={14} />
            유료 구독은 아직 시작되지 않았어요.
          </div>
          <p className="settings-note">
            예정 가격은 부가세 포함이며, 기능과 출시 일정이 정해지면 안내합니다.
            현재 결제는 발생하지 않습니다.
          </p>
        </div>
      </aside>
    </div>
  );
}
