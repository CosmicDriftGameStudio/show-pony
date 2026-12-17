import {
  useLocale,
  useNav,
  usePrimitives,
  useQuery,
  useTranslation,
} from "@cosmicdrift/kumiko-renderer";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { WEB_URL } from "./config.ts";
import { inviteLinkOf } from "./invite/invite-link.ts";

/** Id of the server screen this one stands in for: the host's "invitation link" page of an event. */
export const INVITE_LINK_SCREEN_ID = "invite-link";

const styles = StyleSheet.create({ page: { padding: 16, gap: 12 } });

export function InviteLinkScreen(): ReactNode {
  const { Banner, Button, CopyButton, Heading, ShareButton, Text } = usePrimitives();
  const t = useTranslation();
  const locale = useLocale().locale();
  const { searchParams } = useNav();
  const slug = searchParams["slug"] ?? "";
  const title = searchParams["title"] ?? "";
  const startsAt = searchParams["startsAt"] ?? "";
  const me = useQuery<{ readonly key?: unknown }>("tenant:query:me", {});

  const tenantKey = typeof me.data?.key === "string" ? me.data.key : "";
  const link =
    tenantKey === "" || WEB_URL === undefined ? undefined : inviteLinkOf(WEB_URL, tenantKey, slug);
  const startDate = new Date(startsAt);
  const when = Number.isNaN(startDate.getTime())
    ? ""
    : startDate.toLocaleString(locale, { dateStyle: "long", timeStyle: "short" });

  let content: ReactNode;
  if (slug === "") {
    content = <Banner variant="info">{t("mobile.inviteLink.missing")}</Banner>;
  } else if (me.error !== null || (!me.loading && link === undefined)) {
    content = (
      <>
        <Banner variant="error">{t("mobile.inviteLink.error")}</Banner>
        <Button testId="invite-link-retry" variant="secondary" onClick={() => void me.refetch()}>
          {t("mobile.invite.retry")}
        </Button>
      </>
    );
  } else if (link === undefined) {
    content = <Banner variant="loading">{t("mobile.inviteLink.loading")}</Banner>;
  } else {
    content = (
      <>
        <Text variant="muted">{t("mobile.inviteLink.label")}</Text>
        <Text variant="code" testId="invite-link-text">
          {link}
        </Text>
        <ShareButton
          target="system"
          testId="invite-link-share"
          label={t("mobile.inviteLink.share")}
          variant="primary"
          title={title}
          text={t("mobile.inviteLink.shareText", { title, date: when, link })}
        />
        <CopyButton
          testId="invite-link-copy"
          text={link}
          label={t("mobile.inviteLink.copy")}
          copiedLabel={t("mobile.inviteLink.copied")}
        />
        <Text variant="muted">{t("mobile.inviteLink.hint")}</Text>
      </>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.page} contentInsetAdjustmentBehavior="automatic">
      {title === "" ? null : <Heading variant="page">{title}</Heading>}
      {when === "" ? null : <Text>{when}</Text>}
      {content}
    </ScrollView>
  );
}
