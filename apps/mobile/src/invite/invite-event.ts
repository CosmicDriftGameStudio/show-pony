export type InviteEvent = {
  readonly id: string;
  readonly title: string;
  readonly startsAt: string;
  readonly location: string;
  readonly description: string;
  readonly guestLimit: number | null;
};

export type RsvpStatus = "yes" | "maybe" | "no";
export const RSVP_STATUSES: readonly RsvpStatus[] = ["yes", "maybe", "no"];
export const MAX_PLUS_GUESTS = 20;
export const MAX_NAME_LENGTH = 120;
export const MAX_NOTE_LENGTH = 500;

function fieldOf(value: unknown, key: string): unknown {
  if (typeof value !== "object" || value === null) return undefined;
  return Object.getOwnPropertyDescriptor(value, key)?.value;
}

function textOf(value: unknown, key: string): string {
  const field = fieldOf(value, key);
  return typeof field === "string" ? field : "";
}

/** Undefined when the answer is not an event the form can send a reply to. */
export function parseInviteEvent(raw: unknown): InviteEvent | undefined {
  const id = textOf(raw, "id");
  const startsAt = textOf(raw, "startsAt");
  if (id === "" || Number.isNaN(Date.parse(startsAt))) return undefined;
  const limit = fieldOf(raw, "guestLimit");
  return {
    id,
    title: textOf(raw, "title"),
    startsAt,
    location: textOf(raw, "location"),
    description: textOf(raw, "description"),
    guestLimit: typeof limit === "number" && limit > 0 ? limit : null,
  };
}

/** The tenant's own name for its invitations; empty when the tenant set none. */
export function inviteBrandingTitle(raw: unknown): string {
  return textOf(raw, "title").trim();
}

const REJECTION_MESSAGE_KEYS: Readonly<Record<string, string>> = {
  guest_limit_reached: "mobile.invite.error.guestLimitReached",
  event_full: "mobile.invite.error.eventFull",
  rsvp_already_submitted: "mobile.invite.error.alreadyAnswered",
};

export const NETWORK_ERROR_CODE = "network_error";
export const BAD_EMAIL_MESSAGE_KEY = "mobile.invite.error.badEmail";
const VALIDATION_ERROR_CODE = "validation_error";
const DEMO_READ_ONLY_ERROR_CODE = "demo_read_only";

export function rsvpFailureMessageKey(error: {
  readonly code: string;
  readonly details?: unknown;
}): string {
  if (error.code === NETWORK_ERROR_CODE) return "mobile.invite.error.offline";
  if (error.code === DEMO_READ_ONLY_ERROR_CODE) return "mobile.invite.error.demo";
  // The form limits every other field itself, so only the email address can be malformed.
  if (error.code === VALIDATION_ERROR_CODE) return BAD_EMAIL_MESSAGE_KEY;
  const reason = fieldOf(error.details, "reason");
  const key = typeof reason === "string" ? REJECTION_MESSAGE_KEYS[reason] : undefined;
  return key ?? "mobile.invite.error.generic";
}

export type Submission = {
  readonly answer: string;
  readonly requestId: string;
  /** Unset until the server or the network has failed this attempt; 0 for a network error. */
  readonly failedStatus?: number;
};

/**
 * The server answers a repeated requestId from its cache. That keeps a retry after a lost response
 * from adding a second reply, but it also caches rejections, so a rejected answer gets a new id.
 */
export function nextSubmission(
  previous: Submission | undefined,
  answer: string,
  createRequestId: () => string,
): Submission {
  const status = previous?.failedStatus ?? 0;
  const rejected = status >= 400 && status < 500;
  if (previous !== undefined && previous.answer === answer && !rejected) {
    return { answer, requestId: previous.requestId };
  }
  return { answer, requestId: createRequestId() };
}
