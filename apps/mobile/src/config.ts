import type { AppTheme } from "@cosmicdrift/kumiko-renderer/native";
import { showPonyColors } from "../../../src/theme-colors.ts";
import appJson from "../app.json";

function addressOf(raw: string | undefined): string | undefined {
  const address = raw?.trim().replace(/\/+$/, "");
  return address === "" ? undefined : address;
}

/** Undefined when the variable is missing or empty; the app then says so instead of guessing an address. */
export const SERVER_URL = addressOf(process.env.EXPO_PUBLIC_KUMIKO_SERVER);

/** Where "Open on the web" leads. Locally it differs: the web app answers only on show-pony.localhost, the API on every address. */
export const WEB_URL = addressOf(process.env.EXPO_PUBLIC_KUMIKO_WEB_URL) ?? SERVER_URL;

export const APP_NAME = appJson.expo.name;

export const APP_THEME: AppTheme = {
  defaultColorScheme: "auto",
  // "system" would keep the platform's own blue on main buttons; this example shows the brand.
  nativeLook: "brand",
  colors: showPonyColors,
};
