import { describe, expect, test } from "bun:test";
import { nextSubmission, parseInviteEvent, rsvpFailureMessageKey } from "./invite-event.ts";

describe("parseInviteEvent", () => {
  test("reads the public fields and treats a zero or missing limit as none", () => {
    const raw = { id: "e1", title: "Party", startsAt: "2027-06-01T18:00:00.000Z", guestLimit: 0 };
    expect(parseInviteEvent(raw)).toEqual({
      id: "e1",
      title: "Party",
      startsAt: "2027-06-01T18:00:00.000Z",
      location: "",
      description: "",
      guestLimit: null,
    });
    expect(parseInviteEvent({ ...raw, guestLimit: 30 })?.guestLimit).toBe(30);
  });

  test("rejects an answer without id or a usable start", () => {
    expect(parseInviteEvent(null)).toBeUndefined();
    expect(parseInviteEvent({ title: "x", startsAt: "2027-06-01T18:00:00Z" })).toBeUndefined();
    expect(parseInviteEvent({ id: "e1", startsAt: "soon" })).toBeUndefined();
  });
});

describe("rsvpFailureMessageKey", () => {
  test("names the server's reason", () => {
    expect(rsvpFailureMessageKey({ code: "rejected", details: { reason: "event_full" } })).toBe(
      "mobile.invite.error.eventFull",
    );
  });

  test("a malformed email address is named", () => {
    expect(rsvpFailureMessageKey({ code: "validation_error" })).toBe(
      "mobile.invite.error.badEmail",
    );
  });

  test("the read-only demo says so instead of asking to try again", () => {
    expect(rsvpFailureMessageKey({ code: "demo_read_only" })).toBe("mobile.invite.error.demo");
  });

  test("a lost connection has its own message, anything else the general one", () => {
    expect(rsvpFailureMessageKey({ code: "network_error" })).toBe("mobile.invite.error.offline");
    expect(rsvpFailureMessageKey({ code: "x", details: { reason: "other" } })).toBe(
      "mobile.invite.error.generic",
    );
  });
});

describe("nextSubmission", () => {
  const sent = { answer: "a", requestId: "first" };
  const newId = () => "second";

  test("keeps the id when the outcome is unknown: network error or server error", () => {
    for (const failedStatus of [0, 500, 503]) {
      expect(nextSubmission({ ...sent, failedStatus }, "a", newId).requestId).toBe("first");
    }
  });

  test("a changed answer gets a new id", () => {
    expect(nextSubmission({ ...sent, failedStatus: 0 }, "b", newId).requestId).toBe("second");
    expect(nextSubmission(undefined, "a", newId).requestId).toBe("second");
  });

  test("the same answer after a rejection gets a new id", () => {
    for (const failedStatus of [400, 422, 429]) {
      expect(nextSubmission({ ...sent, failedStatus }, "a", newId).requestId).toBe("second");
    }
  });
});
