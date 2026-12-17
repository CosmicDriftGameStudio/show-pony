import { describe, expect, test } from "bun:test";
import { mailPlainText, mailSubjectOf, pickTemplateSummary } from "./mail-text.ts";

describe("mailPlainText", () => {
  test("turns paragraphs and variable slots into plain text", () => {
    const html =
      '<h2>Thanks, <span data-variable="name"></span></h2><p>You are &quot;in&quot; for <span data-variable="eventTitle"></span>.</p>';
    expect(mailPlainText(html)).toBe('Thanks, {name}\n\nYou are "in" for {eventTitle}.');
  });

  test("a template without a body is empty text", () => {
    expect(mailPlainText(null)).toBe("");
  });
});

describe("mailSubjectOf", () => {
  test("reads the subject from a JSON string and shows slots with single braces", () => {
    expect(mailSubjectOf('{"subject":"Re: {{eventTitle}}"}')).toBe("Re: {eventTitle}");
  });

  test("returns an empty subject for missing or broken meta", () => {
    expect(mailSubjectOf(null)).toBe("");
    expect(mailSubjectOf("not json")).toBe("");
  });
});

describe("pickTemplateSummary", () => {
  const rows = [
    { id: "1", slug: "a", locale: "en", scope: "system" },
    { id: "2", slug: "a", locale: "de", scope: "system" },
    { id: "3", slug: "a", locale: "de", scope: "tenant" },
  ];

  test("prefers the own version in the asked language", () => {
    expect(pickTemplateSummary(rows, "a", "de-DE")?.id).toBe("3");
  });

  test("falls back to English, then to any language", () => {
    expect(pickTemplateSummary(rows, "a", "fr")?.id).toBe("1");
    expect(pickTemplateSummary(rows.slice(1, 2), "a", "fr")?.id).toBe("2");
    expect(pickTemplateSummary(rows.slice(1), "a", "fr")?.id).toBe("3");
  });
});
