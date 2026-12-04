import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import type { Database } from "@/lib/database.types";
import { getSupabaseConfig } from "./config";

/** Keep the same response when returning, so auth cookies/cache headers survive. */
export function createRouteClient(request: NextRequest, response: NextResponse) {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Supabase public configuration is missing.");
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });
}
