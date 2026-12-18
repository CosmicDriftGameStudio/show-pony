// Art. 17 proof for RSVP guest PII (show-pony#91).
//
// An RSVP is an anonymous business row (no login) — user-data-rights does not
// cover it. Erasure is crypto-shredding:write:forget-subject with the RSVP id
// as subject. Without this test, "Art. 17 ok" is a claim about annotations;
// with it, it's a claim about behaviour.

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
import { createDeliveryTestContext } from "@cosmicdrift/kumiko-bundled-features/delivery";
import { createManagedPagesFeature } from "@cosmicdrift/kumiko-bundled-features/managed-pages";
import { seedTenant, setupAppTestStack } from "@cosmicdrift/kumiko-dev-server/testing";
import {
  configureBlindIndexKey,
  configurePiiSubjectKms,
  decryptPiiFieldValues,
  InMemoryKmsAdapter,
  isPiiCiphertext,
  PII_ERASED_SENTINEL,
} from "@cosmicdrift/kumiko-framework/crypto";
import { asRawClient, selectMany } from "@cosmicdrift/kumiko-framework/db";
import type { SessionUser } from "@cosmicdrift/kumiko-framework/engine";
import {
  append,
  backfillEventPiiEncryptionBatch,
  eventsTable,
} from "@cosmicdrift/kumiko-framework/event-store";
import {
  listProjectionsWithState,
  rebuildProjection,
} from "@cosmicdrift/kumiko-framework/pipeline";
import {
  resetBlindIndexKeyForTests,
  resetPiiSubjectKmsForTests,
} from "@cosmicdrift/kumiko-testing/helpers";
import {
  drainEventConsumers,
  type TestStack,
  unsafePushTables,
} from "@cosmicdrift/kumiko-testing/stack";
import { rsvpTable, showPonyFeature } from "../features/show-pony/feature";
import { RSVP_CONFIRMATION_TYPE } from "../features/show-pony/lib/rsvp-confirmation-mail";
import { tierAssignmentTable } from "../features/show-pony/tier-resolver";
import { deliveryFeatures } from "./delivery-stack";
import { hostRoutingAnonymousAccess, hostRoutingFeatures } from "./host-routing-stack";

const BIDX_KEY = Buffer.alloc(32, 9).toString("base64");
const BASE_DOMAIN = "show-pony.test";
// Empty until beforeAll seeds a real event — leftover UUID silently passes z.uuid() (show-pony#134/2).
let eventId = "";
const FORGET = "crypto-shredding:write:forget-subject";
// The key is erased by this consumer once the forget transaction commits.
const SUBJECT_KEY_ERASER = "crypto-shredding:projection:subject-key-eraser";

const configResolver = createConfigResolver();

let acmeId: string;
let acmeHostname: string;
let host: SessionUser;
let dpo: SessionUser;

let stack: TestStack;
let kms: InMemoryKmsAdapter;

type RsvpRow = { id: string; name: string; email?: string | null; note?: string | null };

function submit(payload: Record<string, unknown>) {
  return stack.http.raw(
    "POST",
    "/api/write",
    { type: "showpony:write:rsvp:submit", payload },
    { Host: acmeHostname },
  );
}

async function listRows(): Promise<RsvpRow[]> {
  const res = await stack.http.query("showpony:query:rsvp:list", {}, host);
  const body = (await res.json()) as { data: { rows: RsvpRow[] } };
  return body.data.rows;
}

async function submitGuest(name: string, email: string, note: string): Promise<string> {
  const res = await submit({
    eventId,
    name,
    email,
    note,
    status: "yes",
    plusN: 0,
  });
  expect(res.status).toBe(200);
  const row = (await listRows()).find((r) => r.name === name);
  expect(row).toBeDefined();
  return row!.id;
}

