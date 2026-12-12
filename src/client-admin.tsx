// Browser entry for the show-pony host dashboard. createKumikoApp handles
// the auth gate (emailPasswordClient = login form + session) and screen routing
// itself; we only pass in the shell and features.

import { adminShellClient } from "@cosmicdrift/kumiko-bundled-features/admin-shell/web";
import { auditClient } from "@cosmicdrift/kumiko-bundled-features/audit/web";
import { emailPasswordClient } from "@cosmicdrift/kumiko-bundled-features/auth-email-password/web";
import { authMfaClient, MfaVerifyScreen } from "@cosmicdrift/kumiko-bundled-features/auth-mfa/web";
import { authPasskeyClient } from "@cosmicdrift/kumiko-bundled-features/auth-passkey/web";
import { billingFoundationClient } from "@cosmicdrift/kumiko-bundled-features/billing-foundation/web";
import { brandingClient } from "@cosmicdrift/kumiko-bundled-features/branding/web";
import { capOverviewClient } from "@cosmicdrift/kumiko-bundled-features/cap-overview/web";
import { configClient } from "@cosmicdrift/kumiko-bundled-features/config/web";
import { jobsClient } from "@cosmicdrift/kumiko-bundled-features/jobs/web";
import { managedPagesClient } from "@cosmicdrift/kumiko-bundled-features/managed-pages/web";
import { tenantClient } from "@cosmicdrift/kumiko-bundled-features/tenant/web";
import { tierEngineClient } from "@cosmicdrift/kumiko-bundled-features/tier-engine/web";
import { documentDesignerClient } from "@cosmicdrift/kumiko-document-designer/web";
import { localeDeClient } from "@cosmicdrift/kumiko-locale-de/web";
import { createKumikoApp } from "@cosmicdrift/kumiko-renderer/web";
import { AppShell } from "./app/shell";
import { DemoLoginHint } from "./demo-mode-ui";
import { appShellClient } from "./features/app-shell/web";
import { showPonyClient } from "./features/show-pony/web";
import { MarketingShell } from "./marketing/MarketingShell";

createKumikoApp({
  shell: AppShell,
  clientFeatures: [
    // First on purpose: the first bundle that knows a key wins, and app-shell overrides framework texts.
    appShellClient,
    localeDeClient(),
    emailPasswordClient({
      mfaVerifyScreen: MfaVerifyScreen,
      authShell: (card) => <MarketingShell>{card}</MarketingShell>,
      // passkey is set here because the apex has no tenant: the login page's own question to the
      // server (login-options) answers tenant_required there and would hide the button.
      loginScreenProps: { subtitle: <DemoLoginHint />, passkey: true },
    }),
    configClient({
      translations: {
        de: {
          "subscription-stripe.settings": "Stripe",
          "subscription-stripe.api-key": "Stripe API Key",
          "subscription-stripe.webhook-secret": "Stripe Webhook Secret",
          "subscription-stripe.billing-live": "Stripe Billing live",
        },
        en: {
          "subscription-stripe.settings": "Stripe",
          "subscription-stripe.api-key": "Stripe API Key",
          "subscription-stripe.webhook-secret": "Stripe Webhook Secret",
          "subscription-stripe.billing-live": "Stripe Billing Live",
        },
      },
    }),
    authMfaClient(),
    authPasskeyClient(),
    adminShellClient(),
    billingFoundationClient(),
    capOverviewClient(),
    tenantClient(),
    tierEngineClient(),
    auditClient(),
    jobsClient(),
    managedPagesClient(),
    brandingClient(),
    documentDesignerClient({ appLocales: ["en", "de"] }),
    showPonyClient,
  ],
});
