// API routes. One-to-one port of src/api.rs and src/workflows.rs handlers.
import core from './core';
import { ApiError, bad, json, missing, readJson } from './http';
import { LIST_SELECT, all, budgetUse, draft, first, id, lead, list, now, run, scalar } from './db';
import { AI_PROVIDERS, choice, config, configured, selectedProvider, type Env } from './env';
import { cancelRemote, finishCancellation, markInterrupted, spawn } from './jobs';

type Json = Record<string, any>;
const isUuid = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const textValid = (value: unknown, max: number) => typeof value === 'string' && core.textValid(value, max);
const criteriaValid = (c: Json | undefined) => !!c && ['industry', 'geography', 'company_type', 'roles', 'additional'].every(k => textValid(c[k] ?? '', 4000));

// ---------- settings ----------
export async function settings(env: Env) {
  const c = config(env);
  const db = env.DB;
  const r = await first<Json>(db, "SELECT * FROM settings WHERE id='local'");
  if (!r) throw new ApiError(500, 'Run the D1 migrations before using the workspace.');
  const { spent, reserved } = await budgetUse(db);
  const tokens = await first<Json>(db, "SELECT COALESCE(SUM(input_tokens),0) AS input_tokens,COALESCE(SUM(output_tokens),0) AS output_tokens FROM provider_calls WHERE provider IN('openai','gemini','claude','compatible','gemini_decisions','antigravity')");
  const saved_lists = await scalar(db, 'SELECT COUNT(*) FROM lead_lists WHERE saved=1');
  const saved_leads = await scalar(db, 'SELECT COUNT(*) FROM leads WHERE removed=0 AND list_id IN(SELECT id FROM lead_lists WHERE saved=1)');
  const saved_drafts = await scalar(db, 'SELECT COUNT(*) FROM drafts d JOIN leads l ON l.id=d.lead_id WHERE l.removed=0');
  let qualification_policy = {};
  try { qualification_policy = JSON.parse(r.qualification_policy); } catch { /* keep empty */ }
  return json({
    qualification_policy, decisions_configured: !!c.geminiKey, agent_configured: !!c.geminiKey, agent_id: 'antigravity-preview-09-2026',
    ai_provider: selectedProvider(c, r.ai_provider), ai_provider_managed: !!c.aiProvider, hosting: 'cloudflare',
    ai_providers: AI_PROVIDERS.map(p => { const ai = choice(c, p); return { id: p, name: core.aiLabel(p), configured: configured(c, p), model: ai.model, fallback_models: ai.fallbackModels ?? [] }; }),
    mode: r.mode, treg_configured: !!c.tregKey, openai_configured: !!c.openaiKey, model: c.openaiModel,
    budget_micro: Number(r.budget_micro), spent_micro: spent, reserved_micro: reserved,
    input_tokens: Number(tokens?.input_tokens ?? 0), output_tokens: Number(tokens?.output_tokens ?? 0),
    saved_lists, saved_leads, saved_drafts,
    brief: { product: r.product, value_proposition: r.value_proposition, tone: r.tone, cta: r.cta, sender: r.sender },
  });
}

export async function saveSettings(request: Request, env: Env) {
  const input = await readJson<Json>(request);
  const managed = config(env).aiProvider;
  if (managed && input.ai_provider != null && input.ai_provider !== managed) throw bad('The AI provider is managed by AI_PROVIDER in Cloudflare. Change it there.');
  if (input.ai_provider != null && !AI_PROVIDERS.includes(input.ai_provider)) throw bad('Choose a supported AI provider.');
  if (input.qualification_policy != null) {
    const invalid = core.validatePolicy(input.qualification_policy);
    if (invalid) throw bad(invalid);
  }
  const budget = Number(input.budget_micro);
  if (!Number.isInteger(budget) || budget < 0 || budget > 1_000_000_000) throw bad('Set a research budget between $0 and $1,000.');
  const brief = input.brief ?? {};
  if (['product', 'value_proposition', 'tone', 'cta', 'sender'].some(k => !textValid(brief[k] ?? '', 3000))) throw bad('A settings field is too long.');
  await run(env.DB, "UPDATE settings SET budget_micro=?,product=?,value_proposition=?,tone=?,cta=?,sender=?,ai_provider=COALESCE(?,ai_provider),qualification_policy=COALESCE(?,qualification_policy) WHERE id='local'",
    budget, brief.product ?? '', brief.value_proposition ?? '', brief.tone ?? '', brief.cta ?? '', brief.sender ?? '', input.ai_provider ?? null,
    input.qualification_policy ? JSON.stringify({ ...core.defaultPolicy(), ...input.qualification_policy }) : null);
  return json({ ok: true });
}

