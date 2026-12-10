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
import { TenantHandlers } from "@cosmicdrift/kumiko-bundled-features/tenant";
import { seedTenant, setupAppTestStack } from "@cosmicdrift/kumiko-dev-server/testing";
import { SYSTEM_TENANT_ID, type TenantId } from "@cosmicdrift/kumiko-framework/engine";
import {
  collectSearchableFieldNames,
  type SearchAdapter,
  type SearchAdapterConfig,
} from "@cosmicdrift/kumiko-framework/search";
import { createTestUser } from "@cosmicdrift/kumiko-framework/seeding";
import { type TestStack, unsafePushTables } from "@cosmicdrift/kumiko-testing/stack";
import { rebuildAllTenantSearchIndexes } from "../../bin/search-wiring";
import { showPonyFeature } from "../features/show-pony/feature";
import { tierAssignmentTable } from "../features/show-pony/tier-resolver";
import { deliveryFeatures } from "./delivery-stack";
import { hostRoutingAnonymousAccess, hostRoutingFeatures } from "./host-routing-stack";

const BASE_DOMAIN = "show-pony.test";
const PLATFORM_TENANT = "00000000-0000-4000-8000-000000000001";

const configResolver = createConfigResolver();

let stack: TestStack;
let activeTenantId: TenantId;
let disabledTenantId: TenantId;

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
  activeTenantId = (await seedTenant(stack, { name: "Active Host", persist: true })).id as TenantId;
  disabledTenantId = (await seedTenant(stack, { name: "Disabled Host", persist: true }))
    .id as TenantId;
  const sysadmin = createTestUser({
    id: "search-wiring-sysadmin",
    tenantId: PLATFORM_TENANT,
    roles: ["SystemAdmin"],
  });
  await stack.http.writeOk(TenantHandlers.disable, { id: disabledTenantId }, sysadmin);
});

afterAll(async () => {
  await stack?.cleanup();
});

function recordingAdapter(configureImpl?: SearchAdapter["configure"]) {
  const calls: Array<{ tenantId: TenantId; config: SearchAdapterConfig }> = [];
  const adapter: SearchAdapter = {
    configure:
      configureImpl ??
      (async (tenantId, config) => {
        calls.push({ tenantId, config });
      }),
    index: async () => undefined,
    search: async () => [],
    remove: async () => undefined,
  };
  return { adapter, calls };
}

describe("event list search", () => {
  test("an event is found by a title fragment and by its location, not by an unrelated query", async () => {
    const tenant = await seedTenant(stack, { name: "Event Search Host", persist: true });
    const host = (await tenant.addUser(["Admin"])).session;
    const created = await stack.http.writeOk<{ id: string }>(
      "showpony:write:event:create",
      {
        title: "Zephyrine Rooftop Gathering",
        slug: "zephyrine-rooftop",
        location: "Wolkenkratzer Dachterrasse",
        startsAt: "2026-09-12T19:00:00.000Z",
        guestLimit: 20,
      },
      host,
    );

    await stack.eventDispatcher?.runOnce();

    const searchIds = async (search: string): Promise<string[]> => {
      const list = await stack.http.queryOk<{ rows: ReadonlyArray<{ id: string }> }>(
        "showpony:query:event:list",
        { search },
        host,
      );
      return list.rows.map((r) => r.id);
    };

    expect(await searchIds("Rooftop")).toEqual([created.id]);
    expect(await searchIds("Wolkenkratzer")).toEqual([created.id]);
    expect(await searchIds("Nonexistentword")).toEqual([]);
  });
});

describe("rebuildAllTenantSearchIndexes configure step (real DB)", () => {
  test("configures only enabled tenants with the searchable-field union, reports the tenant count", async () => {
    const { adapter, calls } = recordingAdapter();

    const summary = await rebuildAllTenantSearchIndexes(stack.db, stack.registry, adapter);

    const configuredIds = calls.map((c) => c.tenantId);
    expect(configuredIds).toContain(activeTenantId);
    expect(configuredIds).not.toContain(disabledTenantId);
    // The system tenant's index is configured too (system-stream documents land there) but is not an enabled tenant.
    expect(configuredIds).toContain(SYSTEM_TENANT_ID);
    expect(summary.tenants).toBe(calls.length - 1);
    expect(summary.failedConfigures).toBe(0);
    const expectedFields = [...collectSearchableFieldNames(stack.registry)].sort();
    expect(expectedFields.length).toBeGreaterThan(0);
    for (const call of calls) {
      expect(call.config.searchableFields.slice().sort()).toEqual(expectedFields);
      expect(call.config.rankingFields?.slice().sort()).toEqual(expectedFields);
    }
  });
});
