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
export const GUEST_REPLY_ROLES = ["TenantAdmin", "Admin"] as const;
export const GUEST_CONFIRMATIONS_CATEGORY = "guest-confirmations";

export const RSVP_LIST_SCREEN = "showpony:screen:rsvp-list";

function optionalVariable(name: string) {
  return templateVariable.text({
    label: mailVariableLabel(name),
    required: false,
    example: mailVariableExample(name),
  });
}

// hostAnswer and hostAnswerShort are filled per recipient in guestRepliedEmail.
export const GUEST_REPLIED_VARIABLES: TemplateVariables = {
  eventTitle: templateVariable.text({
    label: mailVariableLabel("eventTitle"),
    required: true,
    example: mailVariableExample("eventTitle"),
  }),
  hostAnswer: optionalVariable("hostAnswer"),
  hostAnswerShort: optionalVariable("hostAnswerShort"),
  companions: optionalVariable("companions"),
};

type GuestRepliedStrings = {
  readonly subject: string;
  readonly heading: string;
  readonly answer: string;
  readonly companions: string;
};

const GUEST_REPLIED_STRINGS: Readonly<Record<MailLocale, GuestRepliedStrings>> = {
  en: {
    subject: "{eventTitle}: {hostAnswerShort}",
    heading: "A guest replied",
    answer: '{hostAnswer} to "{eventTitle}".',
    companions: "Additional guests: {companions}",
  },
  de: {
    subject: "{eventTitle}: {hostAnswerShort}",
    heading: "Ein Gast hat geantwortet",
    answer: "{hostAnswer} zu „{eventTitle}“.",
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
            mailParagraph(strings.answer) +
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

function readReply(data: Parameters<NotificationTemplateFn>[0]) {
  const status = data["status"];
  return {
    eventTitle: String(data["eventTitle"] ?? ""),
    answerKey: isOneOf(RSVP_STATUSES, status) ? ANSWER_KEY[status] : undefined,
    companions: Number(data["companions"] ?? 0),
  };
}

function replyWords(
  { eventTitle, answerKey, companions }: ReturnType<typeof readReply>,
  t: Parameters<NotificationTemplateFn>[1]["t"],
) {
  const answer = answerKey ? t(answerKey) : "";
  return {
    title: t("showpony.guestReplied.title", { event: eventTitle }),
    body:
      companions > 0
        ? t("showpony.guestReplied.bodyWithCompanions", { answer, companions })
        : t("showpony.guestReplied.body", { answer }),
  };
}

export const guestRepliedInApp: NotificationTemplateFn = (data, { t }) => {
  const reply = readReply(data);
  const { eventTitle } = reply;
  return {
    ...replyWords(reply, t),
    target: inAppTarget(RSVP_LIST_SCREEN, undefined, {
      field: "eventId",
      value: String(data["eventId"] ?? ""),
      label: eventTitle,
    }),
  };
};

export const guestRepliedEmail: NotificationTemplateFn = (data, { t }) => {
  const reply = readReply(data);
  const { answerKey, companions } = reply;
  const hostAnswer = answerKey ? t(answerKey) : "";
  return {
    ...data,
    // The collected mail lists the reply with these two; the mail itself does not use them.
    ...replyWords(reply, t),
    hostAnswer,
    hostAnswerShort: companions > 0 ? `${hostAnswer} (+${companions})` : hostAnswer,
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
  if (!ctx.notify) {
    ctx.obs.log?.error(
      "[showpony:rsvp-submit] ctx.notify unavailable, delivery feature not mounted",
    );
    return;
  }
  try {
    await ctx.notify(GUEST_REPLIED_TYPE, {
      to: { tenant: ctx.user.tenantId, roles: GUEST_REPLY_ROLES },
      data: {
        target: inAppTarget(RSVP_LIST_SCREEN, eventRow.id),
        eventId: eventRow.id,
        eventTitle: eventRow.title,
        status: payload.status,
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
