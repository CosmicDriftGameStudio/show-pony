// A guest reply reaches the hosts of the tenant it was sent to, through the notification core:
// inbox entry always, mail only once a host switches the category on. The guest's own
// confirmation carries an unsubscribe link.

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { createBrandingFeature } from "@cosmicdrift/kumiko-bundled-features/branding";
import { createInMemoryTransport } from "@cosmicdrift/kumiko-bundled-features/channel-email";
import { InAppQueries } from "@cosmicdrift/kumiko-bundled-features/channel-in-app";
import {
  configValuesTable,
  createConfigAccessorFactory,
  createConfigFeature,
  createConfigResolver,
} from "@cosmicdrift/kumiko-bundled-features/config";
import { createCryptoShreddingFeature } from "@cosmicdrift/kumiko-bundled-features/crypto-shredding";
import {
  createDeliveryTestContext,
  createUnsubscribeRoutes,
  DeliveryHandlers,
  DeliveryQueries,
} from "@cosmicdrift/kumiko-bundled-features/delivery";
import { createManagedPagesFeature } from "@cosmicdrift/kumiko-bundled-features/managed-pages";
import { seedNotificationTemplates } from "@cosmicdrift/kumiko-bundled-features/template-resolver/seeding";
import { TenantQueries } from "@cosmicdrift/kumiko-bundled-features/tenant";
import { seedTenant, setupAppTestStack } from "@cosmicdrift/kumiko-dev-server/testing";
import { configureBlindIndexKey } from "@cosmicdrift/kumiko-framework/crypto";
import { selectMany } from "@cosmicdrift/kumiko-framework/db";
import type {
  NotifyDispatched,
  NotifyFn,
  NotifyOptions,
  NotifyResult,
  SessionUser,
} from "@cosmicdrift/kumiko-framework/engine";
import {
  createTestEnvelopeCipher,
  resetBlindIndexKeyForTests,
} from "@cosmicdrift/kumiko-testing/helpers";
import { type TestStack, unsafePushTables } from "@cosmicdrift/kumiko-testing/stack";
import { rsvpTable, showPonyFeature } from "../features/show-pony/feature";
import { GUEST_REPLIED_TYPE } from "../features/show-pony/lib/guest-replied-notification";
import {
  eventTitleOfTarget,
  notificationLinkForHosts,
} from "../features/show-pony/lib/notification-target";
import { tierAssignmentTable } from "../features/show-pony/tier-resolver";
import { deliveryFeatures } from "./delivery-stack";
import { hostRoutingAnonymousAccess, hostRoutingFeatures } from "./host-routing-stack";

const configResolver = createConfigResolver();
const emailTransport = createInMemoryTransport();

const BASE_DOMAIN = "show-pony.test";
const LINK_BASE = `https://${BASE_DOMAIN}`;
const UNSUBSCRIBE_SECRET = "notifications-test-unsubscribe-secret";
const GUEST_NAME = "Zelda Quuxington";
const GUEST_EMAIL = "zelda@guests.example";
const GUEST_NOTE = "allergic to pineapple";

const failing = { hostNotification: false };

// Wraps the real notify so one notification type can be made to throw.
function failingForHostNotification(inner: NotifyFn): NotifyFn {
  function notify(
    type: string,
    options: NotifyOptions & { immediate: true },
  ): Promise<NotifyDispatched>;
  function notify(type: string, options: NotifyOptions): Promise<NotifyResult>;
  function notify(type: string, options: NotifyOptions): Promise<NotifyResult> {
    if (failing.hostNotification && type === GUEST_REPLIED_TYPE) {
      throw new Error("notify unavailable");
    }
    return inner(type, options);
  }
  return notify;
}

type InboxResult = { readonly rows: readonly Record<string, unknown>[]; readonly total: number };

let stack: TestStack;
let acmeHostname: string;
let acmeEventId: string;
let acmeHost: SessionUser;
let acmeTenantAdmin: SessionUser;
let globexHost: SessionUser;

beforeAll(() => {
  configureBlindIndexKey(Buffer.alloc(32, 7).toString("base64"));
});
afterAll(() => resetBlindIndexKeyForTests());