export async function setMode(request: Request, env: Env) {
  const { mode } = await readJson<Json>(request);
  if (mode !== 'live' && mode !== 'demo') throw bad('Choose live or demo.');
  await run(env.DB, "UPDATE settings SET mode=? WHERE id='local'", mode);
  return json({ ok: true });
}

// ---------- requirements and lists ----------
function checkRequirements(input: Json) {
  const text = typeof input.requirements === 'string' ? input.requirements.trim() : '';
  const count = Number(input.desired_count);
  if (text.length < 10 || !core.textValid(input.requirements, 4000) || !Number.isInteger(count) || count < 1 || count > 50) {
    throw bad('Describe your audience in 10–4,000 characters and choose 1–50 leads.');
  }
  return { text, count };
}

/** Public, stateless preparation: no database writes or outbound provider requests. */
export async function previewRequirements(request: Request) {
  const input = await readJson<Json>(request);
  const { text, count } = checkRequirements(input);
  return json({ list: { id: null, requirements: text, criteria: core.interpret(text), desired_count: count, mode: 'live', state: 'review' }, quote: null });
}

async function quote(env: Env) {
  const c = config(env);
  if (!c.tregKey) return { estimated_micro: null, note: 'Treg requires a server token. No live lookup has been made.' };
  try {
    const response = await fetch(`${c.tregBase}/catalog/endpoints/treg.people.search`, { signal: AbortSignal.timeout(8000) });
    const v: Json = await response.json();
    const cost = v?.endpoint?.cost ?? {};
    const estimated = cost.varies !== false ? null : typeof cost.usd === 'number' ? Math.ceil(cost.usd * 1e6) : null;
    return { estimated_micro: estimated, note: "Treg's routed price varies with provider, requested rows, and enrichment. The confirmed per-search ceiling is enforced; the receipt reports actual charges." };
  } catch {
    return { estimated_micro: null, note: 'A fixed quote is unavailable. The per-search spending ceiling is still sent to Treg.' };
  }
}

export async function createList(request: Request, env: Env) {
  const input = await readJson<Json>(request);
  const { text, count } = checkRequirements(input);
  const mode = (await first<Json>(env.DB, "SELECT mode FROM settings WHERE id='local'"))?.mode ?? 'live';
  const cid = isUuid(input.request_id) ? input.request_id : id();
  const criteria = core.interpret(text);
  await run(env.DB, 'INSERT INTO lead_lists(id,name,requirements,criteria,desired_count,mode,created_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING', cid, core.listName(criteria, text), text, JSON.stringify(criteria), count, mode, now());
  return json({ id: cid, criteria, quote: await quote(env), interpretation: 'Suggested fields from your wording. Review and correct them; the complete brief is always retained.' });
}

export async function lists(env: Env) {
  const rows = await all<Json>(env.DB, `${LIST_SELECT} ORDER BY x.created_at DESC,x.id`);
  return json({ lists: rows.map(list) });
}

export async function listDetail(env: Env, cid: string) {
  const row = await first<Json>(env.DB, `${LIST_SELECT} WHERE x.id=?`, cid);
  if (!row) throw missing();
  const leads = await all<Json>(env.DB, 'SELECT * FROM leads WHERE list_id=? AND removed=0 ORDER BY created_at,id', cid);
  const drafts = await all<Json>(env.DB, 'SELECT d.* FROM drafts d JOIN leads l ON l.id=d.lead_id WHERE l.list_id=? AND l.removed=0', cid);
  const operation = await first<Json>(env.DB, 'SELECT id FROM operations WHERE list_id=? ORDER BY created_at DESC,rowid DESC LIMIT 1', cid);
  return json({ list: list(row), leads: leads.map(lead), drafts: drafts.map(draft), operation_id: operation?.id ?? null, quote: row.state === 'review' ? await quote(env) : null });
}

