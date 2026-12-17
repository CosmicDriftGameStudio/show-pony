import { usePrimitives, useTranslation } from "@cosmicdrift/kumiko-renderer";
import { useNativeTheme } from "@cosmicdrift/kumiko-renderer/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { type ReactNode, useContext, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { APP_NAME, WEB_URL } from "../config.ts";
import { parseInviteLink } from "./invite-link.ts";
import { type InviteParamList, SignInOpenerContext } from "./invite-routes.ts";

const styles = StyleSheet.create({
  page: { padding: 24, gap: 12 },
  hostBlock: { marginTop: 24, paddingTop: 24, gap: 12, borderTopWidth: StyleSheet.hairlineWidth },
});

export function InviteHome({
  navigation,
}: NativeStackScreenProps<InviteParamList, "home">): ReactNode {
  const { Button, Field, Heading, Input, Text } = usePrimitives();
  const t = useTranslation();
  const theme = useNativeTheme();
  const insets = useSafeAreaInsets();
  const openSignIn = useContext(SignInOpenerContext);
  const [link, setLink] = useState("");
  const [rejected, setRejected] = useState(false);

  function openInvitation(): void {
    const target = parseInviteLink(link, WEB_URL ?? "");
    setRejected(target === undefined);
    if (target !== undefined) navigation.navigate("invite", target);
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.page, { paddingTop: insets.top + 32 }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text variant="muted">{APP_NAME}</Text>
      <Heading variant="page">{t("mobile.invite.home.title")}</Heading>
      <Field
        id="invite-link"
        label={t("mobile.invite.home.linkLabel")}
        issues={
          rejected
            ? [{ path: "invite-link", code: "invalid", i18nKey: "mobile.invite.home.badLink" }]
            : undefined
        }
      >
        <Input
          kind="text"
          id="invite-link"
          name="invite-link"
          testId="invite-link-input"
          format="url"
          value={link}
          onChange={(next) => {
            setLink(next);
            setRejected(false);
          }}
          placeholder={t("mobile.invite.home.linkPlaceholder")}
          hasError={rejected}
        />
      </Field>
      <Text variant="muted">{t("mobile.invite.home.noAccount")}</Text>
      <Button testId="invite-open" onClick={openInvitation}>
        {t("mobile.invite.home.open")}
      </Button>
      <View style={[styles.hostBlock, { borderTopColor: theme.borderRow }]}>
        <Heading variant="group">{t("mobile.invite.home.hostTitle")}</Heading>
        <Button testId="invite-sign-in" variant="secondary" onClick={openSignIn}>
          {t("mobile.invite.home.signIn")}
        </Button>
      </View>
    </ScrollView>
  );
}
