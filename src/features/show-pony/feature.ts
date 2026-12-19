// show-pony — event + RSVP feature (server registration only).

import { subjectForgetAfterDeleteHook } from "@cosmicdrift/kumiko-bundled-features/crypto-shredding";
import { configuredPiiSubjectKms } from "@cosmicdrift/kumiko-framework/crypto";
import {
  access,
  defineEntityDeleteHandler,
  defineEntityDetailHandler,
  defineEntityListHandler,
  defineFeature,
} from "@cosmicdrift/kumiko-framework/engine";
import { eventBySlugQuery } from "./handlers/event-by-slug.query";
import {
  deleteEventRsvps,
  eventCreateHandler,
  eventDeleteHandler,
  eventDetailHandler,
  eventListHandler,
  eventUpdateHandler,
} from "./handlers/event-handlers";
import { inviteBrandingQuery } from "./handlers/invite-branding.query";
import { rsvpCheckInHandler } from "./handlers/rsvp-check-in.write";
import { rsvpSubmitHandler } from "./handlers/rsvp-submit.write";
import { rsvpUndoCheckInHandler } from "./handlers/rsvp-undo-check-in.write";
import { showPonyTranslations } from "./i18n";
import { INVITE_BRANDING_KEYS } from "./invite-branding";
import {
  GUEST_CONFIRMATIONS_CATEGORY,
  GUEST_REPLIED_NOTIFICATION,
  GUEST_REPLIED_VARIABLES,
  GUEST_REPLIES_CATEGORY,
  GUEST_REPLY_ROLES,
  guestRepliedEmail,
  guestRepliedInApp,
  guestRepliedTemplate,
} from "./lib/guest-replied-notification";
import {
  RSVP_CONFIRMATION_NOTIFICATION,
  RSVP_CONFIRMATION_VARIABLES,
  rsvpConfirmationTemplate,
} from "./lib/rsvp-confirmation-mail";
import { registerShowPonyNav } from "./register/nav";
import { registerShowPonyScreens } from "./register/screens";
import { eventEntity, rsvpEntity } from "./schema";

// RSVP rows carry guest PII (name/email/note) — unlike event CRUD, reading and deleting are
// restricted to the admin roles (TenantAdmin/Admin/SystemAdmin) rather than
// openToAll: show-pony has no dedicated organizer role yet, and role checks
// have no hierarchy, so every admin role is listed explicitly.
const rsvpAdminAccess = { access: { roles: access.admin } } as const;

const MINUTES_PER_DAY = 24 * 60;

export { eventEntity, rsvpEntity, rsvpTable } from "./schema";

export const showPonyFeature = defineFeature("showpony", (r) => {
  r.requires({
    features: [
      "config",
      "branding",
      "managed-pages",
      "delivery",
      "channel-email",
      "channel-in-app",
      "crypto-shredding",
    ],
  });

  r.config({ keys: INVITE_BRANDING_KEYS });

  r.translations({ keys: showPonyTranslations });

  r.notification({
    name: RSVP_CONFIRMATION_NOTIFICATION,
    variables: RSVP_CONFIRMATION_VARIABLES,
    localizedTemplate: rsvpConfirmationTemplate,
    catalog: {
      kind: "notice",
      category: GUEST_CONFIRMATIONS_CATEGORY,
      channels: { email: "on" },
      timeToLiveMinutes: MINUTES_PER_DAY,
      audience: "address",
    },
    unsubscribe: true,
  });
  r.notification({
    name: GUEST_REPLIED_NOTIFICATION,
    variables: GUEST_REPLIED_VARIABLES,
    localizedTemplate: guestRepliedTemplate,
    templates: { inApp: guestRepliedInApp, email: guestRepliedEmail },
    catalog: {
      kind: "notice",
      category: GUEST_REPLIES_CATEGORY,
      recipientRoles: GUEST_REPLY_ROLES,
      channels: { inApp: "on", email: "off" },
      timeToLiveMinutes: 3 * MINUTES_PER_DAY,
    },
    unsubscribe: true,
  });

  r.entity(eventEntity);
  r.writeHandler(eventCreateHandler);
  r.writeHandler(eventUpdateHandler);
  r.writeHandler(eventDeleteHandler);
  r.hook({ type: "preDelete", target: "event:delete", handler: deleteEventRsvps });
  r.queryHandler(eventListHandler);
  r.queryHandler(eventDetailHandler);

  r.queryHandler(eventBySlugQuery);
  r.queryHandler(inviteBrandingQuery);

  r.entity(rsvpEntity);
  r.writeHandler(rsvpSubmitHandler);
  r.writeHandler(rsvpCheckInHandler);
  r.writeHandler(rsvpUndoCheckInHandler);

  r.queryHandler(
    defineEntityListHandler("rsvp", rsvpEntity, {
      ...rsvpAdminAccess,
      description:
        "Lists the tenant's guest replies with name, email, attendance status (yes, no or maybe) and number of additional guests; Admin only, because the rows carry guest personal data.",
    }),
  );
  r.queryHandler(
    defineEntityDetailHandler("rsvp", rsvpEntity, {
      ...rsvpAdminAccess,
      description:
        "Reads one guest reply by id with the guest's name, email, note, attendance status (yes, no or maybe) and number of additional guests; Admin only, because these fields are guest personal data.",
    }),
  );

  r.writeHandler(
    defineEntityDeleteHandler("rsvp", rsvpEntity, {
      ...rsvpAdminAccess,
      description:
        "Deletes one guest reply of the tenant by id, for example spam or a duplicate; Admin only, because the row carries guest personal data.",
    }),
  );
  r.hook(
    subjectForgetAfterDeleteHook({
      target: "rsvp:delete",
      subjectsOf: (rsvpId) => (configuredPiiSubjectKms() ? [{ kind: "user", userId: rsvpId }] : []),
      reason: "guest reply deleted: crypto-shred the guest's name, email and note",
    }),
  );

  registerShowPonyScreens(r);
  registerShowPonyNav(r);
});