export async function saveList(request: Request, env: Env, cid: string) {
  const input = await readJson<Json>(request);
  if (input.name != null && (typeof input.name !== 'string' || !input.name.trim() || !core.textValid(input.name, 200))) throw bad('Use a list name of 1–200 characters.');
  const n = await run(env.DB, 'UPDATE lead_lists SET name=COALESCE(?,name),saved=COALESCE(?,saved) WHERE id=?', input.name ?? null, input.saved == null ? null : input.saved ? 1 : 0, cid);
  if (!n) throw missing();
  return json({ ok: true });
}

// ---------- research ----------
export async function research(request: Request, env: Env, cid: string) {
  const c = config(env);
  const input = await readJson<Json>(request);
  const count = Number(input.desired_count), cap = Number(input.max_cost_micro);
  if (input.confirmed !== true || !Number.isInteger(count) || count < 1 || count > 50 || !Number.isInteger(cap) || cap < 1 || cap > 10_000_000 || !criteriaValid(input.criteria)) {
    throw bad('Confirm the requirements, 1–50 leads, and a spending ceiling of at most $10.');
  }
  const row = await first<Json>(env.DB, 'SELECT mode,state FROM lead_lists WHERE id=?', cid);
  if (!row) throw missing();
  const mode = row.mode;
  const fingerprint = `research:${cid}`;
  const existing = await first<Json>(env.DB, 'SELECT id FROM operations WHERE fingerprint=?', fingerprint);
  if (existing) return json({ operation_id: existing.id, reused: true });
  if (mode === 'live' && !c.tregKey) throw bad('Treg is not configured. Add TREG_TOKEN on the server or create a new search in Demo mode.');
  let policy = input.qualification;
  if (policy == null) {
    try { policy = JSON.parse((await first<Json>(env.DB, "SELECT qualification_policy FROM settings WHERE id='local'"))?.qualification_policy); } catch { throw bad('Saved qualification settings are invalid.'); }
  }
  policy = { ...core.defaultPolicy(), ...policy };
  const invalid = core.validatePolicy(policy);
  if (invalid) throw bad(invalid);
  if (mode === 'live' && policy.enabled && !c.geminiKey) throw bad('Configure the Gemini API key before enabling the Decision 1 gate. No Treg search was started.');
  const { spent, reserved, budget } = await budgetUse(env.DB);
  if (mode === 'live' && spent + reserved + cap > budget) throw bad('This search would exceed the remaining research budget. Lower its ceiling or adjust Settings.');
  const criteria = { industry: '', geography: '', company_type: '', roles: '', additional: '', ...input.criteria };
  const payload = { criteria, desired_count: count, max_cost_micro: cap, qualification: policy };
  const op = id();
  const results = await env.DB.batch([
    env.DB.prepare("UPDATE lead_lists SET criteria=?,desired_count=?,state='researching',research_policy=? WHERE id=?").bind(JSON.stringify(criteria), count, JSON.stringify(policy), cid),
    env.DB.prepare("INSERT INTO operations(id,kind,list_id,fingerprint,payload,mode,state,reserved_micro,created_at,updated_at) VALUES(?1,'research',?2,?3,?4,?5,'queued',?6,?7,?7) ON CONFLICT(fingerprint) DO NOTHING").bind(op, cid, fingerprint, JSON.stringify(payload), mode, mode === 'live' ? cap : 0, now()),
  ]);
  if (!results[1].meta.changes) {
    const raced = await first<Json>(env.DB, 'SELECT id FROM operations WHERE fingerprint=?', fingerprint);
    return json({ operation_id: raced?.id, reused: true });
  }
  await spawn(env, op);
  return json({ operation_id: op, reused: false });
}

