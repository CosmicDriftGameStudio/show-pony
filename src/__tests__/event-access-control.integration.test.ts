// event:create/update/delete are admin-role writes — events carry no guest
// PII, so the risk is destruction (any tenant member
// editing/deleting another member's event), not confidentiality. Reads
// (event:list/event:detail) stay openToAll. Proves the boundary with real
// HTTP calls: a plain "User" member of the tenant is denied on writes but
// can still read, Admin can do both.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createBrandingFeature } from "@cosmicdrift/kumiko-bundled-features/branding";
import { createInMemoryTransport } from "@cosmicdrift/kumiko-bundled-features/channel-email";
import {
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
import { showPonyFeature } from "../features/show-pony/feature";
import { tierAssignmentTable } from "../features/show-pony/tier-resolver";
import { deliveryFeatures } from "./delivery-stack";

const configResolver = createConfigResolver();

let stack: TestStack;
let eventId: string;
let admin: SessionUser;
let member: SessionUser;
let acme: Awaited<ReturnType<typeof seedTenant>>;

beforeAll(async () => {
  stack = await setupAppTestStack(
    [
      createConfigFeature(),
      createBrandingFeature(),
      createManagedPagesFeature({ resolveApexTenant: async () => null }),
      ...deliveryFeatures(createInMemoryTransport()),
      createCryptoShreddingFeature(),
      showPonyFeature,
    ],
    {
      extraContext: ({ registry }) => ({
        configResolver,
        configAccessorFactory: createConfigAccessorFactory(registry, configResolver),
      }),
    },
  );
  await unsafePushTables(stack.db, { tier_assignments: tierAssignmentTable });
  acme = await seedTenant(stack, { name: "Acme" });
  admin = (await acme.addUser(["Admin"])).session;
  member = { ...TestUsers.user, tenantId: acme.id };

  const event = await stack.http.writeOk<{ id: string }>(
    "showpony:write:event:create",
    {
      title: "Access-control test event",
      slug: "event-access-control-test",
      startsAt: "2026-09-12T19:00:00.000Z",
      guestLimit: 50,
    },
    admin,
  );
  eventId = event.id;
});

afterAll(async () => stack?.cleanup());

describe("event:create/update/delete — admin-role writes, reads stay open", () => {
  test("a plain tenant member is denied on create/update/delete", async () => {
    const createErr = await stack.http.writeErr(
      "showpony:write:event:create",
      {
        title: "Member's event",
        slug: "member-event",
        startsAt: "2026-09-12T19:00:00.000Z",
        guestLimit: 10,
      },
      member,
    );
    expect(createErr.httpStatus).toBe(403);
    expect(createErr.code).toBe("access_denied");

    const updateErr = await stack.http.writeErr(
      "showpony:write:event:update",
      { id: eventId, version: 1, changes: { title: "Hijacked title" } },
      member,
    );
    expect(updateErr.httpStatus).toBe(403);
    expect(updateErr.code).toBe("access_denied");

    const deleteErr = await stack.http.writeErr(
      "showpony:write:event:delete",
      { id: eventId },
      member,
    );
    expect(deleteErr.httpStatus).toBe(403);
    expect(deleteErr.code).toBe("access_denied");
  });

  test("a plain tenant member can still list and view event detail", async () => {
    const list = await stack.http.queryOk<{ rows: ReadonlyArray<{ id: string }> }>(
      "showpony:query:event:list",
      {},
      member,
    );
    expect(list.rows.map((r) => r.id)).toContain(eventId);

    const detail = await stack.http.queryOk<{ id: string; title: string }>(
      "showpony:query:event:detail",
      { id: eventId },
      member,
    );
    expect(detail.title).toBe("Access-control test event");
  });

  test("a TenantAdmin-only user can update an event", async () => {
    const tenantAdmin = (await acme.addUser(["TenantAdmin"])).session;
    const originalTitle = "Access-control test event";
    const renamedTitle = "Renamed by TenantAdmin";

    const currentVersion = async (): Promise<number> =>
      (
        await stack.http.queryOk<{ version: number }>(
          "showpony:query:event:detail",
          { id: eventId },
          tenantAdmin,
        )
      ).version;

    const updated = await stack.http.writeOk<{ id: string; data: { title: string } }>(
      "showpony:write:event:update",
      { id: eventId, version: await currentVersion(), changes: { title: renamedTitle } },
      tenantAdmin,
    );
    expect(updated.id).toBe(eventId);
    expect(updated.data.title).toBe(renamedTitle);

    // Later tests in this file read the original title.
    await stack.http.writeOk(
      "showpony:write:event:update",
      { id: eventId, version: await currentVersion(), changes: { title: originalTitle } },
      tenantAdmin,
    );
  });

  test("Admin can create, update and delete an event", async () => {
    // free tier caps at 1 event (cap-enforcement.integration.test.ts) and
    // beforeAll already used the slot — delete it first so create has room,
    // which also proves Admin can delete the event the earlier tests read.
    await stack.http.writeOk("showpony:write:event:delete", { id: eventId }, admin);

    const created = await stack.http.writeOk<{ id: string }>(
      "showpony:write:event:create",
      {
        title: "Admin CRUD event",
        slug: "admin-crud-event",
        startsAt: "2026-09-13T19:00:00.000Z",
        guestLimit: 20,
      },
      admin,
    );

    const updated = await stack.http.writeOk<{ id: string; data: { title: string } }>(
      "showpony:write:event:update",
      { id: created.id, version: 1, changes: { title: "Admin CRUD event (renamed)" } },
      admin,
    );
    expect(updated.data.title).toBe("Admin CRUD event (renamed)");

    await stack.http.writeOk("showpony:write:event:delete", { id: created.id }, admin);
  });
});

describe("admin-only screens are hidden from plain members", () => {
  type SchemaBody = { features: Array<{ featureName: string; screens: Array<{ id: string }> }> };

  async function showPonyScreenIds(user: SessionUser): Promise<string[]> {
    const token = await stack.jwt.sign(user);
    const res = await stack.app.request("/api/schema", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as SchemaBody;
    return body.features.find((f) => f.featureName === "showpony")?.screens.map((s) => s.id) ?? [];
  }

  test("User role does not get event-edit and rsvp-list, Admin does", async () => {
    const memberScreens = await showPonyScreenIds(member);
    expect(memberScreens).toContain("event-list");
    expect(memberScreens).not.toContain("event-edit");
    expect(memberScreens).not.toContain("rsvp-list");

    const adminScreens = await showPonyScreenIds(admin);
    expect(adminScreens).toContain("event-edit");
    expect(adminScreens).toContain("rsvp-list");
  });
});
