// rsvp:list/rsvp:detail carry guest PII (name/email/note) — they are
// Admin-only reads (and only admins delete), not openToAll (kumiko-framework#2854 checklist item C
// follow-up). Proves the boundary with real HTTP calls: a plain "User"
// member of the tenant is denied, Admin can read.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createBrandingFeature } from "@cosmicdrift/kumiko-bundled-features/branding";
import { createInMemoryTransport } from "@cosmicdrift/kumiko-bundled-features/channel-email";
import {
  configValuesTable,
  createConfigAccessorFactory,
  createConfigFeature,
  createConfigResolver,
} from "@cosmicdrift/kumiko-bundled-features/config";
import { createCryptoShreddingFeature } from "@cosmicdrift/kumiko-bundled-features/crypto-shredding";
import { createManagedPagesFeature } from "@cosmicdrift/kumiko-bundled-features/managed-pages";
import { seedTenant, setupAppTestStack } from "@cosmicdrift/kumiko-dev-server/testing";
import type { SessionUser } from "@cosmicdrift/kumiko-framework/engine";
import { TestUsers } from "@cosmicdrift/kumiko-framework/seeding";
import { type TestStack, unsafePushTables } from "@cosmicdrift/kumiko-testing/stack";
import { propertyOf } from "@cosmicdrift/kumiko-types/type-guards";
import { showPonyFeature } from "../features/show-pony/feature";
import { tierAssignmentTable } from "../features/show-pony/tier-resolver";
import { deliveryFeatures } from "./delivery-stack";
import { hostRoutingAnonymousAccess, hostRoutingFeatures } from "./host-routing-stack";

const configResolver = createConfigResolver();

const BASE_DOMAIN = "show-pony.test";

let stack: TestStack;
let eventId: string;
let rsvpId: string;
let admin: SessionUser;
let member: SessionUser;
let acmeHostname: string;
let acme: Awaited<ReturnType<typeof seedTenant>>;

beforeAll(async () => {
  stack = await setupAppTestStack(
    [
      ...hostRoutingFeatures(BASE_DOMAIN),
      createConfigFeature(),
      createBrandingFeature(),
      createManagedPagesFeature({ resolveApexTenant: async () => null }),
      ...deliveryFeatures(createInMemoryTransport()),
      createCryptoShreddingFeature(),
      showPonyFeature,
    ],
    {
      ...hostRoutingAnonymousAccess,
      extraContext: ({ registry }) => ({
        configResolver,
        configAccessorFactory: createConfigAccessorFactory(registry, configResolver),
      }),
    },
  );
  await unsafePushTables(stack.db, {
    configValuesTable,
    tier_assignments: tierAssignmentTable,
  });
  // Subdomain routing resolves the tenant via a real DB lookup by key
  // (tenant-routing.ts enabledTenantByKey) — needs a persisted row.
  acme = await seedTenant(stack, { name: "Acme", persist: true });
  acmeHostname = `${acme.key}.${BASE_DOMAIN}`;
  admin = (await acme.addUser(["Admin"])).session;
  member = { ...TestUsers.user, tenantId: acme.id };

  const event = await stack.http.writeOk<{ id: string }>(
    "showpony:write:event:create",
    {
      title: "Access-control test event",
      slug: "rsvp-access-control-test",
      startsAt: "2026-09-12T19:00:00.000Z",
      guestLimit: 50,
    },
    admin,
  );
  eventId = event.id;

  // rsvp:submit's access is access.anonymous (truly unauthenticated), not
  // "any signed-in caller" — submit it the same way the anonymous-flow
  // tests do, via the subdomain resolver, not writeOk with a session user.
  const submitRes = await stack.http.raw(
    "POST",
    "/api/write",
    {
      type: "showpony:write:rsvp:submit",
      payload: { eventId, name: "Guest One", email: "guest-one@acme.test", status: "yes" },
    },
    { Host: acmeHostname },
  );
  const submitBody = (await submitRes.json()) as { data: { id: string } };
  rsvpId = submitBody.data.id;
});

afterAll(async () => stack?.cleanup());

describe("rsvp:list / rsvp:detail — admin-role reads", () => {
  test("a plain tenant member is denied on both list and detail", async () => {
    const listRes = await stack.http.query("showpony:query:rsvp:list", {}, member);
    expect(listRes.status).toBe(403);
    const listBody = (await listRes.json()) as { error: { code: string } };
    expect(listBody.error.code).toBe("access_denied");

    const detailRes = await stack.http.query("showpony:query:rsvp:detail", { id: rsvpId }, member);
    expect(detailRes.status).toBe(403);
    const detailBody = (await detailRes.json()) as { error: { code: string } };
    expect(detailBody.error.code).toBe("access_denied");
  });

  test("a TenantAdmin-only user can list RSVPs", async () => {
    const tenantAdmin = (await acme.addUser(["TenantAdmin"])).session;
    const listRes = await stack.http.query("showpony:query:rsvp:list", {}, tenantAdmin);
    expect(listRes.status).toBe(200);
  });

  test("Admin can list and view RSVP detail, including the guest's email", async () => {
    const listRes = await stack.http.query("showpony:query:rsvp:list", {}, admin);
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      data: { rows: ReadonlyArray<{ id: string; name: string; email?: string }> };
    };
    expect(listBody.data.rows.map((r) => r.name)).toContain("Guest One");

    const detailRes = await stack.http.query("showpony:query:rsvp:detail", { id: rsvpId }, admin);
    expect(detailRes.status).toBe(200);
    const detailBody = (await detailRes.json()) as {
      data: { name: string; email?: string };
    };
    expect(detailBody.data.name).toBe("Guest One");
    expect(detailBody.data.email).toBe("guest-one@acme.test");
  });
});

describe("rsvp:delete — admin-only cleanup", () => {
  async function submitReply(email: string): Promise<Response> {
    return stack.http.raw(
      "POST",
      "/api/write",
      {
        type: "showpony:write:rsvp:submit",
        payload: { eventId, name: "Spam Bot", email, status: "yes" },
      },
      { Host: acmeHostname },
    );
  }

  test("members and anonymous callers are refused, an Admin deletes and frees the email", async () => {
    const email = "spam@acme.test";
    const submitRes = await submitReply(email);
    expect(submitRes.status).toBe(200);
    const id = propertyOf(propertyOf(await submitRes.json(), "data"), "id");
    if (typeof id !== "string") throw new Error("rsvp:submit returned no id");

    const memberErr = await stack.http.writeErr("showpony:write:rsvp:delete", { id }, member);
    expect(memberErr.httpStatus).toBe(403);

    const anonymousRes = await stack.http.raw(
      "POST",
      "/api/write",
      { type: "showpony:write:rsvp:delete", payload: { id } },
      { Host: acmeHostname },
    );
    expect(anonymousRes.status).toBe(401);

    await stack.http.writeOk("showpony:write:rsvp:delete", { id }, admin);
    const detailRes = await stack.http.query("showpony:query:rsvp:detail", { id }, admin);
    expect(detailRes.status).toBe(200);
    expect(propertyOf(await detailRes.json(), "data")).toBeNull();

    const resubmitRes = await submitReply(email);
    expect(resubmitRes.status).toBe(200);
  });
});