// ---------- enrichment and company context ----------
async function startWorkflow(request: Request, env: Env, listId: string, kind: 'enrich' | 'context') {
  const c = config(env);
  const a = await readJson<Json>(request);
  const cap = a.max_cost_micro ?? 250000, tokens = a.max_agent_tokens ?? 20000;
  if (a.confirmed !== true || !isUuid(a.request_id) || !Number.isInteger(cap) || cap < 0 || cap > 10_000_000 || !Number.isInteger(tokens) || tokens < 1000 || tokens > 50000) {
    throw bad('Confirm the action with a valid request ID, a research ceiling of $0–$10, and an agent token limit of 1,000–50,000.');
  }
  const fingerprint = `${kind}:${listId}:${a.request_id}`;
  const existing = await first<Json>(env.DB, 'SELECT id FROM operations WHERE fingerprint=?', fingerprint);
  if (existing) return json({ operation_id: existing.id, reused: true });
  const r = await first<Json>(env.DB, 'SELECT mode,research_policy FROM lead_lists WHERE id=?', listId);
  if (!r) throw missing();
  if (r.mode !== 'live') throw bad('External enrichment and Agent research require a live list. No demo result is substituted.');
  if (kind === 'context' && !c.geminiKey) throw bad('Configure the Gemini API key to use company research.');
  let policy: Json;
  try { policy = { ...core.defaultPolicy(), ...JSON.parse(r.research_policy) }; } catch { throw bad('Invalid saved qualification policy'); }
  const rows = await all<Json>(env.DB, 'SELECT * FROM leads WHERE list_id=? AND selected=1 AND removed=0 ORDER BY id', listId);
  const leads = rows.map(lead).filter(l => kind === 'context' || (l.email === '' && (!policy.enabled || l.qualification?.approved === true)));
  if (!leads.length) throw bad('No selected leads are eligible. Enrichment needs a missing email and, when enabled, an approved qualification result.');
  if (kind === 'context' && leads.length > 5) throw bad('Select at most five leads for a bounded Agent research task.');
  const busy = await scalar(env.DB, "SELECT COUNT(*) FROM operations WHERE list_id=? AND state IN('queued','running','cancel_requested')", listId);
  if (busy > 0) throw bad("Wait for or cancel this list's existing operation before starting another.");
  const reserve = kind === 'enrich' ? cap : 0;
  const { spent, reserved, budget } = await budgetUse(env.DB);
  if (reserve > 0 && spent + reserved + reserve > budget) throw bad('This action exceeds the remaining Treg budget.');
  const op = id();
  const payload = { leads, qualification: policy, max_cost_micro: cap, max_agent_tokens: tokens };
  await run(env.DB, "INSERT INTO operations(id,kind,list_id,fingerprint,payload,mode,state,total,reserved_micro,created_at,updated_at) VALUES(?1,?2,?3,?4,?5,'live','queued',?6,?7,?8,?8)", op, kind, listId, fingerprint, JSON.stringify(payload), leads.length, reserve, now());
  await spawn(env, op);
  return json({ operation_id: op });
}
export const enrich = (request: Request, env: Env, listId: string) => startWorkflow(request, env, listId, 'enrich');
export const context = (request: Request, env: Env, listId: string) => startWorkflow(request, env, listId, 'context');

export async function getContext(env: Env, lid: string) {
  const r = await first<Json>(env.DB, 'SELECT * FROM research_context WHERE lead_id=?', lid);
  if (!r) return json({ notes: '', sources: [], approved: false });
  let sources = [];
  try { sources = JSON.parse(r.sources); } catch { /* keep empty */ }
  return json({ notes: r.notes, sources, approved: Number(r.approved) === 1, interaction_id: r.interaction_id });
}

export async function approveContext(request: Request, env: Env, lid: string) {
  const a = await readJson<Json>(request);
  const notes = typeof a.notes === 'string' ? a.notes : '';
  if (notes.length > 30000 || notes.includes('\0') || (a.approved && !notes.trim())) throw bad('Review context text before approving it; maximum 30,000 characters.');
  const n = await run(env.DB, 'UPDATE research_context SET notes=?,approved=? WHERE lead_id=?', notes, a.approved ? 1 : 0, lid);
  if (!n) throw missing();
  return json({ ok: true });
}

