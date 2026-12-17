// The host's path from an event row: to the invitation link, then to the event's guests and the check-in.
import { expect, test } from "@cosmicdrift/kumiko-testing/e2e";
import { APEX_URL, publicEventUrl } from "./loops/env";

test("host opens the invitation link from the event, ticks a guest off and takes it back", async ({
  page,
  seedTenant,
}) => {
  const tenant = await seedTenant();
  const host = await tenant.addUser(["Admin", "TenantAdmin"]);
  const slug = "door-check";
  const event = await tenant.apiAs(host).writeOk<{ id: string }>("showpony:write:event:create", {
    title: "Door Check",
    slug,
    startsAt: "2026-10-03T18:00:00.000Z",
    guestLimit: 10,
  });
  const inviteUrl = publicEventUrl(tenant.key, slug);
  const reply = await page.request.post(new URL("/api/write", inviteUrl).href, {
    data: {
      type: "showpony:write:rsvp:submit",
      payload: { eventId: event.id, name: "Ana Example", status: "maybe" },
    },
  });
  expect(reply.ok()).toBe(true);

  await tenant.loginAs(page, host);
  await page.goto(`${APEX_URL}/host/event-list`);
  const eventRow = page.getByRole("row", { name: /Door Check/ });
  await eventRow.getByRole("button").last().click();
  await page.getByRole("menuitem", { name: "Share invitation" }).click();
  await expect(page.getByTestId("invite-link-url")).toHaveText(inviteUrl);

  await page.goto(`${APEX_URL}/host/event-list`);
  await eventRow.getByRole("button").last().click();
  await page.getByRole("menuitem", { name: "Guests" }).click();
  const guestRow = page.getByRole("row", { name: /Ana Example/ });
  await guestRow.getByRole("button", { name: "Check in" }).click();
  await guestRow.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Ana Example is not here after all?")).toBeVisible();
  await page.getByRole("button", { name: "Take back" }).click();
  await expect(guestRow.getByRole("button", { name: "Check in" })).toBeVisible();
});
