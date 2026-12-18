import { describe, expect, test } from "bun:test";
import { composeFeatures } from "@cosmicdrift/kumiko-server-runtime/compose-features";
import { buildAppFeatures, HAS_AUTH } from "../run-config";

const features = composeFeatures(buildAppFeatures({ baseDomain: "show-pony.test" }), {
  includeBundled: HAS_AUTH,
});
const notifications = features.flatMap((feature) =>
  Object.values(feature.notifications).map((notification) => ({
    feature: feature.name,
    notification,
  })),
);
const translations = Object.assign({}, ...features.map((feature) => feature.translations));

describe("notification catalog of the assembled app", () => {
  test("every notification has a catalog entry", () => {
    const without = notifications
      .filter(({ notification }) => notification.catalog === undefined)
      .map(({ feature, notification }) => `${feature}:${notification.name}`);
    expect(without).toEqual([]);
  });

  // Bundled features ship their own category texts through the locale packs.
  test("every category of the app has a label and a hint in German and English", () => {
    const categories = new Set(
      notifications.flatMap(({ feature, notification }) =>
        feature === "showpony" && notification.catalog ? [notification.catalog.category] : [],
      ),
    );
    expect(categories.has("guest-replies")).toBe(true);
    expect(categories.has("guest-confirmations")).toBe(true);
    for (const category of categories) {
      for (const part of ["label", "hint"]) {
        const entry = translations[`delivery.category.${category}.${part}`];
        expect({ category, part, de: Boolean(entry?.de), en: Boolean(entry?.en) }).toEqual({
          category,
          part,
          de: true,
          en: true,
        });
      }
    }
  });
});
