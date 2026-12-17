import type { TranslationsByLocale } from "@cosmicdrift/kumiko-renderer";
import {
  formatPath,
  useLocale,
  useNav,
  usePrimitives,
  useQuery,
  useTranslation,
} from "@cosmicdrift/kumiko-renderer";
import { type ReactNode, useState } from "react";
import { Linking, ScrollView, StyleSheet } from "react-native";
import { WEB_URL } from "./config.ts";
import {
  mailPlainText,
  mailSubjectOf,
  pickTemplateSummary,
  type TemplateSummary,
} from "./mail-text.ts";

/** Id of the web screen this one stands in for: the schema's `mail-editor` of the document designer. */
export const MAIL_EDITOR_SCREEN_ID = "mail-editor";

const LIST_QUERY = "template-resolver:query:list";
const FIND_BY_ID_QUERY = "template-resolver:query:find-by-id";

type StoredTemplate = { readonly id: string; readonly content: unknown; readonly meta: unknown };

export const mailTemplateTranslations: TranslationsByLocale = {
  en: {
    "mobile.mail.subject": "Subject",
    "mobile.mail.body": "Text",
    "mobile.mail.loading": "Loading the mail template",
    "mobile.mail.error": "The mail template could not be loaded.",
    "mobile.mail.missing": "This mail template does not exist.",
    "mobile.mail.readOnly":
      "Your guests get this mail after they reply. Words in {braces} are filled in for each guest. You edit the mail in the web app.",
    "mobile.mail.openWeb": "Open the editor on the web",
    "mobile.mail.openFailed": "The web app could not be opened.",
  },
  de: {
    "mobile.mail.subject": "Betreff",
    "mobile.mail.body": "Text",
    "mobile.mail.loading": "Mail-Vorlage wird geladen",
    "mobile.mail.error": "Die Mail-Vorlage konnte nicht geladen werden.",
    "mobile.mail.missing": "Diese Mail-Vorlage gibt es nicht.",
    "mobile.mail.readOnly":
      "Diese Mail bekommen deine Gäste nach ihrer Antwort. Wörter in {Klammern} werden je Gast eingesetzt. Bearbeiten kannst du die Mail in der Web-App.",
    "mobile.mail.openWeb": "Editor im Web öffnen",
    "mobile.mail.openFailed": "Die Web-App konnte nicht geöffnet werden.",
  },
};

const styles = StyleSheet.create({ page: { padding: 16, gap: 12 } });

export function MailTemplateScreen(): ReactNode {
  const { Banner, Button, Heading, Text } = usePrimitives();
  const t = useTranslation();
  const nav = useNav();
  const uiLocale = useLocale().locale();
  const [openFailed, setOpenFailed] = useState(false);
  const slug = nav.searchParams["slug"] ?? "";

  const list = useQuery<readonly TemplateSummary[]>(LIST_QUERY, {
    kind: "mail",
    includeSystem: true,
  });
  const shown = pickTemplateSummary(list.data ?? [], slug, uiLocale);
  const stored = useQuery<StoredTemplate | null>(
    FIND_BY_ID_QUERY,
    { id: shown?.id ?? "" },
    { enabled: shown !== undefined },
  );

  const failed = list.error !== null || stored.error !== null;
  const loading = (list.loading && list.data === null) || (stored.loading && stored.data === null);
  const webAddress = `${WEB_URL ?? ""}${formatPath({
    screenId: MAIL_EDITOR_SCREEN_ID,
    ...(nav.route?.workspaceId !== undefined && { workspaceId: nav.route.workspaceId }),
  })}?slug=${encodeURIComponent(slug)}`;

  let content: ReactNode;
  if (failed) {
    content = <Banner variant="error">{t("mobile.mail.error")}</Banner>;
  } else if (loading) {
    content = <Banner variant="loading">{t("mobile.mail.loading")}</Banner>;
  } else if (stored.data === null || shown === undefined) {
    content = <Banner variant="info">{t("mobile.mail.missing")}</Banner>;
  } else {
    content = (
      <>
        <Heading variant="section">{t("mobile.mail.subject")}</Heading>
        <Text>{mailSubjectOf(stored.data.meta)}</Text>
        <Heading variant="section">{t("mobile.mail.body")}</Heading>
        <Text>{mailPlainText(stored.data.content)}</Text>
      </>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.page} contentInsetAdjustmentBehavior="automatic">
      {content}
      <Text variant="muted">{t("mobile.mail.readOnly")}</Text>
      <Button
        variant="secondary"
        onClick={() => {
          setOpenFailed(false);
          Linking.openURL(webAddress).catch(() => setOpenFailed(true));
        }}
      >
        {t("mobile.mail.openWeb")}
      </Button>
      {openFailed ? <Banner variant="error">{t("mobile.mail.openFailed")}</Banner> : null}
    </ScrollView>
  );
}
