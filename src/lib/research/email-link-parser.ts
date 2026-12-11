/** Email action codes stay in memory and are never persisted or sent as referrers. */
export function emailCodeFromLink(value: string, apiKey: string): string | null {
  try {
    let url = new URL(value);
    for (let depth = 0; depth < 4; depth++) {
      const code = url.searchParams.get("oobCode"), mode = url.searchParams.get("mode"), key = url.searchParams.get("apiKey");
      if (mode === "signIn" && code && (!key || key === apiKey) && code.length >= 16 && code.length <= 2048 && !/[\s\u0000-\u001f\u007f]/.test(code)) return code;
      const nested = url.searchParams.get("link") ?? url.searchParams.get("deep_link_id");
      if (!nested) break;
      url = new URL(nested);
    }
  } catch { /* A malformed link never starts authentication. */ }
  return null;
}

/** Separate mailbox proof may be in the final URL or Firebase's continueUrl. */
export function loginProofFromLink(value: string): string | null {
  const pending = [value];
  for (let depth = 0; depth < 8 && pending.length; depth++) {
    try {
      const url = new URL(pending.shift()!);
      const proof = url.searchParams.get("loginProof");
      if (proof && /^[a-f0-9]{64}$/.test(proof)) return proof;
      for (const key of ["continueUrl", "link", "deep_link_id"]) {
        const nested = url.searchParams.get(key);
        if (nested) pending.push(nested);
      }
    } catch { /* Malformed input never supplies mailbox proof. */ }
  }
  return null;
}
