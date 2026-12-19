// Single source of truth for show-pony feature composition.
// Both bin/server.ts (dev) and the kumiko-schema CLI build on this,
// so the runtime registry and generated schema never drift apart.
//
// HAS_AUTH=true → composeFeatures automatically pulls in the bundled auth chain
// (config/user/tenant/auth-email-password/secrets).

import { createAdminShellFeature } from "@cosmicdrift/kumiko-bundled-features/admin-shell";
import { createBrandingFeature } from "@cosmicdrift/kumiko-bundled-features/branding";
import { createCapOverviewFeature } from "@cosmicdrift/kumiko-bundled-features/cap-overview";
import {
  createChannelEmailFeature,
  createInMemoryTransport,
  type EmailTransport,
} from "@cosmicdrift/kumiko-bundled-features/channel-email";
import { createChannelInAppFeature } from "@cosmicdrift/kumiko-bundled-features/channel-in-app";
import { createComplianceProfilesFeature } from "@cosmicdrift/kumiko-bundled-features/compliance-profiles";
import { createDataRetentionFeature } from "@cosmicdrift/kumiko-bundled-features/data-retention";
import { createDeliveryFeature } from "@cosmicdrift/kumiko-bundled-features/delivery";
import { createHostRoutingFeature } from "@cosmicdrift/kumiko-bundled-features/host-routing";
import { createJobsFeature } from "@cosmicdrift/kumiko-bundled-features/jobs";
import { createLegalPagesFeature } from "@cosmicdrift/kumiko-bundled-features/legal-pages";
import { createManagedPagesFeature } from "@cosmicdrift/kumiko-bundled-features/managed-pages";
import {
  createMetricsFeature,
  createSystemMetricsFeature,
  DEFAULT_METRICS,
} from "@cosmicdrift/kumiko-bundled-features/metrics";
import { createReadinessFeature } from "@cosmicdrift/kumiko-bundled-features/readiness";
import { createSecretsFeature } from "@cosmicdrift/kumiko-bundled-features/secrets";
import { templateEditAccess } from "@cosmicdrift/kumiko-bundled-features/template-resolver";
import { createTenantLifecycleFeature } from "@cosmicdrift/kumiko-bundled-features/tenant-lifecycle";
import { createTierEngineFeature } from "@cosmicdrift/kumiko-bundled-features/tier-engine";
import {
  composeAuthStack,
  composeRendererStack,
  composeSecurityStack,
} from "@cosmicdrift/kumiko-dev-server/compose-stacks";
import { createDocumentDesignerFeature } from "@cosmicdrift/kumiko-document-designer";
import type { FeatureDefinition } from "@cosmicdrift/kumiko-framework/engine";
import { localeDe } from "@cosmicdrift/kumiko-locale-de";
import { resolveStoredUserEmail } from "@cosmicdrift/kumiko-server-runtime";
import { appShellFeature } from "./features/app-shell/feature";
import {
  BILLING_ROLES,
  createShowPonyBillingFoundationFeature,
} from "./features/show-pony/billing/plan-catalog";
import { SHOWPONY_CAP_SPECS } from "./features/show-pony/cap-specs";
import { showPonyFeature } from "./features/show-pony/feature";
import {
  eventTitleOfTarget,
  notificationLinkForHosts,
} from "./features/show-pony/lib/notification-target";
import { TENANT_EDITABLE_TEMPLATES } from "./features/show-pony/tenant-editable-templates";
import { DEFAULT_TIER, SHOWPONY_TIER_MAP, TIER_NAMES } from "./features/show-pony/tier-map";
import { showPonyLegalLayout } from "./marketing/layouts/legal";
import { SITE_NAME } from "./marketing/layouts/shared";
import { showPonyHostRoutingOptions } from "./tenant-routing";

