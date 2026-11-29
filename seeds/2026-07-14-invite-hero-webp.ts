// Patch existing demo DBs: swap seeded SVG hero URLs for WebP photography.

import type { TenantId } from "@cosmicdrift/kumiko-framework/engine";
import type { SeedMigration } from "@cosmicdrift/kumiko-framework/es-ops";
import { ACME_TENANT_ID, DEMO_TENANT_ID } from "./_demo-event-db";

const INVITE_HERO_IMAGE_URL = "showpony:config:invite-hero-image-url";

async function setHeroUrl(
  ctx: Parameters<SeedMigration["run"]>[0],
  tenantId: TenantId,
  url: string,
): Promise<void> {
  try {
    await ctx.systemWriteAs(
      "config:write:set",
      { key: INVITE_HERO_IMAGE_URL, value: url },
      tenantId,
    );
  } catch (err) {
    // skip: config:write:set itself is idempotent (last-write-wins), but
    // it can still fail — most plausibly DEMO_TENANT_ID/ACME_TENANT_ID not
    // existing yet on an older demo DB this patch runs against. A failure
    // here must not abort the whole migration. Same best-effort convention
    // as seedInviteBranding in the 2026-06-28 seed.
    console.error(
      `show-pony seed: hero webp patch skipped — ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

export default {
  description: "invite hero images: SVG → WebP for demo + acme tenants",
  run: async (ctx) => {
    await setHeroUrl(ctx, DEMO_TENANT_ID, "/heroes/demo-rooftop.webp");
    await setHeroUrl(ctx, ACME_TENANT_ID, "/heroes/acme-studio.webp");
  },
} satisfies SeedMigration;
