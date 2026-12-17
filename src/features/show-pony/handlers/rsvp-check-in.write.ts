import { access, defineWriteHandler } from "@cosmicdrift/kumiko-framework/engine";
import { failNotFound } from "@cosmicdrift/kumiko-framework/errors";
import { getTemporal } from "@cosmicdrift/kumiko-framework/time";
import type { Temporal } from "@cosmicdrift/kumiko-types/temporal";
import { z } from "zod";
import { rsvpExecutor, rsvpTable } from "../schema/rsvp";

const rsvpIdSchema = z.object({ id: z.uuid() });

export const rsvpCheckInHandler = defineWriteHandler({
  name: "rsvp:check-in",
  schema: rsvpIdSchema,
  access: { roles: access.admin },
  description:
    "Ticks a guest off at the door by recording the arrival time on their reply, whatever the guest answered (yes, maybe or no); a guest who is already ticked off keeps the first arrival time; Admin only.",
  handler: async (event, ctx) => {
    const row = await ctx.db.fetchOne<{ arrivedAt: Temporal.Instant | null }>(rsvpTable, {
      id: event.payload.id,
    });
    if (!row) return failNotFound("rsvp", event.payload.id);
    // Writing the stored time back keeps the first arrival on a repeated tap and still answers with the executor's result.
    return rsvpExecutor.update(
      {
        id: event.payload.id,
        changes: { arrivedAt: row.arrivedAt ?? getTemporal().Now.instant() },
      },
      event.user,
      ctx.db,
      { skipOptimisticLock: true },
    );
  },
});

export const rsvpUndoCheckInHandler = defineWriteHandler({
  name: "rsvp:undo-check-in",
  schema: rsvpIdSchema,
  access: { roles: access.admin },
  description:
    "Takes back a wrongly ticked-off guest by clearing the arrival time on their reply; the guest's answer stays unchanged; Admin only.",
  handler: async (event, ctx) => {
    const row = await ctx.db.fetchOne(rsvpTable, { id: event.payload.id });
    if (!row) return failNotFound("rsvp", event.payload.id);
    return rsvpExecutor.update(
      { id: event.payload.id, changes: { arrivedAt: null } },
      event.user,
      ctx.db,
      { skipOptimisticLock: true },
    );
  },
});
