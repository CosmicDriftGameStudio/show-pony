// Demo content for the deployed public page: Rooftop Launch Party +
// sample RSVPs on the "demo" tenant (best-effort). Matches tutorial screenshots.
//
// This is the **only** dated seed for demo content — show-pony is a learning
// sample with a resettable prod DB (see README "Demo ops"). Do not add repair
// migrations; edit this file and reset the database.
//
// Tenants + accounts come from boot seeds in bin/main.ts / bin/server.ts.
// Seeds run once per filename (kumiko_es_operations). Dispatcher writes commit
// outside the marker tx — retries MUST be idempotent (slug guard before create).
//
// RUNTIME: seeds/ is copied into the Docker image WITHOUT src/ and WITHOUT
// @cosmicdrift/* in node_modules — only type-only framework imports + inline QNs.

import type { TenantId } from "@cosmicdrift/kumiko-framework/engine";
import type { SeedMigration } from "@cosmicdrift/kumiko-framework/es-ops";
import { ACME_TENANT_ID, DEMO_TENANT_ID, findEventBySlug, idOf } from "./_demo-event-db";

const INVITE_HERO_IMAGE_URL = "showpony:config:invite-hero-image-url";
const INVITE_HERO_STYLE = "showpony:config:invite-hero-style";
const BRANDING_TITLE = "branding:config:title";
const BRANDING_DESCRIPTION = "branding:config:description";
const BRANDING_ACCENT_COLOR = "branding:config:accent-color";

function seedWarn(label: string, err: unknown): void {
  console.warn(
    `show-pony seed: ${label} skipped — ${err instanceof Error ? err.message : String(err)}`,
  );
}

async function seedInviteBranding(
  ctx: Parameters<SeedMigration["run"]>[0],
  tenantId: TenantId,
  entries: ReadonlyArray<readonly [string, string]>,
): Promise<void> {
  for (const [key, value] of entries) {
    try {
      await ctx.systemWriteAs("config:write:set", { key, value }, tenantId);
    } catch (err) {
      seedWarn(`branding ${key}`, err);
    }
  }
}

const ROOFTOP_DESC = `✨ You're on the list for something special.

Join us on the 24th floor — cocktails, live DJ, and the Show Pony 2.0 launch at midnight 🎉

Dress code: rooftop-ready 👠
Bring someone you'd proudly introduce to the team 💜`;

const ACME_DESC = `🎨 Team offsite season is here!

Workshops in the morning, pizza on the studio floor, and zero mandatory fun runs 😅

RSVP so we know how many chairs (and how much coffee) to order ☕️`;

const GUESTS = [
  { name: "Ava Chen", status: "yes", plusN: 2 },
  { name: "Marcus Bell", status: "yes", plusN: 0 },
  { name: "Priya Raman", status: "maybe", plusN: 1 },
  { name: "Diego Santos", status: "no", plusN: 0 },
] as const;

// systemQueryAs throws on failure: abort before any write, a thrown boot seed crash-loops the pod.
async function findDemoEvents(ctx: Parameters<SeedMigration["run"]>[0]) {
  try {
    return {
      existingRooftop: await findEventBySlug(ctx, DEMO_TENANT_ID, "rooftop-launch"),
      warmup: await findEventBySlug(ctx, DEMO_TENANT_ID, "warmup-drinks"),
      acme: await findEventBySlug(ctx, ACME_TENANT_ID, "acme-offsite"),
    };
  } catch (err) {
    seedWarn("demo content (event lookup failed)", err);
    return null;
  }
}

async function grantDemoTenantTier(ctx: Parameters<SeedMigration["run"]>[0]): Promise<void> {
  // Demo tenant shows 2 events (Rooftop + Warmup) — the free-tier default
  // (no tier-assignment after a DB wipe, no billing sync) only allows 1
  // (TIER_MAX_EVENTS.free, see pricing.ts). Without this grant the second
  // event:create fails with `unprocessable: upgrade_required`.
  // tenantIdOverride deliberately omitted: set-tenant-tier is system-scoped,
  // its cross-tenant override mechanic only works with SYSTEM_TENANT_ID as
  // the actor tenant (see set-tenant-tier.write.ts's own comment).
  try {
    await ctx.systemWriteAs(
      "tier-engine:write:set-tenant-tier",
      { tenantId: DEMO_TENANT_ID, tier: "starter" },
      undefined,
      ["SystemAdmin"],
    );
  } catch (err) {
    seedWarn("demo tenant tier grant", err);
  }
}

