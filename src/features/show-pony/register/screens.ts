import { billingPlansPanel } from "@cosmicdrift/kumiko-bundled-features/billing-foundation";
import { CAP_CARDS_PANEL_COMPONENT } from "@cosmicdrift/kumiko-bundled-features/cap-overview";
import { access, type FeatureRegistrar } from "@cosmicdrift/kumiko-framework/engine";
import type {
  CustomScreenDefinition,
  DashboardScreenDefinition,
  EntityEditScreenDefinition,
  EntityListScreenDefinition,
} from "@cosmicdrift/kumiko-framework/ui-types";
import { BILLING_ROLES } from "../billing/plan-catalog";

export const eventListScreen: EntityListScreenDefinition = {
  id: "event-list",
  type: "entityList",
  entity: "event",
  columns: [
    "title",
    "slug",
    "startsAt",
    "location",
    { field: "guestLimit", hideOnNarrow: true },
    // The native app builds an event's page from these columns; without it the description is missing there.
    { field: "description", hideOnNarrow: true, ellipsis: true },
  ],
  pageSize: 25,
  defaultSort: { field: "title", dir: "asc" },
  rowActions: [
    { kind: "navigate", id: "edit", label: "kumiko.actions.edit", screen: "event-edit" },
    {
      kind: "navigate",
      id: "invite",
      label: "showpony:action.invite",
      screen: "invite-link",
      params: { pick: ["slug", "title", "startsAt"] },
      icon: "share",
    },
    {
      kind: "navigate",
      id: "guests",
      label: "showpony:action.guests",
      screen: "rsvp-list",
      filter: { field: "eventId", valueField: "id", labelField: "title" },
      icon: "users",
    },
  ],
};

export const inviteLinkScreen: CustomScreenDefinition = {
  id: "invite-link",
  type: "custom",
  description:
    "Shows the public invitation link of one event, opened from the event list, with buttons to copy, share and view it.",
  renderer: { react: { __component: "ShowPonyInviteLink" } },
  // Opened from an event row, so it has no menu entry.
  dormant: true,
  access: { roles: access.admin },
};

export const eventEditScreen: EntityEditScreenDefinition = {
  id: "event-edit",
  type: "entityEdit",
  entity: "event",
  recordTitleField: "title",
  access: { roles: access.admin },
  layout: {
    sections: [
      {
        title: "showpony:section.event-basics",
        columns: 2,
        fields: [{ field: "title", span: 2 }, "slug", "startsAt", "location", "guestLimit"],
      },
      { title: "showpony:section.event-details", columns: 1, fields: ["description"] },
    ],
  },
};

export const rsvpListScreen: EntityListScreenDefinition = {
  id: "rsvp-list",
  type: "entityList",
  entity: "rsvp",
  columns: [
    { field: "name", cardTitle: true },
    "status",
    { field: "arrivedAt", cardLabel: true },
    // Before the event: the native row is one line, cut off at its end.
    { field: "plusN", cardLabel: true },
    "eventId",
    { field: "email", hideOnNarrow: true },
    { field: "note", hideOnNarrow: true },
  ],
  pageSize: 50,
  // Sorted by the stored word (yes, no, maybe): accepted replies come first, the ones the host looks for at the door.
  defaultSort: { field: "status", dir: "desc" },
  rowActions: [
    {
      id: "check-in",
      label: "showpony:action.check-in",
      handler: "showpony:write:rsvp:check-in",
      style: "primary",
      display: "button",
      icon: "check",
      visible: { field: "arrivedAt", eq: null },
    },
    {
      id: "undo-check-in",
      label: "showpony:action.undo-check-in",
      handler: "showpony:write:rsvp:undo-check-in",
      style: "secondary",
      display: "button",
      icon: "undo",
      // Both buttons take the same spot: without a question a quick double tap checks in and takes it back.
      confirm: "showpony:action.undo-check-in.confirm",
      confirmTitle: {
        key: "showpony:action.undo-check-in.confirm-title",
        params: { name: "name" },
      },
      confirmLabel: "showpony:action.undo-check-in.confirm-label",
      visible: { field: "arrivedAt", ne: null },
    },
  ],
  access: { roles: access.admin },
};

import { inviteBrandingScreen } from "../screens/invite-branding-screen";

export const billingScreen: DashboardScreenDefinition = {
  id: "billing",
  type: "dashboard",
  panels: [
    billingPlansPanel(),
    {
      kind: "custom",
      id: "usage",
      component: { react: { __component: CAP_CARDS_PANEL_COMPONENT } },
    },
    {
      kind: "custom",
      id: "upgrade-hint",
      component: { react: { __component: "ShowPonyUpgradeHint" } },
    },
  ],
  access: { roles: BILLING_ROLES },
};

export function registerShowPonyScreens(r: FeatureRegistrar): void {
  r.screen(eventListScreen);
  r.screen(eventEditScreen);
  r.screen(rsvpListScreen);
  r.screen(inviteLinkScreen);
  r.screen(inviteBrandingScreen);
  r.screen(billingScreen);
}
