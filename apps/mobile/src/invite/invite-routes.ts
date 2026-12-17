import { createContext } from "react";
import type { InviteTarget } from "./invite-link.ts";

export type InviteParamList = {
  home: undefined;
  invite: InviteTarget;
};

/** The sign-in page of the host app, reached from the start page. */
export const SignInOpenerContext = createContext<() => void>(() => undefined);