// ---------- operations ----------
export async function operation(env: Env, op: string) {
  await markInterrupted(env.DB);
  const r = await first<Json>(env.DB, 'SELECT * FROM operations WHERE id=?', op);
  if (!r) throw missing();
  const rows = await all<Json>(env.DB, 'SELECT step,provider,state,call_id,cost_micro,cost_known,input_tokens,output_tokens,created_at FROM provider_calls WHERE operation_id=? ORDER BY created_at,id', op);
  return json({
    receipts: rows.map(x => ({ step: x.step, provider: x.provider, state: x.state, call_id: x.call_id, cost_micro: Number(x.cost_micro), cost_known: Number(x.cost_known) === 1, input_tokens: Number(x.input_tokens), output_tokens: Number(x.output_tokens), created_at: Number(x.created_at) })),
    id: r.id, kind: r.kind, list_id: r.list_id, state: r.state, progress: Number(r.progress), total: Number(r.total), error: r.error, mode: r.mode,
    cost_micro: Number(r.cost_micro), cost_known: Number(r.cost_known) === 1, reserved_micro: Number(r.reserved_micro),
  });
}

export async function resumeOperation(env: Env, op: string) {
  const n = await run(env.DB, "UPDATE operations SET state='queued',error='' WHERE id=? AND state IN('attention','interrupted')", op);
  if (!n) throw bad('Only an interrupted operation can be resumed.');
  await spawn(env, op);
  return json({ operation_id: op });
}

export async function cancel(env: Env, op: string) {
  const row = await first<Json>(env.DB, 'SELECT state FROM operations WHERE id=?', op);
  if (!row) throw missing();
  if (row.state === 'completed' || row.state === 'canceled') return json({ state: row.state });
  await run(env.DB, "UPDATE operations SET state='cancel_requested',error='Cancellation requested. In-flight provider work may still complete.' WHERE id=?", op);
  const tasks = await all<Json>(env.DB, "SELECT request_key,call_id FROM provider_calls WHERE operation_id=? AND provider='antigravity' AND state='running' AND call_id<>''", op);
  for (const task of tasks) {
    try { await cancelRemote(config(env), task.call_id); } catch (error) { throw new ApiError(502, (error as Error).message); }
    await run(env.DB, "UPDATE provider_calls SET state='canceled' WHERE request_key=?", task.request_key);
  }
  if (row.state !== 'running') await finishCancellation(env.DB, op);
  return json({ state: 'cancel_requested' });
}

// ---------- leads ----------
export async function editLead(request: Request, env: Env, lid: string) {
  const input = await readJson<Json>(request);
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name || !['name', 'title', 'company'].every(k => textValid(input[k] ?? '', 300)) || !textValid(input.reason ?? '', 5000) || !core.validEmail(input.email ?? '')) {
    throw bad('Check the name, field lengths, and email address.');
  }
  const website = core.safeUrl(input.website ?? '');
  if (input.website && !website) throw bad('Enter a valid HTTP or HTTPS company website.');
  const n = await run(env.DB, "UPDATE leads SET name=?2,title=?3,company=?4,website=?5,email=?6,reason=?7,selected=?8,qualification=CASE WHEN name=?2 AND title=?3 AND company=?4 AND website=?5 AND reason=?7 THEN qualification ELSE '{}' END,cache_hit=CASE WHEN email=?6 THEN cache_hit ELSE 0 END,verification=CASE WHEN provider_email=?6 THEN provider_verification ELSE 'unknown' END WHERE id=?1 AND removed=0",
    lid, name, input.title ?? '', input.company ?? '', website, String(input.email ?? '').trim(), input.reason ?? '', input.selected ? 1 : 0);
  if (!n) throw missing();
  return json({ ok: true });
}

export async function removeLead(env: Env, lid: string) {
  const n = await run(env.DB, 'UPDATE leads SET removed=1,selected=0 WHERE id=?', lid);
  if (!n) throw missing();
  return json({ ok: true });
}

// ---------- drafts ----------
async function ensureAi(env: Env, mode: string) {
  if (mode === 'demo') return;
  const c = config(env);
  const saved = (await first<Json>(env.DB, "SELECT ai_provider FROM settings WHERE id='local'"))?.ai_provider;
  const selected = selectedProvider(c, saved);
  if (!configured(c, selected)) throw bad(`${core.aiLabel(selected)} is not configured. Set AI_PROVIDER, AI_MODEL, and secret AI_API_KEY in Cloudflare.`);
}
function checkBrief(brief: Json) {
  const invalid = core.validateBrief({ product: '', value_proposition: '', tone: '', cta: '', sender: '', ...brief });
  if (invalid) throw bad(invalid);
}