export default {
  description:
    "demo tenant content: Rooftop Launch Party + sample RSVPs (demo) + seeded event (acme)",
  run: async (ctx) => {
    const found = await findDemoEvents(ctx);
    if (!found) return;
    const { existingRooftop, warmup, acme } = found;

    await grantDemoTenantTier(ctx);

    let freshRooftopId: string | undefined;
    if (existingRooftop) {
      try {
        await ctx.systemWriteAs(
          "showpony:write:event:update",
          {
            id: existingRooftop.id,
            version: existingRooftop.version,
            changes: { description: ROOFTOP_DESC },
          },
          DEMO_TENANT_ID,
          // event:update is Admin-only — the bare system actor needs the role
          // explicitly, same as the SystemAdmin grant above and rsvp:submit's
          // anonymous below.
          ["Admin"],
        );
      } catch (err) {
        seedWarn("rooftop description patch", err);
      }
    } else {
      // systemWriteAs throws on failure (see context.ts) — created.data.id is
      // guaranteed here. Read-after-write via findEventBySlug is unsafe on
      // read-model lag: use the write response's own id instead of re-querying.
      const created = await ctx.systemWriteAs(
        "showpony:write:event:create",
        {
          title: "Rooftop Launch Party",
          slug: "rooftop-launch",
          startsAt: "2026-09-12T19:00:00.000Z",
          location: "Sky Lounge, 24th floor",
          description: ROOFTOP_DESC,
          guestLimit: 80,
        },
        DEMO_TENANT_ID,
        // event:create is Admin-only — see the update-branch comment above.
        ["Admin"],
      );
      const createdId = created.isSuccess ? idOf(created.data) : undefined;
      if (!createdId) {
        throw new Error("show-pony seed: rooftop event:create returned no id");
      }
      freshRooftopId = createdId;
    }

    if (!warmup) {
      try {
        await ctx.systemWriteAs(
          "showpony:write:event:create",
          {
            title: "Winter Warmup Drinks",
            slug: "warmup-drinks",
            startsAt: "2026-11-28T18:00:00.000Z",
            location: "Ground-floor bar",
            description:
              "Low-key pre-holiday drinks for the team and friends. No agenda — just show up.",
            guestLimit: 40,
          },
          DEMO_TENANT_ID,
          ["Admin"],
        );
      } catch (err) {
        seedWarn("warmup event", err);
      }
    }

    // Demo guests carry no email, so rsvp:submit cannot dedupe them: re-submitting
    // on every pod start would stack duplicates on an existing event.
    if (freshRooftopId) {
      for (const guest of GUESTS) {
        try {
          await ctx.systemWriteAs(
            "showpony:write:rsvp:submit",
            { eventId: freshRooftopId, ...guest },
            DEMO_TENANT_ID,
            // rsvp:submit is gated on access.anonymous (public RSVP flow) — the
            // bare system actor has neither anonymous nor an explicit role.
            ["anonymous"],
          );
        } catch (err) {
          seedWarn(`rsvp:submit for ${guest.name}`, err);
        }
      }
    }

    if (acme) {
      try {
        await ctx.systemWriteAs(
          "showpony:write:event:update",
          {
            id: acme.id,
            version: acme.version,
            changes: { description: ACME_DESC },
          },
          ACME_TENANT_ID,
          ["Admin"],
        );
      } catch (err) {
        seedWarn("acme description patch", err);
      }
    } else {
      try {
        await ctx.systemWriteAs(
          "showpony:write:event:create",
          {
            title: "Acme Offsite RSVP",
            slug: "acme-offsite",
            startsAt: "2026-10-03T18:00:00.000Z",
            location: "Acme HQ — Studio floor",
            description: ACME_DESC,
            guestLimit: 60,
          },
          ACME_TENANT_ID,
          ["Admin"],
        );
      } catch (err) {
        seedWarn("acme event", err);
      }
    }

    await seedInviteBranding(ctx, DEMO_TENANT_ID, [
      [BRANDING_TITLE, "Mira Events"],
      [BRANDING_DESCRIPTION, "✨ Rooftop invites with sparkle ✨"],
      [BRANDING_ACCENT_COLOR, "#7c3aed"],
      [INVITE_HERO_IMAGE_URL, "/heroes/demo-rooftop.svg"],
      [INVITE_HERO_STYLE, "immersive"],
    ]);

    await seedInviteBranding(ctx, ACME_TENANT_ID, [
      [BRANDING_TITLE, "Acme Studios"],
      [BRANDING_DESCRIPTION, "Clean design. Loud ideas. 🎨"],
      [BRANDING_ACCENT_COLOR, "#0d9488"],
      [INVITE_HERO_IMAGE_URL, "/heroes/acme-studio.svg"],
      [INVITE_HERO_STYLE, "split"],
    ]);
  },
} satisfies SeedMigration;
