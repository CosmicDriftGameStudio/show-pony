// Cap-enforcement over real HTTP (not a direct ctx.systemWriteAs dispatch)
// on the free tier's two hard caps — proves the wire-level contract
// (422 + the specific error code), not just that the stock-cap guard runs.
//
// event:create's maxEvents cap is exercised at ctx-level already in
// demo-seed-tier-and-rsvp-access.integration.test.ts; this file adds the
// HTTP-level 422 assertion plus the rsvp:submit maxGuests cap, which had no
// coverage anywhere.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  CapOverviewQueries,
  type CapUsageWithMeta,
} from "@cosmicdrift/kumiko-bundled-features/cap-overview";
import {
  configValuesTable,
  createConfigAccessorFactory,
  createConfigResolver,
} from "@cosmicdrift/kumiko-bundled-features/config";
import { seedTenant, setupAppTestStack } from "@cosmicdrift/kumiko-dev-server/testing";
import type { SessionUser } from "@cosmicdrift/kumiko-framework/engine";
import { type TestStack, unsafePushTables } from "@cosmicdrift/kumiko-testing/stack";
import { ShowPonyCapIds } from "../features/show-pony/cap-specs";
import { tierAssignmentTable } from "../features/show-pony/tier-resolver";
import { TIER_MAX_GUESTS } from "../marketing/pricing";
import { buildAppFeatures, resolveBaseDomainFromEnv } from "../run-config";

const RACING_GUESTS = 6;

let stack: TestStack;

const configResolver = createConfigResolver();

let host: SessionUser;
let guestCapHost: SessionUser;
let concurrentCapHost: SessionUser;

beforeAll(async () => {
  stack = await setupAppTestStack(
    buildAppFeatures({ baseDomain: resolveBaseDomainFromEnv(process.env) }),
    {
      // Mirrors prod (one ingress hop) so each guest below gets its own
      // rsvp:submit ip+handler bucket via X-Forwarded-For.
      trustedProxyHops: 1,
      dbPoolMax: RACING_GUESTS,
      extraContext: ({ registry }) => ({
        configResolver,
        configAccessorFactory: createConfigAccessorFactory(registry, configResolver),
      }),
    },
  );
  await unsafePushTables(stack.db, {
    tier_assignments: tierAssignmentTable,
    config_values: configValuesTable,
  });
  const capcheck = await seedTenant(stack, { name: "Cap Check" });
  const guestCapTenant = await seedTenant(stack, { name: "Guest Cap Check" });
  const concurrentCapTenant = await seedTenant(stack, { name: "Concurrent Guest Cap Check" });
  host = (await capcheck.addUser(["Admin"])).session;
  guestCapHost = (await guestCapTenant.addUser(["Admin"])).session;
  concurrentCapHost = (await concurrentCapTenant.addUser(["Admin"])).session;
});

afterAll(async () => stack?.cleanup());

async function capUsed(user: SessionUser, capId: string): Promise<CapUsageWithMeta | undefined> {
  const { rows } = await stack.http.queryOk<{ rows: readonly CapUsageWithMeta[] }>(
    CapOverviewQueries.capsUsage,
    {},
    user,
  );
  return rows.find((row) => row.id === capId);
}

async function fillGuestCap(
  host: SessionUser,
  eventId: string,
  ipPrefix: string,
  maxGuests: number,
): Promise<void> {
  for (let i = 0; i < maxGuests; i++) {
    const res = await stack.http.writeWithHeaders(
      "showpony:write:rsvp:submit",
      { eventId, name: `Guest ${i}`, status: "yes" },
      { ...host, roles: ["anonymous"] },
      { "x-forwarded-for": `${ipPrefix}.${i}` },
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ isSuccess: true });
  }
}

describe("caps:usage access", () => {
  test("Admin reads the usage, a TenantAdmin-only member is rejected", async () => {
    const tenant = await seedTenant(stack, { name: "Cap Usage Access" });
    const admin = (await tenant.addUser(["Admin"])).session;
    const tenantAdmin = (await tenant.addUser(["TenantAdmin"])).session;

    const { rows } = await stack.http.queryOk<{ rows: readonly CapUsageWithMeta[] }>(
      CapOverviewQueries.capsUsage,
      {},
      admin,
    );
    expect(rows.map((row) => row.id)).toContain(ShowPonyCapIds.events);

    const error = await stack.http.queryErr(CapOverviewQueries.capsUsage, {}, tenantAdmin);
    expect(error.httpStatus).toBe(403);
  });
});

