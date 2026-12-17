// The apex has no tenant; the server still answers which sign-in ways exist there, so the passkey
// button shows without the app naming it.
import { expect, test } from "@cosmicdrift/kumiko-testing/e2e";
import { APEX_URL } from "./loops/env";

const APEX_RELYING_PARTY = new URL(APEX_URL).hostname;

test("the apex login page offers the passkey button to a signed-out visitor", async ({ page }) => {
  await page.goto(`${APEX_URL}/login`);

  await expect(page.getByRole("button", { name: /passkey/i })).toBeVisible();
  // The read-only demo cannot create passkeys, so the hint stops at how a passkey unlocks.
  await expect(
    page.getByText(/^(Fingerabdruck, Gesicht oder Geräte-PIN|Fingerprint, face or device PIN)\.$/),
  ).toBeVisible();
  await expect(page.getByText(/Noch keinen Passkey|No passkey yet/)).toHaveCount(0);
});

test("a click on the apex passkey button fetches a challenge without a tenant", async ({
  page,
}) => {
  // A virtual authenticator keeps the browser from blocking on a native passkey dialog.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
    },
  });
  await page.goto(`${APEX_URL}/login`);

  const optionsResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/auth/passkey/login-options") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /passkey/i }).click();

  const response = await optionsResponse;
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({
    options: { challenge: expect.stringMatching(/.+/), rpId: APEX_RELYING_PARTY },
  });
});
