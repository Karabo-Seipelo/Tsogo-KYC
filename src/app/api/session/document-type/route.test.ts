import { expect, test } from "vitest";
import { createMemoryStore } from "@/lib/store/memoryStore";
import { GET as readStatus } from "../status/route";
import { POST as createSession } from "../route";
import { POST } from "./route";

test("AC-05.9 document type is stored on the session", async () => {
  const created = await createSession(
    new Request("http://localhost:3000/api/session", {
      method: "POST",
      headers: { host: "localhost:3000", origin: "http://localhost:3000" },
    }),
  );
  const session = sessionCookie(created);
  const response = await POST(
    new Request("http://localhost:3000/api/session/document-type", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        cookie: `session=${session}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ type: "nationalId" }),
    }),
  );

  expect(response.status).toBe(200);
  await expect(
    createMemoryStore().get(`session:${session}`),
  ).resolves.toMatchObject({ documentType: "nationalId" });
  const status = await readStatus(
    new Request("http://localhost:3000/api/session/status", {
      headers: { cookie: `session=${session}` },
    }),
  );
  expect(await status.json()).toMatchObject({ documentType: "nationalId" });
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