/** Overview screens + nav only — app-shell owns workspaces host/platform. */
const adminShellFeature = createAdminShellFeature({
  registerWorkspaces: false,
  includeTierAdmin: true,
  metrics: DEFAULT_METRICS,
});

export type AppFeaturesRouting = {
  readonly baseDomain: string;
  /** Absolute origin the billing-plans catalog redirects back to after
   *  checkout/portal — defaults to `https://${baseDomain}` when omitted. */
  readonly appBaseUrl?: string;
  /** Defaults to a fresh in-memory transport; bin/server.ts passes its own to expose the outbox to e2e. */
  readonly emailTransport?: EmailTransport;
};

/** $BASE_DOMAIN or show-pony.localhost — the one place that default lives. */
export function resolveBaseDomainFromEnv(env: Record<string, string | undefined>): string {
  return env["BASE_DOMAIN"] ?? "show-pony.localhost";
}

function appOriginOf(routing: AppFeaturesRouting): string {
  return new URL(routing.appBaseUrl ?? `https://${routing.baseDomain}`).origin;
}

export function passkeyRelyingParty(routing: AppFeaturesRouting): {
  readonly rpId: string;
  readonly origins: readonly string[];
} {
  return { rpId: routing.baseDomain, origins: [appOriginOf(routing)] };
}

export function buildAppFeatures(routing: AppFeaturesRouting): FeatureDefinition[] {
  return [
    localeDe(),
    ...composeAuthStack({
      mfa: { issuer: SITE_NAME, factors: ["totp"] },
      passkey: { rpName: SITE_NAME, ...passkeyRelyingParty(routing) },
      accountSecurity: { nav: { icon: "user", order: 90 } },
    }),
    ...composeSecurityStack({ includeSessions: false }),
    createHostRoutingFeature(showPonyHostRoutingOptions(routing.baseDomain)),
    ...composeRendererStack({ templateResolver: { tenantEditable: TENANT_EDITABLE_TEMPLATES } }),
    createDocumentDesignerFeature({ access: templateEditAccess(TENANT_EDITABLE_TEMPLATES) }),
    createLegalPagesFeature({ wrapLayout: showPonyLegalLayout, terms: true }),
    createBrandingFeature(),
    createManagedPagesFeature({}),
    createDeliveryFeature({
      adminArea: "tenant",
      notificationLinkFor: notificationLinkForHosts(appOriginOf(routing)),
      notificationSubjectFor: eventTitleOfTarget,
    }),
    createChannelInAppFeature({ acrossMemberships: true }),
    // Guests are addressed by the email they typed (no user lookup); hosts by their stored address.
    // The in-memory transport keeps the demo behaviour: no mail leaves the process.
    createChannelEmailFeature({
      transport: routing.emailTransport ?? createInMemoryTransport(),
      resolveEmail: resolveStoredUserEmail,
    }),
    createJobsFeature(),
    createDataRetentionFeature(),
    createTierEngineFeature({ defaultTier: DEFAULT_TIER, tierMap: SHOWPONY_TIER_MAP }),
    createComplianceProfilesFeature(),
    createTenantLifecycleFeature(),
    createShowPonyBillingFoundationFeature(routing.appBaseUrl ?? `https://${routing.baseDomain}`),
    // Usage sits on the Admin-only billing screen; TenantAdmin manages events, not the plan.
    createCapOverviewFeature({
      caps: SHOWPONY_CAP_SPECS,
      tiers: TIER_NAMES,
      usageVisibleTo: BILLING_ROLES,
    }),
    createSecretsFeature(),
    createMetricsFeature({ metrics: DEFAULT_METRICS }),
    createSystemMetricsFeature({ metrics: DEFAULT_METRICS }),
    // System check nav is collected into the platform workspace; show-pony has no tenant probes.
    createReadinessFeature({ nav: { adminArea: "platform" } }),
    adminShellFeature,
    appShellFeature,
    showPonyFeature,
  ];
}

export const HAS_AUTH = true;
