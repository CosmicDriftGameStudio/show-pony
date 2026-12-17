// rsvp:check-in / rsvp:undo-check-in: the host ticks guests off at the door. Admin only, tenant-scoped,
// independent of the guest's answer.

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
let admin: SessionUser;
let member: SessionUser;
let otherTenantAdmin: SessionUser;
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
  acme = await seedTenant(stack, { name: "Acme", persist: true });
  acmeHostname = `${acme.key}.${BASE_DOMAIN}`;
  admin = (await acme.addUser(["Admin"])).session;
  member = { ...TestUsers.user, tenantId: acme.id };
  const other = await seedTenant(stack, { name: "Other", persist: true });
  otherTenantAdmin = (await other.addUser(["Admin"])).session;

  const event = await stack.http.writeOk<{ id: string }>(
    "showpony:write:event:create",
    {
      title: "Check-in test event",
      slug: "rsvp-check-in-test",
      startsAt: "2026-09-12T19:00:00.000Z",
      guestLimit: 50,
    },
    admin,
  );
  eventId = event.id;
});

afterAll(async () => stack?.cleanup());

async function submitReply(name: string, status: "yes" | "maybe" | "no"): Promise<string> {
  const res = await stack.http.raw(
    "POST",
    "/api/write",
    { type: "showpony:write:rsvp:submit", payload: { eventId, name, status } },
    { Host: acmeHostname },
  );
  const id = propertyOf(propertyOf(await res.json(), "data"), "id");
  if (typeof id !== "string") throw new Error("rsvp:submit returned no id");
  return id;
}

async function readReply(id: string): Promise<{ arrivedAt: string | null; status: string }> {
  const res = await stack.http.query("showpony:query:rsvp:detail", { id }, admin);
  const data = propertyOf(await res.json(), "data");
  const arrivedAt = propertyOf(data, "arrivedAt");
  const status = propertyOf(data, "status");
  if ((arrivedAt !== null && typeof arrivedAt !== "string") || typeof status !== "string") {
    throw new Error("rsvp:detail returned an unexpected row");
  }
  return { arrivedAt, status };
}

describe("rsvp:check-in / rsvp:undo-check-in", () => {
  test("check-in sets the arrival time and a second tap keeps the first time", async () => {
    const id = await submitReply("Early Bird", "yes");
    expect((await readReply(id)).arrivedAt).toBeNull();

    await stack.http.writeOk("showpony:write:rsvp:check-in", { id }, admin);
    const first = (await readReply(id)).arrivedAt;
    expect(first).not.toBeNull();

    await stack.http.writeOk("showpony:write:rsvp:check-in", { id }, admin);
    expect((await readReply(id)).arrivedAt).toBe(first);
  });

  test("undo clears the arrival time", async () => {
    const id = await submitReply("Wrong Tap", "yes");
    await stack.http.writeOk("showpony:write:rsvp:check-in", { id }, admin);
    await stack.http.writeOk("showpony:write:rsvp:undo-check-in", { id }, admin);
    expect((await readReply(id)).arrivedAt).toBeNull();
  });

  test.each(["maybe", "no"] as const)(
    "a guest who answered %s can be ticked off, the answer stays",
    async (status) => {
      const id = await submitReply(`Guest ${status}`, status);
      await stack.http.writeOk("showpony:write:rsvp:check-in", { id }, admin);
      const row = await readReply(id);
      expect(row.arrivedAt).not.toBeNull();
      expect(row.status).toBe(status);
    },
  );

  test("an unknown id is not found", async () => {
    const err = await stack.http.writeErr(
      "showpony:write:rsvp:check-in",
      { id: "00000000-0000-4000-8000-000000000000" },
      admin,
    );
    expect(err.httpStatus).toBe(404);
  });

  test("a plain member and anonymous callers are refused", async () => {
    const id = await submitReply("Guarded", "yes");
    const memberErr = await stack.http.writeErr("showpony:write:rsvp:check-in", { id }, member);
    expect(memberErr.httpStatus).toBe(403);

    const anonymousRes = await stack.http.raw(
      "POST",
      "/api/write",
      { type: "showpony:write:rsvp:check-in", payload: { id } },
      { Host: acmeHostname },
    );
    expect(anonymousRes.status).toBe(401);
    expect((await readReply(id)).arrivedAt).toBeNull();
  });

  test("an admin of another tenant neither ticks off nor undoes a guest", async () => {
    const id = await submitReply("Foreign", "yes");
    const checkInErr = await stack.http.writeErr(
      "showpony:write:rsvp:check-in",
      { id },
      otherTenantAdmin,
    );
    expect(checkInErr.httpStatus).toBe(404);
    expect((await readReply(id)).arrivedAt).toBeNull();

    await stack.http.writeOk("showpony:write:rsvp:check-in", { id }, admin);
    const undoErr = await stack.http.writeErr(
      "showpony:write:rsvp:undo-check-in",
      { id },
      otherTenantAdmin,
    );
    expect(undoErr.httpStatus).toBe(404);
    expect((await readReply(id)).arrivedAt).not.toBeNull();
  });
});
