import assert from "node:assert/strict";
import test from "node:test";
import { maintenanceAuthorized, validMaintenanceSecret } from "../src/lib/guide/maintenance-auth";

test("정리 작업은 충분히 긴 헤더 안전 비밀값과 정확한 Bearer 인증만 허용한다", () => {
  const secret = "test-only-maintenance-secret-1234567890";
  assert.equal(validMaintenanceSecret(secret), true);
  assert.equal(maintenanceAuthorized("Bearer " + secret, secret), true);
  assert.equal(maintenanceAuthorized(null, secret), false);
  assert.equal(maintenanceAuthorized("Bearer " + secret + "x", secret), false);
  assert.equal(maintenanceAuthorized("Basic " + secret, secret), false);
  assert.equal(maintenanceAuthorized("Bearer short", "short"), false);
  assert.equal(validMaintenanceSecret(secret + "\n"), false);
  assert.equal(validMaintenanceSecret(undefined), false);
});
