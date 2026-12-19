import type {
  NotificationLinkFor,
  NotificationSubjectFor,
} from "@cosmicdrift/kumiko-bundled-features/delivery";
import { type EventRow, eventTable } from "../schema/event";
import { RSVP_LIST_SCREEN } from "./guest-replied-notification";

// The record of a reply is its event; the page is the guest list filtered to that event.
export function notificationLinkForHosts(appOrigin: string): NotificationLinkFor {
  return ({ screenId, entityId }) => {
    if (screenId !== RSVP_LIST_SCREEN || entityId === undefined) return undefined;
    const url = new URL("/host/rsvp-list", appOrigin);
    url.searchParams.set("rsvp-list.f.eventId", entityId);
    return url.href;
  };
}

export const eventTitleOfTarget: NotificationSubjectFor = async (
  { screenId, entityId },
  { db },
) => {
  if (screenId !== RSVP_LIST_SCREEN || entityId === undefined) return undefined;
  const event = await db.fetchOne<Pick<EventRow, "title">>(eventTable, { id: entityId });
  return event?.title;
};
