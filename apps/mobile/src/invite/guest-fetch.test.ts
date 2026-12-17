import { expect, test } from "bun:test";
import { guestFetch } from "./guest-fetch.ts";

test("sends the language and the given headers, but never cookies", async () => {
  let sent: RequestInit | undefined;
  const send = guestFetch("de", async (_input, init) => {
    sent = init;
    return new Response("{}");
  });
  await send("https://acme.show-pony.kumiko.rocks/api/write", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  const headers = new Headers(sent?.headers);
  expect(headers.get("X-Locale")).toBe("de");
  expect(headers.get("Content-Type")).toBe("application/json");
  expect(sent?.credentials).toBe("omit");
  expect(sent?.method).toBe("POST");
});
