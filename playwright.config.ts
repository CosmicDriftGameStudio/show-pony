// Animated loops for tutorial chapters (docs.kumiko.rocks). Each test seeds its
// own tenant (kumiko-testing seedTenant) and records its own GIF — no shared
// login/seed state with the screenshot runner. Local: `bun run loops`.
import { defineAppE2eConfig } from "@cosmicdrift/kumiko-testing/e2e";
import appConfig from "./kumiko.config";

export default defineAppE2eConfig({
  port: appConfig.ports.e2e,
  serverEntry: "bin/server.ts",
  locale: "en",
  // Explicit allowlist: with SCREENSHOT_DIR exported the screenshot-spec ignore is lifted,
  // and the default testDir would otherwise also collect e2e/screenshots/*.spec.ts.
  testMatch: [
    "loops/**/*.spec.ts",
    "verify-invite-stack.spec.ts",
    "system-check.spec.ts",
    "login-page.spec.ts",
    "guest-check-in.spec.ts",
  ],
  env: { BASE_DOMAIN: "localhost" }, // hostDispatch only treats BASE_DOMAIN as the apex host
});
