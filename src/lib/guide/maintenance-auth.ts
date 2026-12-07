import { timingSafeEqual } from "node:crypto";

export function validMaintenanceSecret(secret: unknown): secret is string {
  return typeof secret === "string" && /^[A-Za-z0-9._~-]{32,256}$/.test(secret);
}

export function maintenanceAuthorized(header: string | null, secret: unknown) {
  if (!validMaintenanceSecret(secret) || typeof header !== "string") return false;
  const expected = Buffer.from("Bearer " + secret);
  const supplied = Buffer.from(header);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}
