export type InviteLinkParts = {
  readonly appOrigin: string;
  readonly tenantKey: string;
  readonly slug: string;
};

// The host app runs on the base domain (or www.), guests open the event on the tenant's subdomain of it.
export function inviteLinkOf({ appOrigin, tenantKey, slug }: InviteLinkParts): string {
  const origin = new URL(appOrigin);
  const baseHost = origin.host.replace(/^www\./, "");
  return `${origin.protocol}//${tenantKey}.${baseHost}/e/${encodeURIComponent(slug)}`;
}
