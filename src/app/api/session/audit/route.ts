import { NextResponse } from "next/server";
import { logRequest } from "@/lib/analytics/requestLog";
import type { AuditEntry } from "@/lib/analytics/audit";
import { requestOrigin } from "@/lib/http/requestHost";
import { createSessionStore } from "@/lib/store/redisStore";
import { kycStates } from "@/machines/kycMachine.types";

const sessionTtlSeconds = 15 * 60;

export async function POST(request: Request) {
  const log = { step: null as string | null, errorCode: null as string | null };
  return logRequest(request, () => appendAudit(request, log), log);
}

async function appendAudit(request: Request, log: { step: string | null }) {
  if (!originAllowed(request)) {
    return new NextResponse(null, { status: 403 });
  }

  const sessionId = readSessionId(request);
  if (!sessionId) {
    return new NextResponse(null, { status: 401 });
  }

  const body: unknown = await request.json();
  if (!isAuditEntry(body)) {
    return new NextResponse(null, { status: 400 });
  }

  const store = createSessionStore();
  const existing = await store.get(`session:${sessionId}`);
  if (!isRecord(existing)) {
    return new NextResponse(null, { status: 401 });
  }

  const audit = Array.isArray(existing.audit) ? [...existing.audit] : [];
  audit.push(body);
  await store.set(
    `session:${sessionId}`,
    { ...existing, audit },
    sessionTtlSeconds,
  );
  log.step = typeof existing.step === "string" ? existing.step : null;
  return new NextResponse(null, { status: 204 });
}

function isAuditEntry(value: unknown): value is AuditEntry {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.at === "string" &&
    typeof value.from === "string" &&
    kycStates.includes(value.from as (typeof kycStates)[number]) &&
    typeof value.to === "string" &&
    kycStates.includes(value.to as (typeof kycStates)[number]) &&
    typeof value.event === "string"
  );
}

function originAllowed(request: Request) {
  return request.headers.get("origin") === requestOrigin(request).origin;
}

function readSessionId(request: Request) {
  const header = request.headers.get("cookie");
  if (!header) {
    return null;
  }
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === "session" && rest.length > 0) {
      return rest.join("=");
    }
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
