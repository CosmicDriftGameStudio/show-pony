import { TenantQueries } from "@cosmicdrift/kumiko-bundled-features/tenant/constants";
import {
  useLocale,
  useNav,
  usePrimitives,
  useQuery,
  useTranslation,
} from "@cosmicdrift/kumiko-renderer";
import type { ReactNode } from "react";
import { inviteLinkOf } from "../invite-link.shared";

type ActiveTenant = { readonly key: string };

function formatStart(startsAt: string, locale: string): string {
  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) return startsAt;
  return new Intl.DateTimeFormat(locale, { dateStyle: "full", timeStyle: "short" }).format(date);
}

export function ShowPonyInviteLink(): ReactNode {
  const t = useTranslation();
  const locale = useLocale().locale();
  const { searchParams } = useNav();
  const { Banner, Heading, Text, Link, CopyButton, ShareButton } = usePrimitives();
  const tenantQuery = useQuery<ActiveTenant | null>(TenantQueries.me, {});

  const slug = searchParams["slug"];
  const title = searchParams["title"] ?? "";
  const startsAt = searchParams["startsAt"] ?? "";

  if (slug === undefined || slug === "") {
    return <Banner variant="warning">{t("showpony:invite.missing-slug")}</Banner>;
  }
  if (tenantQuery.error !== null) {
    return <Banner variant="error">{t("showpony:invite.error")}</Banner>;
  }
  if (tenantQuery.loading || tenantQuery.data === null) {
    return <Banner variant="loading">{t("showpony:invite.loading")}</Banner>;
  }

  const link = inviteLinkOf({
    appOrigin: window.location.origin,
    tenantKey: tenantQuery.data.key,
    slug,
  });
  const date = formatStart(startsAt, locale);

  return (
    <div className="flex flex-col gap-4">
      <Heading variant="page">{title}</Heading>
      <Text variant="muted">{date}</Text>
      <Text variant="code" testId="invite-link-url">
        {link}
      </Text>
      <div className="flex flex-wrap gap-3">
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
        <Link href={link} target="_blank" variant="button" testId="invite-link-view">
          {t("showpony:invite.view")}
        </Link>
      </div>
    </div>
  );
}
