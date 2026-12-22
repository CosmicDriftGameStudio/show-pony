import { useDispatcher, usePrimitives, useTranslation } from "@cosmicdrift/kumiko-renderer";
import { generateRequestId } from "@cosmicdrift/kumiko-renderer/headless";
import { type ReactNode, useState } from "react";
import {
  BAD_EMAIL_MESSAGE_KEY,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_PLUS_GUESTS,
  nextSubmission,
  RSVP_STATUSES,
  type RsvpStatus,
  rsvpFailureMessageKey,
  type Submission,
} from "./invite-event.ts";

const RSVP_WRITE = "showpony:write:rsvp:submit";

type Phase =
  | { readonly kind: "editing" }
  | { readonly kind: "sending" }
  | { readonly kind: "failed"; readonly messageKey: string }
  | {
      readonly kind: "sent";
      readonly name: string;
      readonly status: RsvpStatus;
      readonly plusN: number;
    };

const THANKS_KEYS = {
  yes: "mobile.invite.done.thanksYes",
  maybe: "mobile.invite.done.thanksMaybe",
  no: "mobile.invite.done.thanksNo",
} as const satisfies Record<RsvpStatus, string>;

const STATUS_KEYS = {
  yes: "mobile.invite.status.yes",
  maybe: "mobile.invite.status.maybe",
  no: "mobile.invite.status.no",
} as const satisfies Record<RsvpStatus, string>;

/** Everything typed stays in state across failures; only a sent reply replaces the form. */
export function InviteForm({ eventId }: { readonly eventId: string }): ReactNode {
  const { Banner, Button, Field, Heading, Input, Text } = usePrimitives();
  const t = useTranslation();
  const dispatcher = useDispatcher();
  const [name, setName] = useState("");
  const [status, setStatus] = useState<RsvpStatus>("yes");
  const [plusN, setPlusN] = useState(0);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [nameMissing, setNameMissing] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: "editing" });
  const [submission, setSubmission] = useState<Submission | undefined>(undefined);

  if (phase.kind === "sent") {
    return (
      <>
        <Heading variant="group">{t(THANKS_KEYS[phase.status], { name: phase.name })}</Heading>
        <Text>{t("mobile.invite.done.answer", { answer: t(STATUS_KEYS[phase.status]) })}</Text>
        {phase.plusN > 0 ? (
          <Text>{t("mobile.invite.done.plus", { count: phase.plusN })}</Text>
        ) : null}
        <Text variant="muted">{t("mobile.invite.done.change")}</Text>
      </>
    );
  }

  const sending = phase.kind === "sending";
  const emailRejected = phase.kind === "failed" && phase.messageKey === BAD_EMAIL_MESSAGE_KEY;

  async function submit(): Promise<void> {
    const trimmedName = name.trim();
    if (trimmedName === "") {
      setNameMissing(true);
      return;
    }
    setPhase({ kind: "sending" });
    const trimmedEmail = email.trim();
    const trimmedNote = note.trim();
    const payload = {
      eventId,
      name: trimmedName,
      status,
      plusN,
      ...(trimmedEmail !== "" && { email: trimmedEmail }),
      ...(trimmedNote !== "" && { note: trimmedNote }),
    };
    const attempt = nextSubmission(submission, JSON.stringify(payload), generateRequestId);
    setSubmission(attempt);
    const result = await dispatcher.write(RSVP_WRITE, payload, { requestId: attempt.requestId });
    if (!result.isSuccess) setSubmission({ ...attempt, failedStatus: result.error.httpStatus });
    setPhase(
      result.isSuccess
        ? { kind: "sent", name: trimmedName, status, plusN }
        : { kind: "failed", messageKey: rsvpFailureMessageKey(result.error) },
    );
  }

  return (
    <>
      <Field
        id="invite-name"
        label={t("mobile.invite.form.name")}
        required
        issues={
          nameMissing
            ? [
                {
                  path: "invite-name",
                  code: "required",
                  i18nKey: "mobile.invite.form.nameRequired",
                },
              ]
            : undefined
        }
      >
        <Input
          kind="text"
          id="invite-name"
          name="invite-name"
          testId="invite-name-input"
          value={name}
          onChange={(next) => {
            setName(next.slice(0, MAX_NAME_LENGTH));
            setNameMissing(false);
          }}
          placeholder={t("mobile.invite.form.namePlaceholder")}
          autoComplete="name"
          hasError={nameMissing}
          disabled={sending}
        />
      </Field>
      <Field id="invite-status" testId="invite-status" label={t("mobile.invite.form.answer")}>
        <Input
          kind="select"
          id="invite-status"
          name="invite-status"
          value={status}
          onChange={(next) => setStatus(RSVP_STATUSES.find((known) => known === next) ?? status)}
          options={RSVP_STATUSES.map((value) => ({ value, label: t(STATUS_KEYS[value]) }))}
          required
          disabled={sending}
        />
      </Field>
      <Field
        id="invite-plus"
        label={t("mobile.invite.form.plus")}
        description={t("mobile.invite.form.plusHint")}
      >
        <Input
          kind="number"
          id="invite-plus"
          name="invite-plus"
          testId="invite-plus-input"
          value={plusN}
          onChange={(next) =>
            setPlusN(Math.min(MAX_PLUS_GUESTS, Math.max(0, Math.round(next ?? 0))))
          }
          disabled={sending}
        />
      </Field>
      <Field
        id="invite-email"
        label={t("mobile.invite.form.email")}
        issues={
          emailRejected
            ? [{ path: "invite-email", code: "invalid", i18nKey: BAD_EMAIL_MESSAGE_KEY }]
            : undefined
        }
      >
        <Input
          kind="email"
          id="invite-email"
          name="invite-email"
          testId="invite-email-input"
          value={email}
          onChange={(next) => {
            setEmail(next);
            if (emailRejected) setPhase({ kind: "editing" });
          }}
          hasError={emailRejected}
          placeholder={t("mobile.invite.form.emailPlaceholder")}
          disabled={sending}
        />
      </Field>
      <Field id="invite-note" testId="invite-note" label={t("mobile.invite.form.note")}>
        <Input
          kind="textarea"
          id="invite-note"
          name="invite-note"
          rows={3}
          value={note}
          onChange={(next) => setNote(next.slice(0, MAX_NOTE_LENGTH))}
          placeholder={t("mobile.invite.form.notePlaceholder")}
          disabled={sending}
        />
      </Field>
      {phase.kind === "failed" && !emailRejected ? (
        <Banner variant="error">{t(phase.messageKey)}</Banner>
      ) : null}
      <Button
        testId="invite-submit"
        loading={sending}
        disabled={sending}
        onClick={() => void submit()}
      >
        {t("mobile.invite.form.submit")}
      </Button>
    </>
  );
}
