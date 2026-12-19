// Prod boot options that would bury bin/main.ts.

import { legalContentSeed } from "@cosmicdrift/kumiko-bundled-features/legal-pages";
import type { ExtraRouteDefinition } from "@cosmicdrift/kumiko-framework/api";
import { createLogger } from "@cosmicdrift/kumiko-framework/logging";
import type { SearchAdapter } from "@cosmicdrift/kumiko-framework/search";
import { derivePurposeSecret } from "@cosmicdrift/kumiko-framework/secrets";
import type { ProdSeedFn, RunProdAppOptions } from "@cosmicdrift/kumiko-server-runtime";
import { buildDemoNotice } from "../src/demo-mode-notice";
import legalContent from "../src/generated/legal-content.json";
import { isAssetName } from "./asset-name";
import { ACME_TENANT, DEMO_TENANT, PLATFORM_TENANT } from "./demo-tenants";
import { rebuildAllTenantSearchIndexes } from "./search-wiring";

const UNSUBSCRIBE_LINK_PURPOSE = "delivery-unsubscribe-v1";

/** Signs the unsubscribe links in mails; derived so a JWT_SECRET rotation is the only key to manage. */
export function buildUnsubscribeOption(
  jwtSecret: string,
  appOrigin: string,
): { readonly secret: string; readonly settingsUrl: string } {
  return {
    secret: derivePurposeSecret(jwtSecret, UNSUBSCRIBE_LINK_PURPOSE),
    settingsUrl: new URL("/host/notification-settings", appOrigin).href,
  };
}

export function buildProdAuthOptions(args: {
  readonly baseDomain: string;
  readonly adminEmail: string | undefined;
  readonly adminPassword: string | undefined;
}): NonNullable<RunProdAppOptions["auth"]> {
  return {
    cookieDomain: args.baseDomain,
    allowedOrigins: [`https://${args.baseDomain}`],
    // Base of the unsubscribe links in mails.
    publicOrigin: `https://${args.baseDomain}`,
    // demoAdminFromEnv seeds one tenant only; the host demo account belongs to two.
    ...(args.adminEmail !== undefined &&
      args.adminPassword !== undefined && {
        admin: {
          email: args.adminEmail,
          password: args.adminPassword,
          displayName: "Show-Pony Host",
          memberships: [DEMO_TENANT, ACME_TENANT].map((tenant) => ({
            tenantId: tenant.id,
            tenantKey: tenant.tenantKey,
            tenantName: tenant.name,
            roles: ["Admin", "TenantAdmin"],
          })),
        },
      }),
  };
}

const log = createLogger({ level: "info" }).child({ component: "show-pony-search" });

// Rebuilt on every boot: resetDbOnDeploy wipes the DB but not the Meilisearch volume, which
// would keep documents of vanished rows/tenants. A failing rebuild must not crash-loop the pod.
function searchIndexRebuildSeed(searchAdapter: SearchAdapter): ProdSeedFn {
  return async ({ db, registry }) => {
    try {
      const summary = await rebuildAllTenantSearchIndexes(db, registry, searchAdapter);
      log.info("search index rebuilt", { ...summary });
    } catch (err) {
      log.warn("search index rebuild failed", { error: String(err) });
    }
  };
}

export function buildProdSeeds(
  searchAdapter: SearchAdapter,
): NonNullable<RunProdAppOptions["seeds"]> {
  return {
    sysadminFromEnv: {
      displayName: "Sysadmin",
      roles: ["User"],
      tenant: {
        id: PLATFORM_TENANT.id,
        key: PLATFORM_TENANT.tenantKey,
        name: PLATFORM_TENANT.name,
      },
    },
    run: [searchIndexRebuildSeed(searchAdapter), legalContentSeed({ blocks: legalContent })],
  };
}

export const heroAssetRoute: ExtraRouteDefinition = {
  method: "GET",
  path: "/heroes/:file",
  entry: "anonymous",
  handler: async (c) => {
    const file = c.req.param("file");
    if (!file || !isAssetName(file)) return c.notFound();
    const asset = Bun.file(`./dist/heroes/${file}`);
    return (await asset.exists()) ? new Response(asset) : c.notFound();
  },
};

// Sign-in ceremonies, not data changes, like /api/auth/login which the read-only gate already admits.
const PASSKEY_SIGN_IN_PATHS = ["/api/auth/passkey/login-options", "/api/auth/passkey/login-verify"];

export function buildDemoModeOption(
  env: { readonly DEMO_READ_ONLY?: string | undefined },
  baseDomain: string,
): NonNullable<RunProdAppOptions["demoMode"]> {
  return {
    readOnly: env.DEMO_READ_ONLY === "true" || env.DEMO_READ_ONLY === "1",
    notice: buildDemoNotice(baseDomain),
    allowedWritePaths: PASSKEY_SIGN_IN_PATHS,
  };
}
