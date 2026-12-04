"use client";
export function PrintWeekly() {
  return (
    <button type="button" onClick={() => window.print()}>
      인쇄 · PDF 저장
    </button>
  );
}