async function setupRsvpStack(): Promise<void> {
  stack = await setupAppTestStack(
    [
      ...hostRoutingFeatures(BASE_DOMAIN),
      createConfigFeature(),
      createBrandingFeature(),
      createManagedPagesFeature({ resolveApexTenant: async () => null }),
      createCryptoShreddingFeature(),
      ...deliveryFeatures(createInMemoryTransport()),
      showPonyFeature,
    ],
    {
      ...hostRoutingAnonymousAccess,
      extraContext: (deps) => ({
        ...createDeliveryTestContext(deps),
        configResolver,
        configAccessorFactory: createConfigAccessorFactory(deps.registry, configResolver),
      }),
    },
  );
  await unsafePushTables(stack.db, {
    configValuesTable,
    tier_assignments: tierAssignmentTable,
  });
  // Subdomain routing resolves the tenant via a real DB lookup by key
  // (tenant-routing.ts enabledTenantByKey) — needs a persisted row.
  const acme = await seedTenant(stack, { name: "Acme", persist: true });
  acmeId = acme.id;
  acmeHostname = `${acme.key}.${BASE_DOMAIN}`;
  host = (await acme.addUser(["Admin"])).session;
  dpo = { id: "dpo-1", tenantId: acme.id, roles: ["DataProtectionOfficer"] };

  const created = await stack.http.writeOk<{ id: string }>(
    "showpony:write:event:create",
    {
      title: "Crypto shredding test event",
      slug: "crypto-shred-test",
      startsAt: "2026-09-12T19:00:00.000Z",
      guestLimit: 50,
    },
    host,
  );
  eventId = created.id;
}

// A fresh stack per test: the KMS below is per test, so RSVP rows and events of an earlier
// test would carry subject keys no adapter knows and break the list query and the rebuild.
beforeEach(async () => {
  await setupRsvpStack();
  kms = new InMemoryKmsAdapter();
  configurePiiSubjectKms(kms);
  configureBlindIndexKey(BIDX_KEY);
});

afterEach(async () => {
  resetPiiSubjectKmsForTests();
  resetBlindIndexKeyForTests();
  await stack?.cleanup();
});

describe("crypto-shredding:forget-subject — operator erasure for RSVP guests", () => {
  test("forget renders name/email unreadable and leaves other guests untouched", async () => {
    const targetId = await submitGuest("Tommy Pilot", "tommy@pilot.test", "Vegetarian meal");
    const bystanderId = await submitGuest("Peter Guest", "peter@pilot.test", "No allergies");

    const before = await listRows();
    expect(before.find((r) => r.id === targetId)?.name).toBe("Tommy Pilot");
    expect(before.find((r) => r.id === targetId)?.email).toBe("tommy@pilot.test");
    expect(before.find((r) => r.id === targetId)?.note).toBe("Vegetarian meal");

    await stack.http.writeOk(
      FORGET,
      {
        subject: { kind: "user", userId: targetId },
        reason: "Erasure request via host (test)",
      },
      dpo,
    );
    await drainEventConsumers(stack, [SUBJECT_KEY_ERASER]);

    const after = await listRows();
    expect(after.find((r) => r.id === targetId)?.name).toBe(PII_ERASED_SENTINEL);
    expect(after.find((r) => r.id === targetId)?.email).toBe(PII_ERASED_SENTINEL);
    expect(after.find((r) => r.id === targetId)?.note).toBe(PII_ERASED_SENTINEL);
    expect(after.find((r) => r.id === bystanderId)?.name).toBe("Peter Guest");
    expect(after.find((r) => r.id === bystanderId)?.email).toBe("peter@pilot.test");
    expect(after.find((r) => r.id === bystanderId)?.note).toBe("No allergies");
  });

  test("ciphertext column remains after forget — the key is erased, not the row", async () => {
    const id = await submitGuest("Klara Keep", "klara@pilot.test", "Late arrival");

    await stack.http.writeOk(
      FORGET,
      {
        subject: { kind: "user", userId: id },
        reason: "Authority request (test)",
      },
      dpo,
    );

    const rows = await asRawClient(stack.db).unsafe<Record<string, unknown>>(
      `SELECT name, email, note, status FROM "${rsvpTable.tableName}" WHERE id = $1`,
      [id],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.["status"]).toBe("yes");
    expect(isPiiCiphertext(rows[0]?.["name"])).toBe(true);
    expect(isPiiCiphertext(rows[0]?.["email"])).toBe(true);
    expect(isPiiCiphertext(rows[0]?.["note"])).toBe(true);
  });

  test("a tenant Admin without DPO role cannot shred an RSVP", async () => {
    const id = await submitGuest("Keep Me", "keep@pilot.test", "Do not erase");

    const err = await stack.http.writeErr(
      FORGET,
      {
        subject: { kind: "user", userId: id },
        reason: "unauthorized attempt (test)",
      },
      host,
    );
    expect(err.httpStatus).toBe(403);

    const still = await listRows();
    expect(still.find((r) => r.id === id)?.name).toBe("Keep Me");
  });
});

