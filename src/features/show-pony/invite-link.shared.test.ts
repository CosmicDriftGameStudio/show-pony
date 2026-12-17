import { expect, test } from "bun:test";
import { inviteLinkOf } from "./invite-link.shared";

test("puts the tenant key in front of the base domain and the slug under /e/", () => {
  expect(
    inviteLinkOf({ appOrigin: "https://show-pony.app", tenantKey: "acme", slug: "summer-party" }),
  ).toBe("https://acme.show-pony.app/e/summer-party");
});

test("drops a www prefix and keeps scheme and port", () => {
  expect(
    inviteLinkOf({
      appOrigin: "http://www.show-pony.localhost:3000",
      tenantKey: "acme",
      slug: "a",
    }),
  ).toBe("http://acme.show-pony.localhost:3000/e/a");
});

test("escapes characters that are not URL-safe in the slug", () => {
  expect(
    inviteLinkOf({ appOrigin: "https://show-pony.app", tenantKey: "acme", slug: "a b/c" }),
  ).toBe("https://acme.show-pony.app/e/a%20b%2Fc");
});
