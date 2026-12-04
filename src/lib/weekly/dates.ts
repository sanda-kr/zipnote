export const shift = (iso: string, days: number) =>
  new Date(Date.parse(iso + "T00:00:00Z") + days * 86400000)
    .toISOString()
    .slice(0, 10);
export function mondayFor(now = new Date()) {
  const local = new Date(now.getTime() + 9 * 3600000);
  const today = local.toISOString().slice(0, 10);
  const offset = (local.getUTCDay() + 6) % 7;
  return shift(
    today,
    -offset - (offset === 0 && local.getUTCHours() < 8 ? 7 : 0),
  );
}
export function assertMonday(s: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(s) ||
    new Date(s + "T00:00:00Z").getUTCDay() !== 1 ||
    shift(s, 0) !== s
  )
    throw Error("발행 기준일은 한국시간 월요일이어야 합니다.");
}
