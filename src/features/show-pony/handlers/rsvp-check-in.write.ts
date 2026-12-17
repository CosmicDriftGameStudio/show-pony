import { access, defineWriteHandler } from "@cosmicdrift/kumiko-framework/engine";
import { failNotFound } from "@cosmicdrift/kumiko-framework/errors";
import { getTemporal } from "@cosmicdrift/kumiko-framework/time";
import type { Temporal } from "@cosmicdrift/kumiko-types/temporal";
import { z } from "zod";
import { rsvpExecutor, rsvpTable } from "../schema/rsvp";

export const rsvpCheckInHandler = defineWriteHandler({
  name: "rsvp:check-in",
  schema: z.object({ id: z.uuid() }),
  access: { roles: access.admin },
  description:
    "Ticks a guest off at the door by recording the arrival time on their reply, whatever the guest answered (yes, maybe or no); a guest who is already ticked off keeps the first arrival time; Admin only.",
  handler: async (event, ctx) => {
    const row = await ctx.db.fetchOne<{ arrivedAt: Temporal.Instant | null; version: number }>(
      rsvpTable,
      { id: event.payload.id },
    );
    if (!row) return failNotFound("rsvp", event.payload.id);
    // Writing the stored time back keeps the first arrival on a repeated tap and still answers with the executor's result.
    return rsvpExecutor.update(
      {
        id: event.payload.id,
        // Two phones at the door: without the version, a check-in could bring back a time the other one just took back.
        version: row.version,
        changes: { arrivedAt: row.arrivedAt ?? getTemporal().Now.instant() },
      },
      event.user,
      ctx.db,
    );
  },
});
