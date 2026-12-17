import { type FetchLike, LOCALE_HEADER_NAME } from "@cosmicdrift/kumiko-renderer/live";

/** Carries the app's language, so the guest's confirmation mail comes in it. A guest has no session, so no cookies either. */
export function guestFetch(locale: string, send: FetchLike = fetch): FetchLike {
  return (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set(LOCALE_HEADER_NAME, locale);
    return send(input, { ...init, credentials: "omit", headers });
  };
}
