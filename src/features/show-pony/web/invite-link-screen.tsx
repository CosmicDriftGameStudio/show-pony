import { TenantQueries } from "@cosmicdrift/kumiko-bundled-features/tenant/constants";
import {
  useLocale,
  useNav,
  usePrimitives,
  useQuery,
  useTranslation,
} from "@cosmicdrift/kumiko-renderer";
import { PageSection, Stack } from "@cosmicdrift/kumiko-renderer/web";
import type { ReactNode } from "react";
import { eventStartText, inviteLinkOf } from "../invite-link.shared";

export function ShowPonyInviteLink(): ReactNode {
  return (
    <PageSection maxWidth="3xl">
      <InviteLinkContent />
    </PageSection>
  );
}

function InviteLinkContent(): ReactNode {
  const t = useTranslation();
  const locale = useLocale().locale();
  const { searchParams } = useNav();
  const { Banner, Heading, Text, Link, CopyButton, ShareButton } = usePrimitives();
  const tenantQuery = useQuery<{ readonly key?: unknown } | null>(TenantQueries.me, {});

  const slug = searchParams["slug"];
  const title = searchParams["title"] ?? "";
  const startsAt = searchParams["startsAt"] ?? "";

  if (slug === undefined || slug === "") {
    return <Banner variant="warning">{t("showpony:invite.missing-slug")}</Banner>;
  }
  if (tenantQuery.loading) {
    return <Banner variant="loading">{t("showpony:invite.loading")}</Banner>;
  }
  const tenantKey = tenantQuery.data?.key;
  if (tenantQuery.error !== null || typeof tenantKey !== "string" || tenantKey === "") {
    return <Banner variant="error">{t("showpony:invite.error")}</Banner>;
  }

  const link = inviteLinkOf({
    appOrigin: window.location.origin,
    tenantKey,
    slug,
  });
  const date = eventStartText(startsAt, locale);

  return (
    <Stack gap="md">
      <Heading variant="page">{title}</Heading>
      <Text variant="muted">{date}</Text>
      <Text variant="code" testId="invite-link-url">
        {link}
      </Text>
      <div className="flex flex-wrap items-center gap-3">
        <CopyButton
          text={link}
          label={t("showpony:invite.copy")}
          copiedLabel={t("showpony:invite.copied")}
          variant="primary"
          testId="invite-link-copy"
        />
        <ShareButton
          target="system"
          text={t("showpony:invite.share-text", { title, date, link })}
          title={title}
          label={t("showpony:invite.share")}
          testId="invite-link-share"
        />
        <Link href={link} target="_blank" testId="invite-link-view">
          {t("showpony:invite.view")}
        </Link>
      </div>
    </Stack>
  );
}
