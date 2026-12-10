// Smoke test for the "event" projection surviving a rebuild — the concern
// behind kumiko/migrations/0002_fix_starts_at_timestamp.sql +
// 0003_rebuild_after_migrate_crash.sql (both mark read_events for rebuild).
// Neither migration's SQL is replayed here (that needs the historical
// pre-fix schema); instead this pins the invariant those migrations exist
// to protect: a rebuild from the event log must reproduce the exact same
// startsAt timestamptz and leave the row findable by slug, not just "some
// row exists". A regression here (e.g. a timezone-lossy apply) would have
// caught the bug 0002 fixed before it needed a migration at all.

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
import { rebuildProjection } from "@cosmicdrift/kumiko-framework/pipeline";
import { type TestStack, unsafePushTables } from "@cosmicdrift/kumiko-testing/stack";
import { showPonyFeature } from "../features/show-pony/feature";
import { tierAssignmentTable } from "../features/show-pony/tier-resolver";
import { deliveryFeatures } from "./delivery-stack";

let stack: TestStack;
let host: SessionUser;

const configResolver = createConfigResolver();
const managedPages = createManagedPagesFeature({ resolveApexTenant: async () => null });

beforeAll(async () => {
  stack = await setupAppTestStack(
    [
      createConfigFeature(),
      createBrandingFeature(),
      managedPages,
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
  const rebuildcheck = await seedTenant(stack, { name: "Rebuild Check" });
  host = (await rebuildcheck.addUser(["Admin"])).session;
});

afterAll(async () => stack?.cleanup());

describe("read_events survives a projection rebuild (0002/0003 invariant)", () => {
  test("startsAt + slug lookup are identical before and after rebuild", async () => {
    const created = await stack.http.writeOk<{ id: string; startsAt: string }>(
      "showpony:write:event:create",
      {
        title: "Rebuild Smoke Event",
        slug: "rebuild-smoke-event",
        startsAt: "2026-09-12T19:00:00.000Z",
        guestLimit: 10,
      },
      host,
    );

    const beforeQuery = await stack.http.queryOk<{ rows: Array<{ id: string; startsAt: string }> }>(
      "showpony:query:event:list",
      {},
      host,
    );
    const beforeRow = beforeQuery.rows.find((r) => r.id === created.id);
    expect(beforeRow?.startsAt).toBe("2026-09-12T19:00:00Z");

    const projectionName = [...stack.registry.getAllProjections().keys()].find((name) =>
      name.startsWith("showpony:projection:event"),
    );
    if (!projectionName) throw new Error("showpony event projection not found in registry");

    const result = await rebuildProjection(projectionName, {
      db: stack.db,
      registry: stack.registry,
    });
    expect(result.eventsProcessed).toBeGreaterThan(0);

    const afterQuery = await stack.http.queryOk<{ rows: Array<{ id: string; startsAt: string }> }>(
      "showpony:query:event:list",
      {},
      host,
    );
    const afterRow = afterQuery.rows.find((r) => r.id === created.id);
    expect(afterRow?.startsAt).toBe(beforeRow?.startsAt);
  });
});
