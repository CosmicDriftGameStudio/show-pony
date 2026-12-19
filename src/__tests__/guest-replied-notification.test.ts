import { describe, expect, test } from "bun:test";
import type {
  NotifyDispatched,
  NotifyFn,
  NotifyOptions,
  NotifyResult,
} from "@cosmicdrift/kumiko-framework/engine";
import { createLogger } from "@cosmicdrift/kumiko-framework/logging";
import { testTenantId } from "@cosmicdrift/kumiko-framework/seeding";
import { listFilterUrlKey } from "@cosmicdrift/kumiko-renderer";
import { showPonyTranslations } from "../features/show-pony/i18n/keys";
import {
  GUEST_REPLIED_TYPE,
  GUEST_REPLIED_VARIABLES,
  guestRepliedEmail,
  guestRepliedInApp,
  guestRepliedTemplate,
  notifyHostsOfReply,
} from "../features/show-pony/lib/guest-replied-notification";
import { notificationLinkForHosts } from "../features/show-pony/lib/notification-target";
import type { EventRow } from "../features/show-pony/schema/event";

const englishTexts: Readonly<Record<string, { readonly en: string }>> = showPonyTranslations;

function translate(key: string, params: Readonly<Record<string, unknown>> = {}): string {
  let text = englishTexts[key]?.en ?? key;
  for (const [name, value] of Object.entries(params)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

describe("guestRepliedTemplate", () => {
  const template = guestRepliedTemplate();

  test("ships an en and a de variant that name the event but no guest", () => {
    expect(Object.keys(template).sort()).toEqual(["de", "en"]);
    for (const locale of ["en", "de"] as const) {
      expect(template[locale]?.meta.subject).toContain("eventTitle");
      expect(template[locale]?.body).not.toContain("guestName");
    }
  });

  test("declares no variable that carries guest data", () => {
    expect(Object.keys(GUEST_REPLIED_VARIABLES).sort()).toEqual([
      "companions",
      "eventTitle",
      "hostAnswer",
      "hostAnswerShort",
    ]);
  });
});

describe("guestRepliedInApp", () => {
  test("links to the guest list filtered to the event", () => {
    const message = guestRepliedInApp(
      { eventId: "ev-1", eventTitle: "Party", status: "yes", companions: "2" },
      { locale: "en", t: translate },
    );
    expect(message["title"]).toBe('New reply for "Party"');
    expect(message["body"]).toBe("A guest is coming. Additional guests: 2");
    expect(message["target"]).toEqual({
      screenId: "showpony:screen:rsvp-list",
      filter: { field: "eventId", value: "ev-1", label: "Party" },
    });
  });

  test("leaves out the companions when the guest brings none", () => {
    const message = guestRepliedInApp(
      { eventId: "ev-1", eventTitle: "Party", status: "no" },
      { locale: "en", t: translate },
    );
    expect(message["body"]).toBe("A guest is not coming.");
  });
});

describe("guestRepliedEmail", () => {
  test("puts the answer and the companions into the subject", () => {
    const render = (data: Record<string, unknown>) =>
      guestRepliedEmail({ eventTitle: "Party", ...data }, { locale: "en", t: translate });
    expect(render({ status: "yes", companions: "2" })).toMatchObject({
      hostAnswer: "A guest is coming",
      hostAnswerShort: "A guest is coming (+2)",
    });
    // The collected mail lists a reply with the same words as the bell.
    const data = { eventTitle: "Party", status: "yes", companions: "2" };
    const { title, body } = guestRepliedInApp(data, { locale: "en", t: translate });
    expect(render(data)).toMatchObject({ title, body });
    expect(String(title)).toContain("Party");
    expect(render({ status: "no" })["hostAnswerShort"]).toBe("A guest is not coming");
    expect(guestRepliedTemplate()["en"]?.meta.subject).toBe("{{eventTitle}}: {{hostAnswerShort}}");
  });
});

describe("notifyHostsOfReply", () => {
  const eventRow: EventRow = {
    id: "ev-1",
    slug: "party",
    title: "Party",
    guestLimit: null,
    startsAt: Temporal.Instant.from("2026-09-12T19:00:00Z"),
  };
  const payload = { eventId: "ev-1", name: "Zelda", status: "maybe", plusN: 1, note: "n" } as const;
  const tenantId = testTenantId(1);

  function recordingNotify(calls: { type: string; options: NotifyOptions }[]): NotifyFn {
    function notify(
      type: string,
      options: NotifyOptions & { immediate: true },
    ): Promise<NotifyDispatched>;
    function notify(type: string, options: NotifyOptions): Promise<NotifyResult>;
    async function notify(type: string, options: NotifyOptions): Promise<NotifyResult> {
      calls.push({ type, options });
      return { kind: "deferred" };
    }
    return notify;
  }

  test("addresses the tenant's admins and passes no guest data", async () => {
    const calls: { type: string; options: NotifyOptions }[] = [];
    await notifyHostsOfReply(
      {
        user: { tenantId },
        notify: recordingNotify(calls),
        obs: { log: createLogger({ level: "error" }) },
      },
      payload,
      eventRow,
    );
    expect(calls).toHaveLength(1);
    expect(calls[0]?.type).toBe(GUEST_REPLIED_TYPE);
    expect(JSON.stringify(calls[0]?.options)).not.toContain("Zelda");
    expect(calls[0]?.options.to).toEqual({ tenant: tenantId, roles: ["TenantAdmin", "Admin"] });
    expect(calls[0]?.options.data?.["target"]).toEqual({
      screenId: "showpony:screen:rsvp-list",
      entityId: "ev-1",
    });
  });
});

describe("notificationLinkForHosts", () => {
  const linkFor = notificationLinkForHosts("https://show-pony.test");
  const args = { tenantId: testTenantId(1) };

  test("opens the guest list with the same filter the in-app entry uses", () => {
    const link = linkFor({ screenId: "showpony:screen:rsvp-list", entityId: "ev-1" }, args);
    const url = new URL(link ?? "");
    expect(url.origin + url.pathname).toBe("https://show-pony.test/host/rsvp-list");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      [listFilterUrlKey("rsvp-list", "eventId")]: "ev-1",
    });
  });

  test("knows no page for another screen or without an event", () => {
    expect(linkFor({ screenId: "showpony:screen:event-edit", entityId: "ev-1" }, args)).toBe(
      undefined,
    );
    expect(linkFor({ screenId: "showpony:screen:rsvp-list" }, args)).toBe(undefined);
  });
});
