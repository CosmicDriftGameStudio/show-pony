// The apex has no tenant, so the login page cannot ask the server which sign-in ways exist; the
// passkey button has to show there without that answer.
import { expect, test } from "@cosmicdrift/kumiko-testing/e2e";
import { APEX_URL } from "./loops/env";

test("the apex login page offers the passkey button to a signed-out visitor", async ({ page }) => {
  await page.goto(`${APEX_URL}/login`);

  await expect(page.getByRole("button", { name: /passkey/i })).toBeVisible();
  // The read-only demo cannot create passkeys, so the hint stops at how a passkey unlocks.
  await expect(
    page.getByText(/^(Fingerabdruck, Gesicht oder Geräte-PIN|Fingerprint, face or device PIN)\.$/),
  ).toBeVisible();
  await expect(page.getByText(/Noch keinen Passkey|No passkey yet/)).toHaveCount(0);
});
