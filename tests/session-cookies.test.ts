import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest, NextResponse } from "next/server";
import { applySessionCookies } from "../src/lib/supabase/proxy";

const cacheHeaders = {
  "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
  Expires: "0",
  Pragma: "no-cache",
};

test("a refreshed session reaches the current server request and the browser", () => {
  const request = new NextRequest("https://zipnote.example/dashboard", {
    headers: { cookie: "sb-project-auth-token=expired; preference=weekly" },
  });
  const previous = NextResponse.next({ request });
  const response = applySessionCookies(request, previous, [{
    name: "sb-project-auth-token", value: "refreshed",
    options: { path: "/", secure: true, sameSite: "lax" },
  }], cacheHeaders);

  const forwardedCookies = response.headers.get("x-middleware-request-cookie");
  assert.equal(forwardedCookies, request.headers.get("cookie"));
  assert.match(forwardedCookies ?? "", /sb-project-auth-token=refreshed/);
  assert.match(forwardedCookies ?? "", /preference=weekly/);
  assert.doesNotMatch(forwardedCookies ?? "", /expired/);
  assert.equal(response.cookies.get("sb-project-auth-token")?.value, "refreshed");
  assert.equal(response.cookies.get("sb-project-auth-token")?.secure, true);
});

test("first cookies and repeated writes preserve cache protection and earlier cookies", () => {
  const request = new NextRequest("https://zipnote.example/login");
  const initial = NextResponse.next({ request });
  initial.headers.set("X-Request-Id", "request-1");
  const first = applySessionCookies(request, initial, [{
    name: "sb-project-auth-token", value: "refreshed", options: { path: "/" },
  }], cacheHeaders);
  assert.ok(first.headers.get("x-middleware-override-headers")?.split(",").includes("cookie"));

  // The SDK supplies empty headers after its first cookie write in a request.
  const second = applySessionCookies(request, first, [{
    name: "sb-project-auth-token-code-verifier", value: "verifier", options: { path: "/" },
  }], {});
  assert.equal(second.headers.get("x-middleware-request-cookie"), request.headers.get("cookie"));
  assert.match(second.headers.get("x-middleware-request-cookie") ?? "", /code-verifier=verifier/);
  assert.equal(second.cookies.get("sb-project-auth-token")?.value, "refreshed");
  assert.equal(second.cookies.get("sb-project-auth-token-code-verifier")?.value, "verifier");
  assert.equal(second.headers.get("Cache-Control"), cacheHeaders["Cache-Control"]);
  assert.equal(second.headers.get("Expires"), "0");
  assert.equal(second.headers.get("Pragma"), "no-cache");
  assert.equal(second.headers.get("X-Request-Id"), "request-1");
});
