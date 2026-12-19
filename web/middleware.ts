import { NextResponse, type NextRequest } from "next/server";
// @ts-expect-error - JS helper has no declaration; runtime import is valid.
import { buildSecurityHeaders } from "./lib/security-headers.mjs";

/** Generates a per-request CSP nonce and applies the full security header set. */
export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID()).replace(/=+$/, "");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  for (const { key, value } of buildSecurityHeaders(process.env, nonce)) {
    response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
