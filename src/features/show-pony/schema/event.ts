import { buildEntityTable } from "@cosmicdrift/kumiko-framework/db";
import {
  createEntity,
  createLongTextField,
  createNumberField,
  createTextField,
  createTimestampField,
  type HandlerContext,
} from "@cosmicdrift/kumiko-framework/engine";
import type { Temporal } from "@cosmicdrift/kumiko-types/temporal";

// The slug is unique per tenant (DB index), because the host comes from the subdomain.
export const eventEntity = createEntity({
  name: "event",
  description:
    "One event a tenant hosts: title, a slug that forms the public invite link within the tenant's subdomain, start time, optional location, description and guest limit. The host-authored fields are public invite-page copy, not personal data.",
  indexes: [{ columns: ["tenantId", "slug"], unique: true }],
  fields: {
    title: createTextField({
      required: true,
      sortable: true,
      searchable: true,
      personal: false,
      reason: "is_business_data",
    }),
    slug: createTextField({
      required: true,
      maxLength: 120,
      personal: false,
      reason: "technical_reference",
    }),
    startsAt: createTimestampField({ required: true }),
    location: createTextField({ searchable: true, personal: false, reason: "is_business_data" }),
    // Host-authored public event copy, like title/slug/location above —
    // event:by-slug serves it to anonymous visitors by design.
    description: createLongTextField({
      personal: false,
      reason: "is_business_data",
    }),
    guestLimit: createNumberField({ sortable: true, integer: true, min: 0 }),
  },
});

export const eventTable = buildEntityTable(eventEntity);

// Only the columns the callers read. fetchOne still runs SELECT * (kumiko's
// query handlers don't strip output either), it just narrows what callers see.
export type EventRow = {
  id: string;
  slug: string;
  title: string;
  guestLimit: number | null;
  startsAt: Temporal.Instant;
};

export function findEventById(ctx: HandlerContext, id: string): Promise<EventRow | undefined> {
  return ctx.db.fetchOne<EventRow>(eventTable, { id });
}

export function findEventBySlug(ctx: HandlerContext, slug: string): Promise<EventRow | undefined> {
  return ctx.db.fetchOne<EventRow>(eventTable, { slug });
}