async function createDraftOperation(env: Env, listId: string, mode: string, ids: string[], brief: Json, fingerprintBase: string, target: string | null) {
  const c = config(env);
  const saved = (await first<Json>(env.DB, "SELECT ai_provider FROM settings WHERE id='local'"))?.ai_provider;
  const selected = selectedProvider(c, saved);
  let ai;
  try { ai = choice(c, selected); } catch (error) { throw bad((error as Error).message); }
  const fallbackIdentity = ai.fallbackModels?.length ? ':' + ai.fallbackModels.join(',') : '';
  const fingerprint = `${fingerprintBase}:${ai.provider}:${ai.model}${fallbackIdentity}`;
  const existing = await first<Json>(env.DB, 'SELECT id FROM operations WHERE fingerprint=?', fingerprint);
  if (existing) return json({ operation_id: existing.id, reused: true });
  // One query for every lead snapshot and its approved context (Free plan: 50 queries per invocation).
  const rows = await all<Json>(env.DB, 'SELECT l.*,rc.notes AS approved_notes FROM leads l LEFT JOIN research_context rc ON rc.lead_id=l.id AND rc.approved=1 WHERE l.removed=0 AND l.id IN (SELECT value FROM json_each(?)) ORDER BY l.id', JSON.stringify(ids));
  if (rows.length !== ids.length) throw missing();
  const snapshots = rows.map(r => {
    const snapshot: Json = lead(r);
    if (r.approved_notes != null) snapshot.approved_context = r.approved_notes;
    return snapshot;
  });
  const op = id();
  const payload = { leads: snapshots, brief: { product: '', value_proposition: '', tone: '', cta: '', sender: '', ...brief }, target, ai };
  await run(env.DB, "INSERT INTO operations(id,kind,list_id,fingerprint,payload,mode,state,total,created_at,updated_at) VALUES(?1,'drafts',?2,?3,?4,?5,'queued',?6,?7,?7) ON CONFLICT(fingerprint) DO NOTHING", op, listId, fingerprint, JSON.stringify(payload), mode, ids.length, now());
  const actual = (await first<Json>(env.DB, 'SELECT id FROM operations WHERE fingerprint=?', fingerprint))?.id;
  await spawn(env, actual);
  return json({ operation_id: actual });
}

export async function generateDrafts(request: Request, env: Env) {
  const input = await readJson<Json>(request);
  checkBrief(input.brief ?? {});
  const pending = await first<Json>(env.DB, "SELECT id FROM operations WHERE list_id=? AND kind='drafts' AND state IN('queued','running','attention','interrupted') ORDER BY created_at DESC LIMIT 1", input.list_id);
  if (pending) return json({ operation_id: pending.id, reused: true });
  const row = await first<Json>(env.DB, 'SELECT mode FROM lead_lists WHERE id=?', input.list_id);
  if (!row) throw missing();
  await ensureAi(env, row.mode);
  const rows = await all<Json>(env.DB, 'SELECT id FROM leads l WHERE list_id=? AND selected=1 AND removed=0 AND NOT EXISTS(SELECT 1 FROM drafts d WHERE d.lead_id=l.id) ORDER BY id', input.list_id);
  if (!rows.length) throw bad('Select leads without drafts. Existing drafts are preserved; regenerate them individually.');
  const ids = rows.map(r => String(r.id));
  const brief = { product: '', value_proposition: '', tone: '', cta: '', sender: '', ...input.brief };
  return createDraftOperation(env, input.list_id, row.mode, ids, brief, `drafts:${input.list_id}:${ids.join(',')}:${JSON.stringify(brief)}`, null);
}

export async function drafts(env: Env) {
  const rows = await all<Json>(env.DB, 'SELECT d.*,l.name,l.company,l.email,l.list_id FROM drafts d JOIN leads l ON l.id=d.lead_id WHERE l.removed=0 ORDER BY d.updated_at DESC');
  return json({ drafts: rows.map(r => ({ ...draft(r), name: r.name, company: r.company, email: r.email, list_id: r.list_id })) });
}

