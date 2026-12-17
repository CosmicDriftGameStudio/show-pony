import {
  DispatcherProvider,
  useLocale,
  usePrimitives,
  useQuery,
  useTranslation,
} from "@cosmicdrift/kumiko-renderer";
import { createLiveDispatcher } from "@cosmicdrift/kumiko-renderer/live";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { type ReactNode, useMemo, useState } from "react";
import { Linking, ScrollView, StyleSheet } from "react-native";
import { guestFetch } from "./guest-fetch.ts";
import { inviteBrandingTitle, parseInviteEvent } from "./invite-event.ts";
import { InviteForm } from "./invite-form.tsx";
import type { InviteTarget } from "./invite-link.ts";
import type { InviteParamList } from "./invite-routes.ts";

const EVENT_QUERY = "showpony:query:event:by-slug";
const BRANDING_QUERY = "showpony:query:invite-branding";

const styles = StyleSheet.create({ page: { padding: 16, gap: 12 } });

export function InviteScreen({
  route,
}: NativeStackScreenProps<InviteParamList, "invite">): ReactNode {
  const { origin } = route.params;
  const locale = useLocale().locale();
  // The server finds the tenant by its subdomain, so every call goes to the origin of the invitation link.
  const dispatcher = useMemo(
    () => createLiveDispatcher({ baseUrl: origin, fetch: guestFetch(locale) }),
    [origin, locale],
  );
  return (
    <DispatcherProvider dispatcher={dispatcher}>
      <InviteBody target={route.params} />
    </DispatcherProvider>
  );
}

function InviteBody({ target }: { readonly target: InviteTarget }): ReactNode {
  const { Banner, Button, Heading, Text } = usePrimitives();
  const t = useTranslation();
  const locale = useLocale().locale();
  const [browserFailed, setBrowserFailed] = useState(false);
  const eventQuery = useQuery<unknown>(EVENT_QUERY, { slug: target.slug });
  const brandingQuery = useQuery<unknown>(BRANDING_QUERY, {});

  const event = parseInviteEvent(eventQuery.data);
  const brandingTitle = inviteBrandingTitle(brandingQuery.data);
  const eventUnknown = eventQuery.error === null && !eventQuery.loading && event === undefined;

  let content: ReactNode;
  if (eventQuery.error !== null) {
    content = (
      <>
        <Banner variant="error">{t("mobile.invite.unreachable")}</Banner>
        <Button testId="invite-retry" variant="secondary" onClick={() => void eventQuery.refetch()}>
          {t("mobile.invite.retry")}
        </Button>
      </>
    );
  } else if (eventUnknown) {
    content = <Banner variant="info">{t("mobile.invite.missing")}</Banner>;
  } else if (event === undefined) {
    content = <Banner variant="loading">{t("mobile.invite.loading")}</Banner>;
  } else {
    const when = new Date(event.startsAt).toLocaleString(locale, {
      dateStyle: "long",
      timeStyle: "short",
    });
    content = (
      <>
        <Text variant="muted">
          {brandingTitle === "" ? t("mobile.invite.eyebrow") : brandingTitle}
        </Text>
        <Heading variant="page">{event.title}</Heading>
        <Text>{when}</Text>
        {event.location === "" ? null : <Text>{event.location}</Text>}
        {event.guestLimit === null ? null : (
          <Text variant="muted">{t("mobile.invite.guestLimit", { limit: event.guestLimit })}</Text>
        )}
        {event.description === "" ? null : <Text>{event.description}</Text>}
        <InviteForm eventId={event.id} />
        <Button
          testId="invite-open-browser"
          variant="ghost"
          onClick={() => {
            setBrowserFailed(false);
            Linking.openURL(`${target.origin}/e/${encodeURIComponent(target.slug)}`).catch(() =>
              setBrowserFailed(true),
            );
          }}
        >
          {t("mobile.invite.openBrowser")}
        </Button>
        {browserFailed ? (
          <Banner variant="error">{t("mobile.invite.openBrowserFailed")}</Banner>
        ) : null}
      </>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {content}
    </ScrollView>
  );
}
