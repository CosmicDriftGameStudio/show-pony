// Guest replies are forgotten (rows gone, subject keys erased) 12 months after the event start.

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createBrandingFeature } from "@cosmicdrift/kumiko-bundled-features/branding";
import { createInMemoryTransport } from "@cosmicdrift/kumiko-bundled-features/channel-email";
import {
  configValuesTable,
  createConfigAccessorFactory,
  createConfigFeature,
  createConfigResolver,
} from "@cosmicdrift/kumiko-bundled-features/config";
import { createCryptoShreddingFeature } from "@cosmicdrift/kumiko-bundled-features/crypto-shredding";
import {
  createDataRetentionFeature,
  runRetentionCleanup,
} from "@cosmicdrift/kumiko-bundled-features/data-retention";
import { createManagedPagesFeature } from "@cosmicdrift/kumiko-bundled-features/managed-pages";
import { seedTenant, setupAppTestStack } from "@cosmicdrift/kumiko-dev-server/testing";
import {
  configureBlindIndexKey,
  configurePiiSubjectKms,
  decryptPiiFieldValues,
  InMemoryKmsAdapter,
  PII_ERASED_SENTINEL,
} from "@cosmicdrift/kumiko-framework/crypto";
import { selectMany } from "@cosmicdrift/kumiko-framework/db";
import type { SessionUser, TenantId } from "@cosmicdrift/kumiko-framework/engine";
import { eventsTable } from "@cosmicdrift/kumiko-framework/event-store";
import {
  resetBlindIndexKeyForTests,
  resetPiiSubjectKmsForTests,
} from "@cosmicdrift/kumiko-testing/helpers";
import { type TestStack, unsafePushTables } from "@cosmicdrift/kumiko-testing/stack";
import { Temporal } from "@cosmicdrift/kumiko-types/temporal";
import { rsvpTable, showPonyFeature } from "../features/show-pony/feature";
import { tierAssignmentTable } from "../features/show-pony/tier-resolver";
import { deliveryFeatures } from "./delivery-stack";
import { hostRoutingAnonymousAccess, hostRoutingFeatures } from "./host-routing-stack";

const BIDX_KEY = Buffer.alloc(32, 9).toString("base64");
const BASE_DOMAIN = "show-pony.test";
const CLEANUP_NOW = Temporal.Instant.from("2027-01-15T12:00:00Z");
const OLD_EVENT_STARTS_AT = "2025-12-15T19:00:00.000Z";
const RECENT_EVENT_STARTS_AT = "2026-02-15T19:00:00.000Z";

const configResolver = createConfigResolver();

let stack: TestStack;
let kms: InMemoryKmsAdapter;
let tenantId: TenantId;
let hostname: string;
let host: SessionUser;

async function createEvent(slug: string, startsAt: string): Promise<string> {
  const created = await stack.http.writeOk<{ id: string }>(
    "showpony:write:event:create",
    { title: slug, slug, startsAt, guestLimit: 50 },
    host,
  );
  return created.id;
}

async function submitGuest(eventId: string, name: string): Promise<string> {
  const res = await stack.http.raw(
    "POST",
    "/api/write",
    {
      type: "showpony:write:rsvp:submit",
      payload: { eventId, name, email: `${slug(name)}@pilot.test`, note: "Note", status: "yes" },
    },
    { Host: hostname },
  );
  expect(res.status).toBe(200);
  const rows = await selectMany(stack.db, rsvpTable, { eventId });
  const row = rows.find((r) => r.id !== undefined);
  expect(row).toBeDefined();
  return String(row?.id);
}

function slug(name: string): string {
  return name.toLowerCase().replaceAll(" ", "-");
}

async function runCleanup() {
  return runRetentionCleanup({
    db: stack.db,
    registry: stack.registry,
    tenantId,
    preloadedTenantPreset: null,
    now: CLEANUP_NOW,
    kms,
  });
}

async function storedRsvpIds(): Promise<string[]> {
  const rows = await selectMany(stack.db, rsvpTable, {});
  return rows.map((r) => String(r.id));
}

async function createdEventName(rsvpId: string): Promise<unknown> {
  const rows = (await selectMany(stack.db, eventsTable, {
    aggregateId: rsvpId,
    type: "rsvp.created",
  })) as Array<{ payload: Record<string, unknown> }>;
  expect(rows).toHaveLength(1);
  const decrypted = await decryptPiiFieldValues({ name: rows[0]?.payload["name"] }, ["name"], kms, {
    requestId: "test",
  });
  return decrypted["name"];
}

beforeEach(async () => {
  stack = await setupAppTestStack(
    [
      ...hostRoutingFeatures(BASE_DOMAIN),
      createConfigFeature(),
      createBrandingFeature(),
      createManagedPagesFeature({ resolveApexTenant: async () => null }),
      createCryptoShreddingFeature(),
      createDataRetentionFeature(),
      ...deliveryFeatures(createInMemoryTransport()),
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
  const acme = await seedTenant(stack, { name: "Acme", persist: true });
  tenantId = acme.id as TenantId;
  hostname = `${acme.key}.${BASE_DOMAIN}`;
  host = (await acme.addUser(["Admin"])).session;
  kms = new InMemoryKmsAdapter();
  configurePiiSubjectKms(kms);
  configureBlindIndexKey(BIDX_KEY);
});

afterEach(async () => {
  resetPiiSubjectKmsForTests();
  resetBlindIndexKeyForTests();
  await stack?.cleanup();
});

describe("rsvp retention: 12 months after the event start", () => {
  // One event per test: the free tier allows a single event per tenant.
  test("a reply to an event 13 months back is forgotten", async () => {
    const guestId = await submitGuest(
      await createEvent("old-event", OLD_EVENT_STARTS_AT),
      "Old Guest",
    );

    const result = await runCleanup();

    expect(result.hardDeleted).toBe(1);
    expect(await storedRsvpIds()).toEqual([]);
    expect(await createdEventName(guestId)).toBe(PII_ERASED_SENTINEL);
  });

  test("a reply to an event 11 months back stays readable", async () => {
    const guestId = await submitGuest(
      await createEvent("recent-event", RECENT_EVENT_STARTS_AT),
      "Recent Guest",
    );

    const result = await runCleanup();

    expect(result.hardDeleted).toBe(0);
    expect(await storedRsvpIds()).toEqual([guestId]);
    expect(await createdEventName(guestId)).toBe("Recent Guest");
  });
});
