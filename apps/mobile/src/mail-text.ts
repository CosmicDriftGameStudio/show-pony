const HTML_ENTITIES: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

/** Stored mail bodies are HTML with `<span data-variable>` slots; the phone shows them as plain text with `{name}` slots. */
export function mailPlainText(html: unknown): string {
  if (typeof html !== "string") return "";
  return html
    .replace(/<span[^>]*data-variable="([^"]+)"[^>]*><\/span>/g, "{$1}")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h[1-6]|tr|li|table)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (entity) => HTML_ENTITIES[entity] ?? entity)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The subject lives in the template's `meta`, a JSON string or an object depending on the reader. */
export function mailSubjectOf(meta: unknown): string {
  const parsed = typeof meta === "string" ? safeParse(meta) : meta;
  if (typeof parsed !== "object" || parsed === null) return "";
  const subject: unknown = Object.getOwnPropertyDescriptor(parsed, "subject")?.value;
  return typeof subject === "string" ? subject.replace(/\{\{(\w+)\}\}/g, "{$1}") : "";
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export type TemplateSummary = {
  readonly id: string;
  readonly slug: string;
  readonly locale: string;
  readonly scope: string;
};

/** The version a tenant admin sees: the language asked for, then English, then any; an own version beats the system default. */
export function pickTemplateSummary(
  summaries: readonly TemplateSummary[],
  slug: string,
  uiLocale: string,
): TemplateSummary | undefined {
  const ofSlug = summaries.filter((summary) => summary.slug === slug);
  const ownFirst = (list: readonly TemplateSummary[]): TemplateSummary | undefined =>
    list.find((summary) => summary.scope === "tenant") ?? list[0];
  const language = uiLocale.split("-")[0] ?? "en";
  return (
    ownFirst(ofSlug.filter((summary) => summary.locale === language)) ??
    ownFirst(ofSlug.filter((summary) => summary.locale === "en")) ??
    ownFirst(ofSlug)
  );
}