describe("deleting guest data shreds the guest's key", () => {
  async function loggedGuestAddresses(): Promise<Map<string | null, string | null>> {
    const { rows } = await stack.http.queryOk<{
      rows: { recipientId: string | null; recipient: string | null; type: string }[];
    }>("delivery:query:log", {}, { ...host, roles: ["TenantAdmin"] });
    return new Map(
      rows
        .filter((row) => row.type === RSVP_CONFIRMATION_TYPE)
        .map((row) => [row.recipientId, row.recipient]),
    );
  }

  async function createdEventName(id: string): Promise<unknown> {
    const rows = (await selectMany(stack.db, eventsTable, {
      aggregateId: id,
      type: "rsvp.created",
    })) as Array<{ payload: Record<string, unknown> }>;
    expect(rows).toHaveLength(1);
    const decrypted = await decryptPiiFieldValues(
      { name: rows[0]?.payload["name"] },
      ["name"],
      kms,
      { requestId: "test" },
    );
    return decrypted["name"];
  }

  test("deleting one RSVP erases its key and leaves other guests readable", async () => {
    const targetId = await submitGuest("Del Target", "del@pilot.test", "Bye");
    const bystanderId = await submitGuest("Del Bystander", "by@pilot.test", "Stay");
    expect(await createdEventName(targetId)).toBe("Del Target");

    await stack.http.writeOk("showpony:write:rsvp:delete", { id: targetId }, host);
    await drainEventConsumers(stack, [SUBJECT_KEY_ERASER]);

    expect((await listRows()).map((r) => r.id)).toEqual([bystanderId]);
    expect(await createdEventName(targetId)).toBe(PII_ERASED_SENTINEL);
    expect(await createdEventName(bystanderId)).toBe("Del Bystander");
  });

  test("deleting one RSVP makes its address in the delivery log unreadable", async () => {
    const targetId = await submitGuest("Log Target", "target@pilot.test", "Bye");
    const bystanderId = await submitGuest("Log Bystander", "bystander@pilot.test", "Stay");
    const before = await loggedGuestAddresses();
    expect(before.get(targetId)).toContain("@pilot.test");
    expect(before.get(bystanderId)).toContain("@pilot.test");

    await stack.http.writeOk("showpony:write:rsvp:delete", { id: targetId }, host);
    await drainEventConsumers(stack, [SUBJECT_KEY_ERASER]);

    const after = await loggedGuestAddresses();
    expect(after.get(targetId)).toBe(PII_ERASED_SENTINEL);
    expect(after.get(bystanderId)).toBe(before.get(bystanderId));
  });

  test("deleting an event erases the keys of all its RSVPs", async () => {
    const first = await submitGuest("Cascade One", "c1@pilot.test", "One");
    const second = await submitGuest("Cascade Two", "c2@pilot.test", "Two");

    await stack.http.writeOk("showpony:write:event:delete", { id: eventId }, host);
    await drainEventConsumers(stack, [SUBJECT_KEY_ERASER]);

    expect(await listRows()).toEqual([]);
    expect(await createdEventName(first)).toBe(PII_ERASED_SENTINEL);
    expect(await createdEventName(second)).toBe(PII_ERASED_SENTINEL);
  });
});

