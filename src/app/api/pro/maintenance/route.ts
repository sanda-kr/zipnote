import { NextRequest, NextResponse } from "next/server";
import { purgeExpiredTrialRedemptions } from "@/lib/guide/admin-ledger";
import { maintenanceAuthorized, validMaintenanceSecret } from "@/lib/guide/maintenance-auth";
import { purgeReturningLoginRecords } from "@/lib/research/returning-login";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const json = (value: unknown, status = 200) => NextResponse.json(value, {
  status, headers: { "Cache-Control": "private, no-store" },
});

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!validMaintenanceSecret(secret)) return json({ enabled: false, code: "MAINTENANCE_NOT_CONFIGURED" }, 503);
  if (!maintenanceAuthorized(request.headers.get("authorization"), secret))
    return json({ error: "Unauthorized" }, 401);
  try {
    let removed = 0;
    for (let batch = 0; batch < 5; batch += 1) {
      const [credits, login] = await Promise.all([purgeExpiredTrialRedemptions(200), purgeReturningLoginRecords(200)]);
      if (!credits.enabled || !login.enabled) return json({ enabled: false, code: "ADMIN_NOT_CONFIGURED" }, 503);
      removed += credits.removed + login.removed;
      if (!credits.moreMayRemain && !login.moreMayRemain) return json({ enabled: true, removed, completedAt: new Date().toISOString() });
    }
    return json({ enabled: true, removed, code: "MAINTENANCE_BACKLOG", complete: false }, 503);
  } catch {
    return json({ error: "Maintenance did not complete", code: "MAINTENANCE_FAILED" }, 503);
  }
}
