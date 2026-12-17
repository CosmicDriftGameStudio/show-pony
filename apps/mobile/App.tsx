import { localeDeClient } from "@cosmicdrift/kumiko-locale-de/web";
import { KumikoNativeRoot } from "@cosmicdrift/kumiko-renderer/native";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { deviceControls } from "./device-controls.ts";
import { APP_NAME, APP_THEME, SERVER_URL, WEB_URL } from "./src/config.ts";
import { canHoldInvites } from "./src/invite/invite-link.ts";
import { inviteTranslations } from "./src/invite/invite-translations.ts";
import { SignedOutApp } from "./src/invite/signed-out-app.tsx";
import { INVITE_LINK_SCREEN_ID, InviteLinkScreen } from "./src/invite-link-screen.tsx";
import {
  MAIL_EDITOR_SCREEN_ID,
  MailTemplateScreen,
  mailTemplateTranslations,
} from "./src/mail-template-screen.tsx";
import { SystemSymbol } from "./src/symbol.tsx";

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
});

const SYSTEM_CONTROLS = { ...deviceControls, Symbol: SystemSymbol };

const TRANSLATIONS = [mailTemplateTranslations, inviteTranslations, localeDeClient().translations];

const CUSTOM_SCREENS = {
  [MAIL_EDITOR_SCREEN_ID]: MailTemplateScreen,
  [INVITE_LINK_SCREEN_ID]: InviteLinkScreen,
};

// Printed in the Metro terminal as KUMIKO_NATIVE_GAPS lines (development builds only).
function logGapLine(line: string): void {
  console.info(line);
}

function SetupHint({ text }: { readonly text: string }): ReactNode {
  return (
    <View style={styles.center}>
      <Text>{text}</Text>
    </View>
  );
}

export function App(): ReactNode {
  if (SERVER_URL === undefined) {
    return (
      <SetupHint text="EXPO_PUBLIC_KUMIKO_SERVER is not set. Set it to the address of your ShowPony server, for example http://127.0.0.1:4180, and restart Metro." />
    );
  }
  if (WEB_URL === undefined || !canHoldInvites(WEB_URL)) {
    return (
      <SetupHint text="EXPO_PUBLIC_KUMIKO_WEB_URL is missing or an IP address. Invite links need a host name: set it to the address of the web app, for example http://show-pony.localhost:4180, and restart Metro." />
    );
  }
  return (
    <KumikoNativeRoot
      serverUrl={SERVER_URL}
      webUrl={WEB_URL}
      appName={APP_NAME}
      appTheme={APP_THEME}
      translations={TRANSLATIONS}
      systemControls={SYSTEM_CONTROLS}
      onGapLine={logGapLine}
      customScreens={CUSTOM_SCREENS}
      signedOutHome={SignedOutApp}
    />
  );
}
