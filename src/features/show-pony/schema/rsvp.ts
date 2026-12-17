import { buildEntityTable, createEventStoreExecutor } from "@cosmicdrift/kumiko-framework/db";
import {
  createEntity,
  createLongTextField,
  createNumberField,
  createReferenceField,
  createSelectField,
  createTextField,
  createTimestampField,
} from "@cosmicdrift/kumiko-framework/engine";

export const RSVP_STATUSES = ["yes", "no", "maybe"] as const;
export type RsvpStatus = (typeof RSVP_STATUSES)[number];

// "1y" is 365 days; "12m" would be 12 x 30 = 360.
export const RSVP_RETENTION_AFTER_EVENT = "1y";

// RSVP: arrives through the anonymous public write. name is required, email
// optional (only for the confirmation mail). plusN = extra guests, status =
// coming / not coming / maybe. eventId references the event within the same
// tenant.
export const rsvpEntity = createEntity({
  name: "rsvp",
  description:
    "One guest reply to an event of the same tenant: the event's id, the guest's name, optional email and note, attendance status (yes, no or maybe), the number of additional guests and, once the host ticked the guest off at the door, the arrival time. Name, email and note are guest personal data.",
  indexes: [{ columns: ["tenantId", "eventId"] }],
  retention: {
    keepFor: RSVP_RETENTION_AFTER_EVENT,
    strategy: "hardDelete",
    reference: "eventStartsAt",
  },
  fields: {
    eventId: createReferenceField({
      entity: "event",
      required: true,
      filterable: true,
      labelField: "title",
      personal: false,
      reason: "technical_reference",
    }),
    // Guest PII — personal: "self" so subject-key KMS can encrypt at rest and
    // crypto-shredding:write:forget-subject can erase the key. find fuzzy/exact
    // is allowed with a subject annotation since fw#1610 (search decrypts into
    // a derived Meili index that purge-subject clears on key erase). sortable
    // stays forbidden on annotated fields — guest-list lookup is search-driven,
    // not sort-paginated (same convention as solon E9 / show-pony#91).
    name: createTextField({
      required: true,
      personal: "self",
      find: "fuzzy",
    }),
    email: createTextField({
      personal: "self",
      find: "exact",
      format: "email",
    }),
    // Copy of the event start: retention anchors on a column of this row, not on the event.
    eventStartsAt: createTimestampField({}),
    status: createSelectField({
      options: RSVP_STATUSES,
      default: "yes",
      filterable: true,
      sortable: true,
    }),
    plusN: createNumberField({ sortable: true, integer: true }),
    // Set by the host at the door; independent of status, so a maybe or no reply can still arrive.
    arrivedAt: createTimestampField({}),
    // Free text from an anonymous guest — still personal data about that
    // guest, subject = the RSVP row itself (personal: "self").
    note: createLongTextField({
      personal: "self",
      find: "none",
    }),
  },
});

export const rsvpTable = buildEntityTable(rsvpEntity);

export const rsvpExecutor = createEventStoreExecutor(rsvpTable, rsvpEntity, {
  entityName: "rsvp",
});