export async function editDraft(request: Request, env: Env, did: string) {
  const input = await readJson<Json>(request);
  const subject = typeof input.subject === 'string' ? input.subject : '';
  const body = typeof input.body === 'string' ? input.body : '';
  if (!subject.trim() || !core.textValid(subject, 300) || /[\r\n]/.test(subject) || !body.trim() || !core.textValid(body, 20000)) {
    throw bad('Enter a subject (up to 300 characters) and body (up to 20,000 characters).');
  }
  const version = Number(input.version);
  const n = await run(env.DB, 'UPDATE drafts SET subject=?,body=?,version=version+1,updated_at=? WHERE id=? AND version=?', subject.trim(), body, now(), did, version);
  if (!n) throw new ApiError(409, 'This draft changed in another tab. Reload it before saving.');
  return json({ ok: true, version: version + 1 });
}

export async function regenerate(request: Request, env: Env, did: string) {
  const input = await readJson<Json>(request);
  checkBrief(input.brief ?? {});
  if (!isUuid(input.request_id)) throw bad('A valid request id is required.');
  const r = await first<Json>(env.DB, 'SELECT d.lead_id,l.list_id,l.mode FROM drafts d JOIN leads l ON l.id=d.lead_id WHERE d.id=? AND l.removed=0', did);
  if (!r) throw missing();
  await ensureAi(env, r.mode);
  return createDraftOperation(env, r.list_id, r.mode, [r.lead_id], input.brief, `regenerate:${did}:${input.request_id}`, did);
}

export async function compose(env: Env, did: string) {
  const r = await first<Json>(env.DB, 'SELECT d.*,l.email FROM drafts d JOIN leads l ON l.id=d.lead_id WHERE d.id=? AND l.removed=0', did);
  if (!r) throw missing();
  return json(core.composeLinks(r.email, r.subject, r.body));
}

// ---------- export and cache ----------
const EXPORT_KEYS = ['name', 'title', 'company', 'website', 'email', 'reason', 'sources', 'verification', 'provider', 'mode', 'subject', 'body', 'qualification', 'enrichment_status', 'cache_reused', 'approved_context', 'ai_provider', 'ai_model'];
const csvField = (value: string) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

export async function exportList(env: Env, cid: string, url: URL) {
  if (!(await scalar(env.DB, 'SELECT COUNT(*) FROM lead_lists WHERE id=?', cid))) throw missing();
  const everything = url.searchParams.get('all') === 'true' ? 1 : 0;
  const rows = await all<Json>(env.DB, "SELECT l.*,COALESCE(d.subject,'') AS subject,COALESCE(d.body,'') AS body,COALESCE(d.ai_provider,'') AS ai_provider,COALESCE(d.ai_model,'') AS ai_model,CASE WHEN l.cache_hit=1 THEN 'true' ELSE 'false' END AS cache_reused,COALESCE((SELECT notes FROM research_context rc WHERE rc.lead_id=l.id AND rc.approved=1),'') AS approved_context FROM leads l LEFT JOIN drafts d ON d.lead_id=l.id WHERE l.list_id=? AND l.removed=0 AND (?=1 OR l.selected=1) ORDER BY l.id", cid, everything);
  const lines = [EXPORT_KEYS.join(','), ...rows.map(r => EXPORT_KEYS.map(k => csvField(core.formulaSafe(String(r[k] ?? '')))).join(','))];
  return new Response(lines.join('\n') + '\n', {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename=reachwork-leads-and-drafts.csv', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });
}

export async function cacheStats(env: Env) {
  const c = config(env);
  const r = await first<Json>(env.DB, 'SELECT COUNT(*) AS entries,COALESCE(SUM(has_email),0) AS with_email FROM lookup_cache WHERE expires_at>?', now());
  const hits = await scalar(env.DB, 'SELECT COUNT(*) FROM leads WHERE cache_hit=1 AND removed=0');
  return json({ entries: Number(r?.entries ?? 0), with_email: Number(r?.with_email ?? 0), cache_hits: hits, ttl_seconds: c.cacheTtlSeconds, miss_ttl_seconds: c.cacheMissTtlSeconds });
}

export async function clearCache(env: Env) {
  const n = await run(env.DB, 'DELETE FROM lookup_cache');
  return json({ cleared: n });
}
