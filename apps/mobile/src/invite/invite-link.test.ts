import { describe, expect, test } from "bun:test";
import { canHoldInvites, inviteLinkOf, parseInviteLink } from "./invite-link.ts";

const WEB = "https://show-pony.kumiko.rocks";
const OK = { origin: "https://acme.show-pony.kumiko.rocks", slug: "summer-party" };

describe("parseInviteLink", () => {
  test("accepts the plain link", () => {
    expect(parseInviteLink("https://acme.show-pony.kumiko.rocks/e/summer-party", WEB)).toEqual(OK);
  });

  test("tolerates spaces, a missing scheme, a trailing slash, query and hash", () => {
    expect(parseInviteLink("  acme.show-pony.kumiko.rocks/e/summer-party  ", WEB)).toEqual(OK);
    expect(parseInviteLink("https://acme.show-pony.kumiko.rocks/e/summer-party/", WEB)).toEqual(OK);
    expect(
      parseInviteLink("https://acme.show-pony.kumiko.rocks/e/summer-party?utm=1#top", WEB),
    ).toEqual(OK);
    expect(parseInviteLink("HTTPS://ACME.show-pony.kumiko.rocks/e/summer-party", WEB)).toEqual(OK);
  });

  test("finds the link in a whole pasted message", () => {
    const message =
      "Summer Party, July 4, 2027\nhttps://acme.show-pony.kumiko.rocks/e/summer-party";
    expect(parseInviteLink(message, WEB)).toEqual(OK);
  });

  test("decodes a percent-encoded slug", () => {
    expect(parseInviteLink("acme.show-pony.kumiko.rocks/e/f%C3%AAte%20", WEB)?.slug).toBe("fête ");
  });

  test("takes scheme and port of the web address", () => {
    const local = "http://show-pony.localhost:4180";
    expect(parseInviteLink("acme.show-pony.localhost:4180/e/x", local)).toEqual({
      origin: "http://acme.show-pony.localhost:4180",
      slug: "x",
    });
    expect(parseInviteLink("acme.show-pony.localhost/e/x", local)).toBeUndefined();
    expect(parseInviteLink("acme.show-pony.localhost:9999/e/x", local)).toBeUndefined();
  });

  test.each([
    ["a host that merely contains ours", "https://show-pony.kumiko.rocks.evil.com/e/x"],
    ["a foreign host", "https://evil.com/e/x"],
    ["a foreign host with our name in the path", "https://evil.com/show-pony.kumiko.rocks/e/x"],
    ["the bare host without a tenant", "https://show-pony.kumiko.rocks/e/x"],
    ["two subdomain levels", "https://a.b.show-pony.kumiko.rocks/e/x"],
    ["credentials in front of the host", "https://user@acme.show-pony.kumiko.rocks/e/x"],
    ["credentials that hide a foreign host", "https://acme.show-pony.kumiko.rocks@evil.com/e/x"],
    ["a plain email address", "user@host"],
    ["http instead of https", "http://acme.show-pony.kumiko.rocks/e/x"],
    ["another scheme", "ftp://acme.show-pony.kumiko.rocks/e/x"],
    ["a path that is not /e/<slug>", "https://acme.show-pony.kumiko.rocks/x/summer"],
    ["a longer path", "https://acme.show-pony.kumiko.rocks/e/a/b"],
    ["no slug", "https://acme.show-pony.kumiko.rocks/e/"],
    ["a broken escape", "https://acme.show-pony.kumiko.rocks/e/%E0%A4%A"],
    ["a tenant label with a dot trick", "https://.show-pony.kumiko.rocks/e/x"],
    ["a message with only a foreign link", "come to https://evil.com/e/x"],
    ["empty input", "   "],
  ])("rejects %s", (_name, input) => {
    expect(parseInviteLink(input, WEB)).toBeUndefined();
  });

  test("accepts nothing when the web address itself is unusable", () => {
    expect(parseInviteLink("acme.show-pony.kumiko.rocks/e/x", "not a url")).toBeUndefined();
  });
});

describe("canHoldInvites", () => {
  test("a host name can, an IP address and an empty address cannot", () => {
    expect(canHoldInvites("http://show-pony.localhost:4180")).toBe(true);
    expect(canHoldInvites("http://127.0.0.1:4180")).toBe(false);
    expect(canHoldInvites("")).toBe(false);
  });
});

describe("inviteLinkOf", () => {
  test("puts the tenant in front of the web host and escapes the slug", () => {
    expect(inviteLinkOf(WEB, "acme", "summer party")).toBe(
      "https://acme.show-pony.kumiko.rocks/e/summer%20party",
    );
    expect(inviteLinkOf("http://show-pony.localhost:4180/", "acme", "x")).toBe(
      "http://acme.show-pony.localhost:4180/e/x",
    );
  });

  test("a built link parses back to the same event", () => {
    const link = inviteLinkOf(WEB, "acme", "Fête 1/2");
    expect(parseInviteLink(link ?? "", WEB)).toEqual({
      origin: "https://acme.show-pony.kumiko.rocks",
      slug: "Fête 1/2",
    });
  });

  test("has no link without a usable web address", () => {
    expect(inviteLinkOf("", "acme", "x")).toBeUndefined();
    expect(inviteLinkOf("http://127.0.0.1:4180", "acme", "x")).toBeUndefined();
  });

  test("drops www. from the web address", () => {
    expect(inviteLinkOf("https://www.show-pony.app", "acme", "x")).toBe(
      "https://acme.show-pony.app/e/x",
    );
  });
});