async function submit(payload: Record<string, unknown>) {
  const response = await stack.http.raw(
    "POST",
    "/api/write",
    { type: "showpony:write:rsvp:submit", payload },
    { Host: acmeHostname },
  );
  await stack.drainJobs();
  return response;
}

function reply(extra: Record<string, unknown> = {}) {
  return submit({
    eventId: acmeEventId,
    name: GUEST_NAME,
    status: "yes",
    plusN: 2,
    note: GUEST_NOTE,
    ...extra,
  });
}

const inboxOf = (user: SessionUser) =>
  stack.http.queryOk<InboxResult>(InAppQueries.inbox, {}, user);

beforeEach(async () => {
  failing.hostNotification = false;
  const cipher = createTestEnvelopeCipher();
  stack = await setupAppTestStack(
    [
      ...hostRoutingFeatures(BASE_DOMAIN),
      createConfigFeature(),
      createBrandingFeature(),
      createManagedPagesFeature({ resolveApexTenant: async () => null }),
      ...deliveryFeatures(emailTransport, {
        notificationLinkFor: notificationLinkForHosts(LINK_BASE),
        notificationSubjectFor: eventTitleOfTarget,
      }),
      createCryptoShreddingFeature(),
      showPonyFeature,
    ],
    {
      ...hostRoutingAnonymousAccess,
      // The send job puts the button into the mail; a mail sent inline has none.
      jobs: { consumerLane: "worker" },
      extraRoutes: [...createUnsubscribeRoutes({ secret: UNSUBSCRIBE_SECRET })],
      extraContext: (deps) => {
        const delivery = createDeliveryTestContext(deps, {
          addressCipher: cipher,
          tenantUserIdsQuery: TenantQueries.resolveUserIds,
          unsubscribeLinks: { secret: UNSUBSCRIBE_SECRET, baseUrl: LINK_BASE },
        });
        const realNotifyFactory = delivery["_notifyFactory"];
        if (typeof realNotifyFactory !== "function")
          throw new Error("delivery context lacks notify");
        return {
          ...delivery,
          _notifyFactory: (...args: readonly unknown[]) =>
            failingForHostNotification(realNotifyFactory(...args)),
          configResolver,
          configAccessorFactory: createConfigAccessorFactory(deps.registry, configResolver),
        };
      },
    },
  );
  await unsafePushTables(stack.db, {
    configValuesTable,
    tier_assignments: tierAssignmentTable,
  });
  await seedNotificationTemplates(stack.db, stack.registry);
  const acme = await seedTenant(stack, { name: "Acme", persist: true });
  const globex = await seedTenant(stack, { name: "Globex", persist: true });
  acmeHostname = `${acme.key}.${BASE_DOMAIN}`;
  acmeHost = (await acme.addUser(["Admin"], { email: "host@acme.example" })).session;
  acmeTenantAdmin = (await acme.addUser(["TenantAdmin"], { email: "second@acme.example" })).session;
  globexHost = (await globex.addUser(["Admin"], { email: "host@globex.example" })).session;

  const event = await stack.http.writeOk<{ id: string }>(
    "showpony:write:event:create",
    {
      title: "Rooftop Launch Party",
      slug: "rooftop-notifications",
      startsAt: "2026-09-12T19:00:00.000Z",
      guestLimit: 50,
    },
    acmeHost,
  );
  acmeEventId = event.id;
});

afterEach(async () => {
  emailTransport.sent.length = 0;
  await stack?.cleanup();
});

const mailsTo = (address: string) => emailTransport.sent.filter((mail) => mail.to === address);

function switchEmail(user: SessionUser, category: string, enabled: boolean) {
  return stack.http.writeOk(
    DeliveryHandlers.setPreference,
    { notificationType: `category:${category}`, channel: "email", enabled },
    user,
  );
}

