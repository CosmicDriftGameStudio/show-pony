// Shared read helpers for demo-event seeds. Underscore prefix → ignored by es-ops runner.
//
// RUNTIME: seeds/ is copied into the Docker image WITHOUT src/ and WITHOUT
// @cosmicdrift/* in node_modules — only type-only framework imports + inline QNs.

import type { TenantId } from "@cosmicdrift/kumiko-framework/engine";
import type { SeedMigration } from "@cosmicdrift/kumiko-framework/es-ops";

export const DEMO_TENANT_ID = "00000000-0000-4000-8000-0000000000a1" as TenantId;
export const ACME_TENANT_ID = "00000000-0000-4000-8000-0000000000a2" as TenantId;

export type EventRow = { id: string; version: number };

// guard:dup-ok seeds ship without @cosmicdrift/* at runtime, so a shared type guard can't be imported here
export function idOf(data: unknown): string | undefined {
  if (typeof data !== "object" || data === null || !("id" in data)) return undefined;
  return typeof data.id === "string" ? data.id : undefined;
}

export const EVENT_LIST_QN = "showpony:query:event:list";

function firstRowOf(result: unknown): unknown {
  if (typeof result !== "object" || result === null || !("rows" in result)) return undefined;
  return Array.isArray(result.rows) ? result.rows[0] : undefined;
}

function toEventRow(row: unknown): EventRow | null {
  if (typeof row !== "object" || row === null || !("id" in row) || !("version" in row)) return null;
  if (typeof row.id !== "string") return null;
  return { id: row.id, version: Number(row.version) };
}

export async function findEventBySlug(
  ctx: Pick<Parameters<SeedMigration["run"]>[0], "systemQueryAs">,
  tenantId: TenantId,
  slug: string,
): Promise<EventRow | null> {
  const result = await ctx.systemQueryAs(
    EVENT_LIST_QN,
    { filter: { field: "slug", op: "eq", value: slug }, limit: 1 },
    tenantId,
  );
  return toEventRow(firstRowOf(result));
}
