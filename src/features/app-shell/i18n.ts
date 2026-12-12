// Single source for app-shell's translation keys — feature.ts registers
// them server-side via r.translations(), client.ts derives the browser
// bundle from the same object so the two never drift apart.
export const APP_SHELL_TRANSLATION_KEYS = {
  "app-shell:workspace.host": { de: "Events", en: "Events" },
  "app-shell:workspace.platform": { de: "Plattform", en: "Platform" },
  // tenant feature label is tenant:nav.members; tenantClient bundles tenant.nav.members.
  "tenant:nav.members": { de: "Team", en: "Team" },
  // The framework text also says where to create a passkey; the read-only demo blocks that.
  "auth.login.passkeyHint": {
    de: "Fingerabdruck, Gesicht oder Geräte-PIN.",
    en: "Fingerprint, face or device PIN.",
  },
} as const;