describe("free-tier hard caps → 422 over HTTP (no tier grant)", () => {
  test("event:create over maxEvents (free=1) → 422 upgrade_required", async () => {
    const first = await stack.http.writeOk<{ id: string }>(
      "showpony:write:event:create",
      { title: "First", slug: "first-event", startsAt: "2026-09-12T19:00:00.000Z", guestLimit: 10 },
      host,
    );
    expect(first.id).toBeTruthy();

    const events = await capUsed(host, ShowPonyCapIds.events);
    expect(events?.used).toBe(1);
    expect(events?.limit).toBe(1);
    const guests = await capUsed(host, ShowPonyCapIds.guests);
    expect(guests?.used).toBe(0);

    const err = await stack.http.writeErr(
      "showpony:write:event:create",
      {
        title: "Second",
        slug: "second-event",
        startsAt: "2026-09-13T19:00:00.000Z",
        guestLimit: 10,
      },
      host,
    );
    expect(err.httpStatus).toBe(422);
    expect(err.code).toBe("unprocessable");
    expect((err.details as { reason?: string } | undefined)?.reason).toBe("upgrade_required");
  });

  test("rsvp:submit over maxGuests (free) → 422 guest_limit_reached", async () => {
    const event = await stack.http.writeOk<{ id: string }>(
      "showpony:write:event:create",
      {
        title: "Guest Cap Event",
        slug: "guest-cap-event",
        startsAt: "2026-09-14T19:00:00.000Z",
        guestLimit: 1000,
      },
      guestCapHost,
    );

    const maxGuests = TIER_MAX_GUESTS.free;
    if (maxGuests === null) throw new Error("free tier has no guest cap — test premise broken");

    await fillGuestCap(guestCapHost, event.id, "203.0.113", maxGuests);

    const err = await stack.http.writeErr(
      "showpony:write:rsvp:submit",
      { eventId: event.id, name: "One Too Many", status: "yes" },
      { ...guestCapHost, roles: ["anonymous"] },
    );
    expect(err.httpStatus).toBe(422);
    expect(err.code).toBe("unprocessable");
    expect((err.details as { reason?: string } | undefined)?.reason).toBe("guest_limit_reached");
  });

  test("rsvp:submit with an unknown eventId on a full tenant → 404, event check runs before the cap lock", async () => {
    const maxGuests = TIER_MAX_GUESTS.free;
    if (maxGuests === null) throw new Error("free tier has no guest cap — test premise broken");
    const fullTenant = await seedTenant(stack, { name: "Full Guest Cap Check" });
    const fullHost = (await fullTenant.addUser(["Admin"])).session;
    const event = await stack.http.writeOk<{ id: string }>(
      "showpony:write:event:create",
      {
        title: "Full Event",
        slug: "full-event",
        startsAt: "2026-09-16T19:00:00.000Z",
        guestLimit: 1000,
      },
      fullHost,
    );
    await fillGuestCap(fullHost, event.id, "192.0.2", maxGuests);

    const err = await stack.http.writeErr(
      "showpony:write:rsvp:submit",
      { eventId: "00000000-0000-4000-8000-0000000000ff", name: "Ghost", status: "yes" },
      { ...fullHost, roles: ["anonymous"] },
    );
    expect(err.httpStatus).toBe(404);
    expect(err.code).toBe("not_found");
  });

  test("concurrent rsvp:submit at the last free slots never overshoots maxGuests", async () => {
    const event = await stack.http.writeOk<{ id: string }>(
      "showpony:write:event:create",
      {
        title: "Concurrent Cap Event",
        slug: "concurrent-cap-event",
        startsAt: "2026-09-15T19:00:00.000Z",
        guestLimit: 1000,
      },
      concurrentCapHost,
    );

    const maxGuests = TIER_MAX_GUESTS.free;
    if (maxGuests === null) throw new Error("free tier has no guest cap — test premise broken");
    const freeSlots = 2;

    for (let i = 0; i < maxGuests - freeSlots; i++) {
      const res = await stack.http.writeWithHeaders(
        "showpony:write:rsvp:submit",
        { eventId: event.id, name: `Guest ${i}`, status: "yes" },
        { ...concurrentCapHost, roles: ["anonymous"] },
        { "x-forwarded-for": `203.0.113.${i}` },
      );
      expect(res.status).toBe(200);
    }

    const responses = await Promise.all(
      Array.from({ length: RACING_GUESTS }, (_, i) =>
        stack.http.writeWithHeaders(
          "showpony:write:rsvp:submit",
          { eventId: event.id, name: `Racer ${i}`, status: "yes" },
          { ...concurrentCapHost, roles: ["anonymous"] },
          { "x-forwarded-for": `198.51.100.${i}` },
        ),
      ),
    );
    const statuses = responses.map((res) => res.status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(freeSlots);
    expect(statuses.filter((status) => status === 422)).toHaveLength(RACING_GUESTS - freeSlots);

    const guests = await capUsed(concurrentCapHost, ShowPonyCapIds.guests);
    expect(guests?.used).toBe(maxGuests);
  });
});
