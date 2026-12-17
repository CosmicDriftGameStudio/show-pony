import { access, defineWriteHandler } from "@cosmicdrift/kumiko-framework/engine";
import { failNotFound } from "@cosmicdrift/kumiko-framework/errors";
import { z } from "zod";
import { rsvpExecutor, rsvpTable } from "../schema/rsvp";

export const rsvpUndoCheckInHandler = defineWriteHandler({
  name: "rsvp:undo-check-in",
  schema: z.object({ id: z.uuid() }),
  access: { roles: access.admin },
  description:
    "Takes back a wrongly ticked-off guest by clearing the arrival time on their reply; the guest's answer stays unchanged; Admin only.",
  handler: async (event, ctx) => {
    const row = await ctx.db.fetchOne<{ version: number }>(rsvpTable, { id: event.payload.id });
    if (!row) return failNotFound("rsvp", event.payload.id);
    return rsvpExecutor.update(
      { id: event.payload.id, version: row.version, changes: { arrivedAt: null } },
      event.user,
      ctx.db,
    );
  },
});
