import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";
import { getSupabaseConfig } from "./config";

/** Keep fresh request cookies and all response cookies across repeated writes. */
export function applySessionCookies(
  request: NextRequest,
  previous: NextResponse,
  cookiesToSet: Parameters<SetAllCookies>[0],
  headers: Parameters<SetAllCookies>[1],
): NextResponse {
  cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
  const response = NextResponse.next({ request });
  previous.headers.forEach((value, key) => {
    // Internal middleware headers encode the old request. Copying them would
    // replace the refreshed Cookie header sent to Server Components/actions.
    if (key !== "set-cookie" && !key.startsWith("x-middleware-")) response.headers.set(key, value);
  });
  previous.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
  // Supabase emits these cache protections only on the first setAll call.
  Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
  return response;
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  const config = getSupabaseConfig();
  if (!config) return response;

  const supabase = createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        response = applySessionCookies(request, response, cookiesToSet, headers);
      },
    },
  });

  // Refresh verified claims immediately. Server pages/actions additionally verify
  // the user against Auth; the proxy is not the authorization boundary.
  await supabase.auth.getClaims();
  return response;
}
