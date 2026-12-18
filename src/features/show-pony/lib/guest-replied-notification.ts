import { inAppTarget } from "@cosmicdrift/kumiko-bundled-features/channel-in-app";
import {
  mailHeading,
  mailParagraph,
  mailSubject,
} from "@cosmicdrift/kumiko-bundled-features/shared/mail-template-body";
import {
  type HandlerContext,
  type NotificationLocalizedTemplate,
  type NotificationTemplateFn,
  type TemplateVariables,
  type TenantId,
  templateVariable,
} from "@cosmicdrift/kumiko-framework/engine";
import { isOneOf } from "@cosmicdrift/kumiko-types/type-guards";
import type { z } from "zod";
import type { EventRow } from "../schema/event";
import { RSVP_STATUSES, type RsvpStatus } from "../schema/rsvp";
import type { rsvpSubmitSchema } from "../schema/rsvp-submit";
import {
  MAIL_LOCALES,
  type MailLocale,
  mailVariableExample,
  mailVariableLabel,
} from "./rsvp-confirmation-mail";

export const GUEST_REPLIED_NOTIFICATION = "guest-replied";
export const GUEST_REPLIED_TYPE = "showpony:notify:guest-replied";
export const GUEST_REPLIES_CATEGORY = "guest-replies";
export const GUEST_CONFIRMATIONS_CATEGORY = "guest-confirmations";

const RSVP_LIST_SCREEN = "showpony:screen:rsvp-list";

// Mail variables carry no guest-language text: the answer travels as a flag so the template
// can pick the wording of the host's language.
const ANSWER_FLAG: Readonly<Record<RsvpStatus, string>> = {
  yes: "answerYes",
  no: "answerNo",
  maybe: "answerMaybe",
};

function optionalVariable(name: string) {
  return templateVariable.text({
    label: mailVariableLabel(name),
    required: false,
    example: mailVariableExample(name),
  });
}

export const GUEST_REPLIED_VARIABLES: TemplateVariables = {
  eventTitle: templateVariable.text({
    label: mailVariableLabel("eventTitle"),
    required: true,
    example: mailVariableExample("eventTitle"),
  }),
  answerYes: optionalVariable("answerYes"),
  answerNo: optionalVariable("answerNo"),
  answerMaybe: optionalVariable("answerMaybe"),
  companions: optionalVariable("companions"),
};

type GuestRepliedStrings = {
  readonly subject: string;
  readonly heading: string;
  readonly answerYes: string;
  readonly answerNo: string;
  readonly answerMaybe: string;
  readonly companions: string;
};

const GUEST_REPLIED_STRINGS: Readonly<Record<MailLocale, GuestRepliedStrings>> = {
  en: {
    subject: 'New reply for "{eventTitle}"',
    heading: "A guest replied",
    answerYes: 'A guest is coming to "{eventTitle}".',
    answerNo: 'A guest is not coming to "{eventTitle}".',
    answerMaybe: 'A guest might come to "{eventTitle}".',
    companions: "Additional guests: {companions}",
  },
  de: {
    subject: "Neue Antwort für „{eventTitle}“",
    heading: "Ein Gast hat geantwortet",
    answerYes: "Ein Gast kommt zu „{eventTitle}“.",
    answerNo: "Ein Gast kommt nicht zu „{eventTitle}“.",
    answerMaybe: "Ein Gast kommt vielleicht zu „{eventTitle}“.",
    companions: "Begleitungen: {companions}",
  },
};

export function guestRepliedTemplate(): NotificationLocalizedTemplate {
  return Object.fromEntries(
    MAIL_LOCALES.map((locale) => {
      const strings = GUEST_REPLIED_STRINGS[locale];
      return [
        locale,
        {
          body:
            mailHeading(strings.heading) +
            mailParagraph(strings.answerYes, { showIf: "answerYes" }) +
            mailParagraph(strings.answerNo, { showIf: "answerNo" }) +
            mailParagraph(strings.answerMaybe, { showIf: "answerMaybe" }) +
            mailParagraph(strings.companions, { showIf: "companions" }),
          meta: { subject: mailSubject(strings.subject), category: "transactional" as const },
        },
      ];
    }),
  );
}

const ANSWER_KEY: Readonly<Record<RsvpStatus, string>> = {
  yes: "showpony.guestReplied.answer.yes",
  no: "showpony.guestReplied.answer.no",
  maybe: "showpony.guestReplied.answer.maybe",
};

export const guestRepliedInApp: NotificationTemplateFn = (data, { t }) => {
  const eventId = String(data["eventId"] ?? "");
  const eventTitle = String(data["eventTitle"] ?? "");
  const status = isOneOf(RSVP_STATUSES, data["status"]) ? data["status"] : undefined;
  const answer = status ? t(ANSWER_KEY[status]) : "";
  const companions = Number(data["companions"] ?? 0);
  return {
    title: t("showpony.guestReplied.title", { event: eventTitle }),
    body:
      companions > 0
        ? t("showpony.guestReplied.bodyWithCompanions", { answer, companions })
        : t("showpony.guestReplied.body", { answer }),
    target: inAppTarget(RSVP_LIST_SCREEN, undefined, {
      field: "eventId",
      value: eventId,
      label: eventTitle,
    }),
  };
};

// Only event and answer travel: a copy of name, email or note in the inbox would outlive crypto-shredding.
// Best-effort: a notification problem must not fail the RSVP.
export async function notifyHostsOfReply(
  ctx: Pick<HandlerContext, "notify"> & {
    readonly obs: Pick<HandlerContext["obs"], "log">;
    readonly user: { readonly tenantId: TenantId };
  },
  payload: z.infer<typeof rsvpSubmitSchema>,
  eventRow: EventRow,
): Promise<void> {
  if (!ctx.notify) return;
  try {
    await ctx.notify(GUEST_REPLIED_TYPE, {
      to: { tenant: ctx.user.tenantId, roles: ["TenantAdmin", "Admin"] },
      data: {
        eventId: eventRow.id,
        eventTitle: eventRow.title,
        status: payload.status,
        [ANSWER_FLAG[payload.status]]: "1",
        ...(payload.plusN > 0 && { companions: String(payload.plusN) }),
      },
      priority: "normal",
    });
  } catch (err) {
    ctx.obs.log?.warn("[showpony:rsvp-submit] host notification failed", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