describe("PII backfill for pre-encryption RSVP events", () => {
  // The personal:false -> "self" switch on rsvp.name/email/note (show-pony#130)
  // only encrypts NEW writes. Simulates an RSVP submitted before that switch:
  // its rsvp.created event carries plaintext name/email/note directly in
  // kumiko_events, with no subject key ever minted. Without a backfill,
  // forget-subject on it would report success without erasing anything —
  // there is no key to erase. `kumiko ops backfill-pii` runs
  // backfillEventPiiEncryption to re-encrypt such events after the fact.
  test("forget-subject erases a legacy plaintext RSVP after the PII backfill runs", async () => {
    // The backfill is bounded to events after the legacy append; the seed events of beforeAll stay.
    const maxIdRows = await asRawClient(stack.db).unsafe<{ maxId: string | null }>(
      `SELECT max("id")::text AS "maxId" FROM "kumiko_events"`,
    );
    const afterEventId = maxIdRows[0]?.maxId ?? "0";

    const legacyId = crypto.randomUUID();
    await append(stack.db, {
      aggregateId: legacyId,
      aggregateType: "rsvp",
      tenantId: acmeId,
      expectedVersion: 0,
      type: "rsvp.created",
      payload: {
        eventId,
        name: "Legacy Guest",
        email: "legacy@old.test",
        status: "yes",
        plusN: 0,
        note: "Pre-KMS plaintext note",
      },
      metadata: { userId: "system" },
    });

    const rsvpProjections = (await listProjectionsWithState(stack.db, stack.registry)).filter((p) =>
      p.sources.includes("rsvp"),
    );

    // Materialize the pre-fix state first: plaintext event -> plaintext row.
    // This is what makes the test discriminate the real bug (forget-subject
    // leaves a legacy row readable) rather than just "did rebuild run".
    for (const projection of rsvpProjections) {
      await rebuildProjection(projection.name, { db: stack.db, registry: stack.registry });
    }
    const legacyRawBefore = await asRawClient(stack.db).unsafe<Record<string, unknown>>(
      `SELECT name FROM "${rsvpTable.tableName}" WHERE id = $1`,
      [legacyId],
    );
    expect(isPiiCiphertext(legacyRawBefore[0]?.["name"])).toBe(false);
    const preBackfill = await listRows();
    expect(preBackfill.find((r) => r.id === legacyId)?.name).toBe("Legacy Guest");

    const backfillResult = await backfillEventPiiEncryptionBatch(stack.db, stack.registry, {
      afterEventId,
    });
    expect(backfillResult.scannedAll).toBe(true);
    expect(backfillResult.failures).toEqual([]);
    expect(backfillResult.encryptedFields).toBe(3);

    for (const projection of rsvpProjections) {
      await rebuildProjection(projection.name, { db: stack.db, registry: stack.registry });
    }

    const decrypted = await listRows();
    expect(decrypted.find((r) => r.id === legacyId)?.name).toBe("Legacy Guest");
    expect(decrypted.find((r) => r.id === legacyId)?.email).toBe("legacy@old.test");

    await stack.http.writeOk(
      FORGET,
      {
        subject: { kind: "user", userId: legacyId },
        reason: "Erasure request on backfilled legacy row (test)",
      },
      dpo,
    );
    await drainEventConsumers(stack, [SUBJECT_KEY_ERASER]);

    const erased = await listRows();
    expect(erased.find((r) => r.id === legacyId)?.name).toBe(PII_ERASED_SENTINEL);
    expect(erased.find((r) => r.id === legacyId)?.email).toBe(PII_ERASED_SENTINEL);
    expect(erased.find((r) => r.id === legacyId)?.note).toBe(PII_ERASED_SENTINEL);
  });
});
