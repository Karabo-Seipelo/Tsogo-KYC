import { NextResponse } from "next/server";
import { logRequest } from "@/lib/analytics/requestLog";
import { requestOrigin } from "@/lib/http/requestHost";
import { createSessionStore } from "@/lib/store/redisStore";

const sessionTtlSeconds = 15 * 60;
const kinds = new Set(["passport", "nationalId", "driversLicence"]);

export async function POST(request: Request) {
  const log = { step: null as string | null, errorCode: null as string | null };
  return logRequest(request, () => saveType(request, log), log);
}

async function saveType(request: Request, log: { step: string | null }) {
  if (!originAllowed(request)) {
    return new NextResponse(null, { status: 403 });
  }

  const sessionId = readSessionId(request);
  if (!sessionId) {
    return new NextResponse(null, { status: 401 });
  }

  const body: unknown = await request.json();
  if (
    !isRecord(body) ||
    typeof body.type !== "string" ||
    !kinds.has(body.type)
  ) {
    return new NextResponse(null, { status: 400 });
  }

  const store = createSessionStore();
  const existing = await store.get(`session:${sessionId}`);
  if (!isRecord(existing)) {
    return new NextResponse(null, { status: 401 });
  }

  await store.set(
    `session:${sessionId}`,
    { ...existing, documentType: body.type },
    sessionTtlSeconds,
  );
  log.step = typeof existing.step === "string" ? existing.step : null;
  return NextResponse.json({ ok: true });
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
