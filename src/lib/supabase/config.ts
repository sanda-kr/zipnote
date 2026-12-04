export function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || key.startsWith("sb_secret_")) return null;
  try {
    const parsed = new URL(url);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
    if (parsed.username || parsed.password || (parsed.protocol !== "https:" && !(local && parsed.protocol === "http:"))) return null;
    if (key.startsWith("sb_publishable_")) return { url, key };
    // Local Supabase stacks may provide legacy anon JWTs. Reject privileged JWTs.
    const payload = key.split(".")[1];
    if (payload && JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))).role === "anon") return { url, key };
  } catch {
    return null;
  }
  return null;
}

export function isSupabaseConfigured(): boolean { return getSupabaseConfig() !== null; }
