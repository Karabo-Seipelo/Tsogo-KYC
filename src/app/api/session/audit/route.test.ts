import { expect, test } from "vitest";
import { createMemoryStore } from "@/lib/store/memoryStore";
import { POST as createSession } from "../route";
import { POST } from "./route";

test("AC-08.2 audit entries append on the session", async () => {
  const created = await createSession(
    new Request("http://localhost:3000/api/session", {
      method: "POST",
      headers: { host: "localhost:3000", origin: "http://localhost:3000" },
    }),
  );
  const session = sessionCookie(created);
  const entry = {
    at: new Date().toISOString(),
    from: "idle",
    to: "deviceSelection",
    event: "START",
  };

  const response = await POST(
    new Request("http://localhost:3000/api/session/audit", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        cookie: `session=${session}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(entry),
    }),
  );

  expect(response.status).toBe(204);
  const stored = await createMemoryStore().get(`session:${session}`);
  expect(stored).toMatchObject({ audit: [entry] });
});

function sessionCookie(response: Response) {
  const header = response.headers
    .getSetCookie()
    .find((line) => line.toLowerCase().startsWith("session="));
  if (!header) {
    throw new Error("session cookie was not set");
  }
  return header.split(";")[0]?.slice("session=".length) ?? "";
}