describe("host notification for a guest reply", () => {
  test("lands in the inbox of both admins of the tenant and of nobody else", async () => {
    expect((await reply()).status).toBe(200);

    expect((await inboxOf(acmeHost)).total).toBe(1);
    expect((await inboxOf(acmeTenantAdmin)).total).toBe(1);
    expect((await inboxOf(globexHost)).total).toBe(0);
  });

  test("names the event and the answer, but not the guest", async () => {
    await reply({ email: GUEST_EMAIL });
    const [row] = (await inboxOf(acmeHost)).rows;
    const text = JSON.stringify(row);

    expect(text).toContain("Rooftop Launch Party");
    expect(text).toContain("A guest is coming. Additional guests: 2");
    for (const secret of [GUEST_NAME, "Zelda", GUEST_EMAIL, GUEST_NOTE]) {
      expect(text).not.toContain(secret);
    }
  });

  test("sends no mail by default, and a mail with an unsubscribe link once the category is on", async () => {
    await reply();
    expect(mailsTo("host@acme.example")).toHaveLength(0);

    await switchEmail(acmeHost, "guest-replies", true);
    await reply({ email: undefined, name: "Someone Else" });

    const [mail] = mailsTo("host@acme.example");
    expect(mail).toBeDefined();
    expect(mail?.subject).toBe("Rooftop Launch Party: A guest is coming (+2)");
    expect(mail?.html).toContain("Additional guests");
    expect(mail?.headers?.["List-Unsubscribe"]).toContain("/api/delivery/unsubscribe?token=");
    expect(mail?.html).toContain(`${LINK_BASE}/host/rsvp-list`);
    expect(mail?.html).toContain(acmeEventId);
    const content = `${mail?.subject}${mail?.html}${mail?.text}`;
    for (const secret of [GUEST_NAME, "Someone Else", GUEST_NOTE]) {
      expect(content).not.toContain(secret);
    }
    expect(mailsTo("second@acme.example")).toHaveLength(0);
  });

  test("the delivery log names the event a reply belongs to", async () => {
    await reply();
    const log = await stack.http.queryOk<{ rows: readonly Record<string, unknown>[] }>(
      DeliveryQueries.log,
      {},
      acmeHost,
    );
    const rows = log.rows.filter((row) => JSON.stringify(row).includes(GUEST_REPLIED_TYPE));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row["notes"]).toContainEqual({
        key: "delivery.log.subject",
        params: { subject: "Rooftop Launch Party" },
        muted: true,
      });
    }
  });

  test("after switching the mail off nothing is sent, the inbox entry stays", async () => {
    await switchEmail(acmeHost, "guest-replies", true);
    await switchEmail(acmeHost, "guest-replies", false);
    await reply();

    expect(mailsTo("host@acme.example")).toHaveLength(0);
    expect((await inboxOf(acmeHost)).total).toBe(1);
  });

  test("a failing notification does not fail the reply", async () => {
    failing.hostNotification = true;
    const res = await reply();
    expect(res.status).toBe(200);
    expect((await inboxOf(acmeHost)).total).toBe(0);

    expect(await selectMany(stack.db, rsvpTable, {})).toHaveLength(1);
  });
});

describe("guest confirmation", () => {
  test("carries an unsubscribe link, and after unsubscribing no further mail reaches the address", async () => {
    await reply({ email: GUEST_EMAIL });
    const [first] = mailsTo(GUEST_EMAIL);
    const link = first?.headers?.["List-Unsubscribe"];
    expect(link).toContain("/api/delivery/unsubscribe?token=");

    const url = new URL((link ?? "").slice(1, -1));
    const res = await stack.app.request(`${url.pathname}${url.search}`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "List-Unsubscribe=One-Click",
    });
    expect(res.status).toBe(200);

    // The same address cannot reply twice, so the first reply goes first.
    const [firstReply] = await selectMany<{ id: string }>(stack.db, rsvpTable, {});
    await stack.http.writeOk("showpony:write:rsvp:delete", { id: firstReply?.id ?? "" }, acmeHost);
    expect((await reply({ name: "Another Guest", email: GUEST_EMAIL })).status).toBe(200);
    expect(mailsTo(GUEST_EMAIL)).toHaveLength(1);
  });
});
