import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";
import { FeedbackIpRateLimiter } from "@/lib/rate-limiter";
import { scrubStellarAddresses } from "@/lib/sentry-scrubber";

const MAX_BODY_BYTES = 8 * 1024;
const limiter = new FeedbackIpRateLimiter();

function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown"
  );
}

/** CSP reporting endpoint: validates input, rate-limits, and logs a scrubbed summary. */
export async function POST(req: Request) {
  const ip = clientIp(req);
  if (limiter.check(ip) !== null) {
    return NextResponse.json({ error: "Too many reports." }, { status: 429 });
  }

  const contentType = req.headers.get("content-type") ?? "";
  if (!/application\/(csp-report|reports\+json)/i.test(contentType)) {
    return NextResponse.json({ error: "Invalid content type." }, { status: 415 });
  }
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request body too large." }, { status: 413 });
  }

  let raw: string;
  try {
    raw = await req.text();
  } catch {
    return NextResponse.json({ error: "Invalid body." }, { status: 400 });
  }
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request body too large." }, { status: 413 });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const entry =
    typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)["csp-report"] ?? parsed
      : parsed;
  const report = typeof entry === "object" && entry !== null ? (entry as Record<string, unknown>) : {};
  const summary = {
    directive: scrubStellarAddresses(String(report["violated-directive"] ?? report.effectiveDirective ?? "unknown")).slice(0, 120),
    disposition: scrubStellarAddresses(String(report.disposition ?? "unknown")).slice(0, 40),
    source: scrubStellarAddresses(String(report["source-file"] ?? report.source ?? "unknown")).slice(0, 120),
  };

  Sentry.captureMessage("CSP violation report", {
    level: "warning",
    extra: { csp: summary },
  });
  return NextResponse.json({ ok: true });
}
