export type InviteTarget = {
  /** Scheme, tenant subdomain and port: the only address the guest's name and mail may be sent to. */
  readonly origin: string;
  readonly slug: string;
};

type WebAddress = { readonly scheme: string; readonly host: string; readonly port: string };

// Parsed by hand: React Native's own URL object is incomplete, and a strict pattern rejects odd input by default.
const WEB_ADDRESS = /^(https?):\/\/([a-z0-9.-]+)(?::(\d{1,5}))?\/?$/i;
const IP_ADDRESS = /^[\d.]+$/;
const INVITE_LINK =
  /^(?:([a-z][a-z0-9+.-]*):\/\/)?([^\s/?#@:]+)(?::(\d{1,5}))?\/e\/([^\s/?#]+)\/?(?:[?#]\S*)?$/i;
const TENANT_LABEL = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

function webAddressOf(webUrl: string): WebAddress | undefined {
  const match = WEB_ADDRESS.exec(webUrl.trim());
  if (match === null) return undefined;
  const host = (match[2] ?? "").toLowerCase().replace(/^www\./, "");
  // A tenant is a subdomain, and an IP address has none.
  if (IP_ADDRESS.test(host)) return undefined;
  return {
    scheme: (match[1] ?? "").toLowerCase(),
    host,
    port: match[3] ?? "",
  };
}

/** False for an IP address: a host's invite page lives on a subdomain, so no invite link works there. */
export function canHoldInvites(webUrl: string): boolean {
  return webAddressOf(webUrl) !== undefined;
}

function originOf(address: WebAddress, host: string): string {
  return `${address.scheme}://${host}${address.port === "" ? "" : `:${address.port}`}`;
}

function decodedSlug(raw: string): string | undefined {
  try {
    const slug = decodeURIComponent(raw);
    return slug === "" ? undefined : slug;
  } catch {
    return undefined;
  }
}

/** Finds the link in a pasted message. Accepts only `<tenant>.<host of webUrl>/e/<slug>` with webUrl's scheme and port, so nothing the guest types can go to a foreign server. */
export function parseInviteLink(input: string, webUrl: string): InviteTarget | undefined {
  const web = webAddressOf(webUrl);
  if (web === undefined) return undefined;
  for (const word of input.split(/\s+/)) {
    const target = inviteTargetOf(word, web);
    if (target !== undefined) return target;
  }
  return undefined;
}

function inviteTargetOf(word: string, web: WebAddress): InviteTarget | undefined {
  const match = INVITE_LINK.exec(word);
  if (match === null) return undefined;
  const [, scheme, rawHost = "", port, rawSlug = ""] = match;
  if (scheme !== undefined && scheme.toLowerCase() !== web.scheme) return undefined;
  if ((port ?? "") !== web.port) return undefined;
  const host = rawHost.toLowerCase();
  const suffix = `.${web.host}`;
  if (!host.endsWith(suffix) || !TENANT_LABEL.test(host.slice(0, -suffix.length))) return undefined;
  const slug = decodedSlug(rawSlug);
  return slug === undefined ? undefined : { origin: originOf(web, host), slug };
}

export function inviteLinkOf(webUrl: string, tenantKey: string, slug: string): string | undefined {
  const web = webAddressOf(webUrl);
  if (web === undefined) return undefined;
  return `${originOf(web, `${tenantKey.toLowerCase()}.${web.host}`)}/e/${encodeURIComponent(slug)}`;
}
