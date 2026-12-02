// D1 helpers and row mappers. Mirrors src/store.rs so API responses are identical.
type Row = Record<string, unknown>;

export const now = () => Math.floor(Date.now() / 1000);
export const id = () => crypto.randomUUID();

const parse = (value: unknown, fallback: unknown) => {
  try {
    return JSON.parse(String(value ?? ''));
  } catch {
    return fallback;
  }
};
const int = (value: unknown) => Number(value ?? 0);

export function lead(r: Row) {
  return {
    id: r.id, list_id: r.list_id, name: r.name, title: r.title, company: r.company, website: r.website,
    email: r.email, reason: r.reason, sources: parse(r.sources, []), verification: r.verification,
    provider: r.provider, mode: r.mode, selected: int(r.selected) === 1,
    qualification: parse(r.qualification, {}), enrichment_status: r.enrichment_status, cache_hit: int(r.cache_hit) === 1,
  };
}
export type LeadJson = ReturnType<typeof lead> & { approved_context?: string };

export function list(r: Row) {
  return {
    id: r.id, name: r.name, requirements: r.requirements, criteria: parse(r.criteria, {}),
    desired_count: int(r.desired_count), mode: r.mode, state: r.state, saved: int(r.saved) === 1,
    warning: r.warning, created_at: int(r.created_at), count: int(r.lead_count), draft_count: int(r.draft_count),
  };
}

export function draft(r: Row) {
  return {
    id: r.id, lead_id: r.lead_id, subject: r.subject, body: r.body, brief: parse(r.brief, {}), mode: r.mode,
    version: int(r.version), state: r.state, updated_at: int(r.updated_at), ai_provider: r.ai_provider, ai_model: r.ai_model,
  };
}

export const LIST_SELECT =
  'SELECT x.*,(SELECT COUNT(*) FROM leads l WHERE l.list_id=x.id AND l.removed=0) AS lead_count,(SELECT COUNT(*) FROM drafts d JOIN leads l ON l.id=d.lead_id WHERE l.list_id=x.id AND l.removed=0) AS draft_count FROM lead_lists x';

export async function first<T = Row>(db: D1Database, sql: string, ...binds: unknown[]): Promise<T | null> {
  return db.prepare(sql).bind(...binds).first<T>();
}
export async function all<T = Row>(db: D1Database, sql: string, ...binds: unknown[]): Promise<T[]> {
  return (await db.prepare(sql).bind(...binds).all<T>()).results;
}
export async function run(db: D1Database, sql: string, ...binds: unknown[]): Promise<number> {
  return (await db.prepare(sql).bind(...binds).run()).meta.changes ?? 0;
}
export async function scalar(db: D1Database, sql: string, ...binds: unknown[]): Promise<number> {
  const row = await db.prepare(sql).bind(...binds).first<Row>();
  return row ? Number(Object.values(row)[0] ?? 0) : 0;
}

/** Treg spending used plus reservations still held, in micro-dollars. */
export async function budgetUse(db: D1Database) {
  const spent = await scalar(db, "SELECT COALESCE(SUM(cost_micro),0) FROM provider_calls WHERE provider='treg' AND state='completed'");
  const reserved = await scalar(db, 'SELECT COALESCE(SUM(reserved_micro),0) FROM operations');
  const budget = await scalar(db, "SELECT budget_micro FROM settings WHERE id='local'");
  return { spent, reserved, budget };
}
