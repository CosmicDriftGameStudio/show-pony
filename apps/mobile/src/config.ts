import type { AppTheme } from "@cosmicdrift/kumiko-renderer/native";
import { showPonyColors } from "../../../src/theme-colors.ts";
import appJson from "../app.json";

const rawServerUrl = process.env.EXPO_PUBLIC_KUMIKO_SERVER;

/** Undefined when the variable is missing; the app then says so instead of guessing an address. */
export const SERVER_URL = rawServerUrl === undefined ? undefined : rawServerUrl.replace(/\/+$/, "");

const rawWebUrl = process.env.EXPO_PUBLIC_KUMIKO_WEB_URL;

/** Where "Open on the web" leads. Locally it differs: the web app answers only on show-pony.localhost, the API on every address. */
export const WEB_URL = rawWebUrl === undefined || rawWebUrl === "" ? SERVER_URL : rawWebUrl;

export const APP_NAME = appJson.expo.name;

export const APP_THEME: AppTheme = {
  defaultColorScheme: "auto",
  // "system" would keep the platform's own blue on main buttons; this example shows the brand.
  nativeLook: "brand",
  colors: showPonyColors,
};
