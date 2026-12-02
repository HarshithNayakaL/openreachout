// Paid operations: research, enrichment, company context and drafts.
// Mirrors src/api.rs run_operation, src/workflows.rs, src/providers.rs, src/ai.rs, src/decisions.rs,
// src/agent.rs and src/lookup_cache.rs. A single Durable Object instance replaces the local server's
// operation lock, so paid work runs one operation at a time and budget reservations stay consistent.
import { DurableObject } from 'cloudflare:workers';
import core from './core';
import { withModelFallback, restoreDraftReceipt, ModelUnavailable, isAvailabilityRejection, type DraftResult } from './model-fallback';
import { all, first, id, lead as leadJson, now, run, scalar } from './db';
import { choice, config, configured, providerBase, providerHeaders, type AiChoice, type Config, type Env } from './env';

type Json = Record<string, any>;
interface Receipt { value: Json; cost: number; known: boolean }
interface Ctx { env: Env; c: Config; db: D1Database; op: string; progress: number }

const LIMIT = 2 * 1024 * 1024;

/** Thrown to end the current alarm slice early; the operation continues in the next alarm.
 * Workers Free allows 50 subrequests (fetch and D1 calls) per invocation, so each slice is bounded. */
class Yield extends Error {}
const SLICE = { drafts: 5, enrich: 3, contextLeads: 1, agentPolls: 12 };
async function boundedJson(response: Response): Promise<Json> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('The provider returned an unreadable response. No results were invented.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    let next;
    try {
      next = await reader.read();
    } catch {
      throw new Error('The provider response was interrupted. Review the operation before resuming.');
    }
    if (next.done) break;
    size += next.value.length;
    if (size > LIMIT) throw new Error('The provider response exceeded the 2 MB limit.');
    chunks.push(next.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error('The provider returned an unreadable response. No results were invented.');
  }
}
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

// ---------- Treg ----------
async function treg(x: Ctx, step: string, endpoint: string, body: Json, cap: number): Promise<Receipt> {
  const key = `rw-${x.op}-${step}`;
  const saved = await first<Json>(x.db, "SELECT response,cost_micro,cost_known FROM provider_calls WHERE request_key=? AND state='completed'", key);
  if (saved) return { value: JSON.parse(saved.response), cost: Number(saved.cost_micro), known: Number(saved.cost_known) === 1 };
  if (!x.c.tregKey) throw new Error('Treg is not configured. Add TREG_TOKEN to the server environment, or explicitly switch to Demo in Settings.');
  if (cap <= 0) throw new Error('The research spending limit has been reached. No additional lookup was made.');
  await run(x.db, "INSERT INTO provider_calls(id,operation_id,step,request_key,provider,state,created_at) VALUES(?,?,?,?,'treg','running',?) ON CONFLICT(request_key) DO NOTHING", id(), x.op, step, key, now());
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'X-Treg-Token': x.c.tregKey,
    'X-Treg-Meta': 'customer=local,feature=lead-research',
    'X-Treg-Route-Max-Cost': (cap / 1e6).toFixed(6),
    'X-Treg-Route-Strict-Filters': '1',
    'Idempotency-Key': key,
  };
  if (x.c.tregOrg) headers['X-Treg-Org'] = x.c.tregOrg;
  let response: Response;
  try {
    response = await fetch(`${x.c.tregBase}/call/${endpoint}`, { method: 'POST', headers, body: JSON.stringify(body) });
  } catch {
    throw new Error('Treg did not return a confirmed outcome. The spending reservation is held. Resume uses the same request key; it does not start a fresh lookup.');
  }
  const callId = response.headers.get('X-Treg-Call-Id') ?? '';
  const charge = Number.parseInt(response.headers.get('X-Treg-Cost-Micro') ?? '', 10);
  const original = Number.parseInt(response.headers.get('X-Treg-Original-Cost-Micro') ?? '', 10);
  let cost = Math.max(0, Number.isFinite(original) ? original : Number.isFinite(charge) ? charge : 0);
  if (response.status === 202) throw new Error('Treg reports that the lookup is still pending. The reservation is held; do not submit a new search. Resume the existing operation later.');
  if (!response.ok) {
    await run(x.db, "UPDATE provider_calls SET state='failed',call_id=? WHERE request_key=?", callId, key);
    throw new Error(core.tregError(response.status));
  }
  const value = await boundedJson(response);
  if (cost === 0) cost = Math.max(0, Number(value?._treg?.charged_micro ?? 0) || 0);
  await run(x.db, "UPDATE provider_calls SET state='completed',response=?,call_id=?,cost_micro=?,cost_known=1 WHERE request_key=?", JSON.stringify(value), callId, cost, key);
  return { value, cost, known: true };
}

// ---------- Lookup cache ----------
async function cachedEmailFind(x: Ctx, step: string, lead: Json, domain: string, cap: number) {
  const cacheKey = core.lookupCacheKey(lead, domain);
  const stamp = now();
  await run(x.db, 'DELETE FROM lookup_cache WHERE expires_at<=?', stamp);
  if (x.c.cacheTtlSeconds > 0) {
    const r = await first<Json>(x.db, 'SELECT * FROM lookup_cache WHERE cache_key=? AND expires_at>?', cacheKey, stamp);
    if (r) {
      const same = r.source_operation === x.op;
      return { receipt: { value: JSON.parse(r.response), cost: same ? Number(r.original_cost_micro) : 0, known: true }, cacheHit: !same };
    }
  }
  const receipt = await treg(x, step, 'treg.people.email.find', core.emailFindBody(lead.name, domain), cap);
  const hasEmail = !!receipt.value?.output?.email;
  const ttl = hasEmail ? x.c.cacheTtlSeconds : Math.min(x.c.cacheMissTtlSeconds, x.c.cacheTtlSeconds);
  if (ttl > 0 && receipt.value?._treg?.incomplete !== true) {
    await run(x.db, "INSERT INTO lookup_cache(cache_key,endpoint,response,observed_at,expires_at,source_operation,original_cost_micro,has_email) VALUES(?,'treg.people.email.find',?,?,?,?,?,?) ON CONFLICT(cache_key) DO UPDATE SET response=excluded.response,observed_at=excluded.observed_at,expires_at=excluded.expires_at,source_operation=excluded.source_operation,original_cost_micro=excluded.original_cost_micro,has_email=excluded.has_email", cacheKey, JSON.stringify(receipt.value), stamp, stamp + ttl, x.op, receipt.cost, hasEmail ? 1 : 0);
  }
  return { receipt, cacheHit: false };
}

// ---------- AI drafting ----------
async function aiDraft(x: Ctx, lead: Json, brief: Json, step: string, ai: AiChoice): Promise<DraftResult> {
  return withModelFallback(ai, async (model, index) => {
    const attemptStep = index === 0 ? step : step + '-fallback-' + index;
    const key = 'rw-' + x.op + '-' + attemptStep;
    const saved = await first<{ state: string; response: string; provider: string }>(x.db, 'SELECT state,response,provider FROM provider_calls WHERE request_key=?', key);
    if (saved) return restoreDraftReceipt(saved, ai.provider, model, core.parseDraft);
    if (await isCanceled(x)) throw new Error('Drafting was canceled before starting this model request.');
    if (!configured(x.c, ai.provider)) throw new Error(core.aiLabel(ai.provider) + ' is not configured. Set AI_PROVIDER, AI_MODEL and secret AI_API_KEY in Cloudflare.');
    const { path, body } = core.draftRequest(ai.provider, model, lead, brief);
    await run(x.db, "INSERT INTO provider_calls(id,operation_id,step,request_key,provider,state,created_at) VALUES(?,?,?,?,?,'running',?)", id(), x.op, attemptStep, key, ai.provider, now());
    let response: Response;
    try {
      response = await fetch(providerBase(x.c, ai.provider) + path, {
        method: 'POST', headers: { 'content-type': 'application/json', ...providerHeaders(x.c, ai.provider) },
        body: JSON.stringify(body), signal: AbortSignal.timeout(120000),
      });
    } catch {
      throw new Error(core.aiLabel(ai.provider) + ' did not return a confirmed outcome. This request will not be retried or switched to a fallback automatically.');
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      await run(x.db, "UPDATE provider_calls SET state='failed',response=? WHERE request_key=?", JSON.stringify({ _reachwork_model: model, _reachwork_http_status: response.status }), key);
      const explanation = model + ': ' + core.aiError(ai.provider, response.status);
      if (isAvailabilityRejection(ai.provider, response.status)) throw new ModelUnavailable(response.status, explanation);
      throw new Error(explanation);
    }
    const value = await boundedJson(response);
    const draft = core.parseDraft(ai.provider, value);
    const [input, output] = core.aiUsage(ai.provider, value);
    await run(x.db, "UPDATE provider_calls SET state='completed',response=?,input_tokens=?,output_tokens=? WHERE request_key=?", JSON.stringify({ ...value, _reachwork_model: model }), input, output, key);
    return { ...draft, model };
  });
}

// ---------- Gemini Decision 1 ----------
async function qualify(x: Ctx, criteria: Json, leads: Json[], policy: Json): Promise<Json[]> {
  if (!leads.length) return [];
  const invalid = core.validatePolicy(policy);
  if (invalid) throw new Error(invalid);
  if (!x.c.geminiKey) throw new Error('Configure the Gemini API key to use Decision 1. No scoring or paid email enrichment was performed.');
  const key = `rw-${x.op}-qualification`;
  const saved = await first<Json>(x.db, 'SELECT state,response FROM provider_calls WHERE request_key=?', key);
  if (saved) {
    if (saved.state === 'completed') return core.decisionsParse(JSON.parse(saved.response), leads.length, policy, now());
    if (saved.state !== 'failed') throw new Error('An earlier Decisions request has an uncertain outcome. It will not be automatically billed again. Review your Google usage before starting fresh research.');
  }
  await run(x.db, "INSERT INTO provider_calls(id,operation_id,step,request_key,provider,state,created_at) VALUES(?,?,'qualification',?,'gemini_decisions','running',?) ON CONFLICT(request_key) DO UPDATE SET state='running'", id(), x.op, key, now());
  let response: Response;
  try {
    response = await fetch(`${x.c.geminiBase}/decisions`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': x.c.geminiKey }, body: JSON.stringify(core.decisionsRequest(criteria, leads)) });
  } catch {
    throw new Error('Gemini Decision 1 did not return a confirmed result. No paid email enrichment was approved.');
  }
  if (!response.ok) {
    await run(x.db, "UPDATE provider_calls SET state='failed' WHERE request_key=?", key);
    throw new Error(response.status === 401 || response.status === 403 ? 'Gemini Decisions rejected access. Check model availability and your server API key.' : response.status === 429 ? 'Gemini Decisions quota or rate limit was reached. No other model or paid email lookup was substituted.' : 'Gemini Decisions failed. No lead was automatically approved for paid enrichment.');
  }
  const value = await boundedJson(response);
  const reports = core.decisionsParse(value, leads.length, policy, now());
  await run(x.db, "UPDATE provider_calls SET state='completed',response=?,input_tokens=?,output_tokens=0,cost_known=0 WHERE request_key=?", JSON.stringify(value), Math.max(0, Number(value?.usage?.total_input_tokens ?? 0) || 0), key);
  return reports;
}

// ---------- Company research agent ----------
const AGENT_HEADERS = (c: Config) => ({ 'content-type': 'application/json', 'x-goog-api-key': c.geminiKey, 'Api-Revision': '2026-05-20' });
async function cancelRemote(c: Config, interaction: string) {
  if (!core.validInteractionId(interaction)) throw new Error('Invalid agent interaction ID');
  let response: Response;
  try {
    response = await fetch(`${c.geminiBase}/interactions/${interaction}/cancel`, { method: 'POST', headers: AGENT_HEADERS(c) });
  } catch {
    throw new Error('Could not confirm agent cancellation. The original task may still be running.');
  }
  if (!response.ok) throw new Error('Google did not confirm cancellation. Check the original task before starting another.');
}
async function agentResearch(x: Ctx, step: string, lead: Json, maxTokens: number) {
  if (!x.c.geminiKey) throw new Error('Configure the Gemini API key to start company research.');
  if (lead.website && !core.publicWebsite(lead.website)) throw new Error('Agent research accepts public company websites only; local, private, metadata, and reserved targets are rejected.');
  const key = `rw-${x.op}-${step}`;
  let interaction: string;
  let value: Json | null = null;
  const saved = await first<Json>(x.db, 'SELECT state,response,call_id FROM provider_calls WHERE request_key=?', key);
  if (saved) {
    interaction = saved.call_id;
    if (saved.state === 'completed') {
      const { notes, sources } = core.extractNotes(JSON.parse(saved.response));
      return { notes, sources, interaction };
    }
    if (!core.validInteractionId(interaction)) throw new Error('A previous agent submission has an uncertain outcome and no recoverable interaction ID. It will not be submitted again automatically.');
  } else {
    await run(x.db, "INSERT INTO provider_calls(id,operation_id,step,request_key,provider,state,created_at) VALUES(?,?,?,?,'antigravity','running',?)", id(), x.op, step, key, now());
    let response: Response;
    try {
      response = await fetch(`${x.c.geminiBase}/interactions`, { method: 'POST', headers: AGENT_HEADERS(x.c), body: JSON.stringify(core.agentRequest(lead, maxTokens)) });
    } catch {
      throw new Error('The agent submission outcome is uncertain. No duplicate task will be created automatically.');
    }
    if (!response.ok) throw new Error('Antigravity Agent rejected the request. Check your Google API access, quota, and preview availability.');
    const v = await boundedJson(response);
    if (typeof v.id !== 'string' || !core.validInteractionId(v.id)) throw new Error('The agent did not return a valid interaction ID');
    interaction = v.id;
    await run(x.db, 'UPDATE provider_calls SET call_id=?,response=? WHERE request_key=?', interaction, JSON.stringify(v), key);
    value = v;
  }
  for (let attempt = 0; attempt < SLICE.agentPolls; attempt++) {
    if (await isCanceled(x)) {
      await cancelRemote(x.c, interaction);
      throw new Error('Agent research canceled. Partial notes were not approved.');
    }
    let v = value;
    value = null;
    if (!v) {
      let response: Response;
      try {
        response = await fetch(`${x.c.geminiBase}/interactions/${interaction}`, { headers: AGENT_HEADERS(x.c) });
      } catch {
        throw new Error('Agent polling failed; resume will poll the saved interaction ID without starting a new task.');
      }
      if (!response.ok) throw new Error('Could not poll the saved Antigravity interaction. Resume polls the same task.');
      v = await boundedJson(response);
    }
    if (v.status === 'completed') {
      const { notes, sources } = core.extractNotes(v);
      await run(x.db, "UPDATE provider_calls SET state='completed',response=?,input_tokens=?,output_tokens=?,cost_known=0 WHERE request_key=?", JSON.stringify(v), Math.max(0, Number(v?.usage?.total_input_tokens ?? 0) || 0), Math.max(0, Number(v?.usage?.total_output_tokens ?? 0) || 0), key);
      return { notes, sources, interaction };
    }
    if (v.status !== 'in_progress') {
      await run(x.db, "UPDATE provider_calls SET state='failed',response=? WHERE request_key=?", JSON.stringify(v), key);
      throw new Error('The agent stopped without a completed result, possibly due to its token budget. No context was approved or used for drafts.');
    }
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  // Still running: continue polling the saved interaction in the next slice without resubmitting.
  throw new Yield();
}

// ---------- Operation lifecycle ----------
async function isCanceled(x: Ctx) {
  const state = (await first<Json>(x.db, 'SELECT state FROM operations WHERE id=?', x.op))?.state;
  return state === 'cancel_requested' || state === 'canceled';
}
export async function finishCancellation(db: D1Database, op: string) {
  const unresolved = await scalar(db, "SELECT COUNT(*) FROM provider_calls WHERE operation_id=? AND state='running'", op);
  await run(db, "UPDATE operations SET state='canceled',reserved_micro=CASE WHEN ?=0 THEN 0 ELSE reserved_micro END,error='Canceled. Confirmed results remain saved; any uncertain paid outcome keeps its reservation.' WHERE id=? AND state='cancel_requested'", unresolved, op);
}
export { cancelRemote };

async function saveResearched(x: Ctx, list: string, leads: Json[], mode: string, warning: string) {
  const statements: D1PreparedStatement[] = [];
  leads.forEach((l, index) => {
    const lid = `${list}-${index}`;
    statements.push(x.db.prepare("INSERT INTO leads(id,list_id,name,title,company,website,email,reason,sources,verification,provider,mode,provider_verification,provider_email,created_at) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?10,?7,?13) ON CONFLICT(id) DO UPDATE SET email=CASE WHEN leads.email=leads.provider_email THEN excluded.email ELSE leads.email END,verification=CASE WHEN leads.email=leads.provider_email THEN excluded.verification ELSE leads.verification END,provider_email=excluded.provider_email,provider_verification=excluded.provider_verification").bind(lid, list, l.name, l.title, l.company, l.website, l.email, l.reason, JSON.stringify(l.sources ?? []), l.verification, l.provider, mode, now()));
    statements.push(x.db.prepare('UPDATE leads SET qualification=?,enrichment_status=?,cache_hit=? WHERE id=? AND name=? AND title=? AND company=? AND website=? AND reason=?').bind(JSON.stringify(l.qualification ?? {}), l.enrichment_status, l.cache_hit ? 1 : 0, lid, l.name, l.title, l.company, l.website, l.reason));
  });
  statements.push(x.db.prepare("UPDATE lead_lists SET state='ready',warning=? WHERE id=?").bind(warning, list));
  await x.db.batch(statements);
}

async function runResearch(x: Ctx, list: string, mode: string, payload: Json) {
  const count = Number(payload.desired_count ?? 10);
  const cap = Number(payload.max_cost_micro ?? 0);
  let cost = 0;
  const warnings: string[] = [];
  let leads: Json[];
  if (mode === 'demo') {
    warnings.push('Demo fixtures are fictional and are not matches researched for your requirements. No provider was called.');
    leads = core.demoLeads(count);
  } else {
    const receipt = await treg(x, 'people', 'treg.people.search', core.peopleSearchBody(payload.criteria, count), cap);
    cost += receipt.cost;
    if (receipt.value?._treg?.incomplete === true) warnings.push('Treg returned incomplete research. Review the available results; no extra lookup was started.');
    const ignored = receipt.value?._treg?.ignored_filters;
    if (Array.isArray(ignored) && ignored.length) warnings.push(`The provider reported unsupported filters: ${JSON.stringify(ignored)}. Check every match.`);
    leads = core.normalizePeople(receipt.value, count);
  }
  for (const l of leads) l.enrichment_status = l.email ? 'provider_supplied' : 'awaiting_approval';
  if (await isCanceled(x)) {
    await saveResearched(x, list, leads, mode, 'Research canceled; confirmed discovery records remain available.');
    return;
  }
  const policy = payload.qualification ?? core.defaultPolicy();
  if (policy.enabled && mode === 'live') {
    try {
      const reports = await qualify(x, payload.criteria, leads, policy);
      leads.forEach((l, i) => {
        if (reports[i]?.approved !== true && !l.email) l.enrichment_status = 'blocked_qualification';
        l.qualification = reports[i];
      });
    } catch (error) {
      for (const l of leads) {
        l.qualification = { state: 'unknown', required: true, approved: false, reason: message(error) };
        if (!l.email) l.enrichment_status = 'blocked_qualification';
      }
      await saveResearched(x, list, leads, mode, message(error));
      throw error;
    }
  } else if (policy.enabled) {
    for (const l of leads) l.qualification = { state: 'not_evaluated', required: true, approved: false, reason: 'Demo mode does not call or simulate Gemini Decision 1.' };
  }
  if (leads.length < count) warnings.push(`Returned ${leads.length} of ${count} requested leads. No additional contacts were invented.`);
  await saveResearched(x, list, leads, mode, warnings.join(' '));
  await run(x.db, 'UPDATE operations SET cost_micro=? WHERE id=?', cost, x.op);
}

async function runEnrich(x: Ctx, payload: Json) {
  const policy = payload.qualification ?? {};
  const cap = Number(payload.max_cost_micro ?? 0);
  let cost = 0;
  const snapshots: Json[] = payload.leads ?? [];
  const start = x.progress, end = Math.min(snapshots.length, start + SLICE.enrich);
  cost = await scalar(x.db, "SELECT COALESCE(SUM(cost_micro),0) FROM provider_calls WHERE operation_id=? AND provider='treg' AND state='completed'", x.op);
  for (let index = start; index < end; index++) {
    if (await isCanceled(x)) return;
    const lid = snapshots[index].id;
    const skip = () => run(x.db, 'UPDATE operations SET progress=? WHERE id=?', index + 1, x.op);
    const row = await first<Json>(x.db, 'SELECT * FROM leads WHERE id=? AND selected=1 AND removed=0', lid);
    if (!row) { await skip(); continue; }
    const current = leadJson(row);
    if (current.email) { await skip(); continue; }
    const setOutcome = (status: string) => run(x.db, 'UPDATE leads SET enrichment_status=? WHERE id=?', status, lid);
    if (policy.enabled && current.qualification?.approved !== true) { await setOutcome('blocked_qualification'); await skip(); continue; }
    const lead = core.leadFromJson(current);
    const domain = core.websiteDomain(lead.website);
    if (!domain) { await setOutcome('missing_company_domain'); await skip(); continue; }
    try {
      const hit = await cachedEmailFind(x, `email-${index}`, lead, domain, Math.max(0, cap - cost));
      cost += hit.receipt.cost;
      const output = hit.receipt.value?.output ?? {};
      let email = typeof output.email === 'string' ? output.email.trim() : '';
      if (!core.validEmail(email)) email = '';
      const verifier = hit.receipt.value?._treg?.verification ?? {};
      const verification = !email ? 'unknown' : verifier.checked === true ? core.verification(verifier.verdict ?? 'unknown', false) : core.verification(String(output.email_status ?? output.status ?? ''), output.verified === true);
      const status = !email ? (hit.cacheHit ? 'not_found_cached' : 'not_found') : hit.cacheHit ? 'cache_hit' : 'provider_returned';
      await run(x.db, "UPDATE leads SET email=?1,provider_email=?1,verification=?2,provider_verification=?2,enrichment_status=?3,cache_hit=?4 WHERE id=?5 AND email='' AND removed=0", email, verification, status, hit.cacheHit ? 1 : 0, lid);
    } catch (error) {
      await setOutcome('lookup_needs_review');
      throw error;
    }
    await run(x.db, "UPDATE operations SET progress=?1,cost_micro=(SELECT COALESCE(SUM(cost_micro),0) FROM provider_calls WHERE operation_id=?2 AND provider='treg' AND state='completed') WHERE id=?2", index + 1, x.op);
  }
  if (end < snapshots.length) throw new Yield();
}

async function runContext(x: Ctx, payload: Json) {
  const targets: Json[] = payload.leads ?? [];
  const start = x.progress, end = Math.min(targets.length, start + SLICE.contextLeads);
  for (let index = start; index < end; index++) {
    if (await isCanceled(x)) return;
    const v = targets[index];
    const lead = core.leadFromJson(v);
    const { notes, sources, interaction } = await agentResearch(x, `context-${index}`, lead, Number(payload.max_agent_tokens ?? 20000));
    await run(x.db, 'INSERT INTO research_context(lead_id,operation_id,interaction_id,notes,sources,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(lead_id) DO UPDATE SET operation_id=excluded.operation_id,interaction_id=excluded.interaction_id,notes=excluded.notes,sources=excluded.sources,approved=0,created_at=excluded.created_at WHERE research_context.operation_id<>excluded.operation_id', v.id, x.op, interaction, notes, JSON.stringify(sources), now());
    await run(x.db, 'UPDATE operations SET progress=? WHERE id=?', index + 1, x.op);
  }
  if (end < targets.length) throw new Yield();
}

async function runDrafts(x: Ctx, mode: string, payload: Json) {
  const brief = payload.brief;
  const ai: AiChoice = payload.ai ?? { provider: 'openai', model: x.c.openaiModel };
  const provider = mode === 'demo' ? 'demo' : ai.provider;
  const leads: Json[] = payload.leads ?? [];
  if (!leads.length) throw new Error('No saved leads for drafting');
  // A fallback can double provider I/O; keep each alarm below the Free plan subrequest limit.
  const sliceSize = ai.fallbackModels?.length ? 3 : SLICE.drafts;
  const start = x.progress, end = Math.min(leads.length, start + sliceSize);
  for (let index = start; index < end; index++) {
    if (await isCanceled(x)) return;
    const value = leads[index];
    const lead = core.leadFromJson(value);
    const draft = mode === 'demo' ? { ...core.demoDraft(lead, brief), model: 'template' } : await aiDraft(x, lead, brief, `draft-${index}`, ai);
    if (payload.target) {
      await run(x.db, 'UPDATE drafts SET subject=?2,body=?3,brief=?4,version=version+1,updated_at=?5,last_operation=?6,ai_provider=?7,ai_model=?8 WHERE id=?1 AND last_operation<>?6', payload.target, draft.subject, draft.body, JSON.stringify(brief), now(), x.op, provider, draft.model);
    } else {
      await run(x.db, 'INSERT INTO drafts(id,lead_id,subject,body,brief,mode,created_at,updated_at,ai_provider,ai_model) VALUES(?1,?2,?3,?4,?5,?6,?7,?7,?8,?9) ON CONFLICT(lead_id) DO NOTHING', id(), value.id, draft.subject, draft.body, JSON.stringify(brief), mode, now(), provider, draft.model);
    }
    await run(x.db, 'UPDATE operations SET progress=? WHERE id=?', index + 1, x.op);
  }
  if (end < leads.length) throw new Yield();
}

async function runOperation(x: Ctx) {
  const r = await first<Json>(x.db, 'SELECT * FROM operations WHERE id=?', x.op);
  if (!r) throw new Error('Could not load the operation');
  x.progress = Number(r.progress ?? 0);
  const payload = JSON.parse(r.payload);
  switch (r.kind) {
    case 'research': await runResearch(x, r.list_id, r.mode, payload); break;
    case 'enrich': await runEnrich(x, payload); break;
    case 'context': await runContext(x, payload); break;
    case 'drafts': await runDrafts(x, r.mode, payload); break;
    default: throw new Error('Unknown operation kind');
  }
  if (await isCanceled(x)) { await finishCancellation(x.db, x.op); return; }
  await run(x.db, "UPDATE operations SET state='completed',progress=total,reserved_micro=0,updated_at=? WHERE id=? AND state<>'canceled'", now(), x.op);
}

/** Runs one bounded slice. Returns true when the operation needs another slice. */
async function executeSlice(env: Env, op: string, resuming: boolean): Promise<boolean> {
  const x: Ctx = { env, c: config(env), db: env.DB, op, progress: 0 };
  if (resuming) {
    const alive = await run(env.DB, "UPDATE operations SET updated_at=? WHERE id=? AND state IN('running','cancel_requested')", now(), op);
    if (alive !== 1) return false;
  } else {
    const claimed = await run(env.DB, "UPDATE operations SET state='running',updated_at=? WHERE id=? AND state='queued'", now(), op);
    if (claimed !== 1) return false;
  }
  try {
    await runOperation(x);
    return false;
  } catch (error) {
    if (error instanceof Yield) return true;
    if (await isCanceled(x)) { await finishCancellation(env.DB, op); return false; }
    await run(env.DB, "UPDATE operations SET state='attention',error=?,updated_at=? WHERE id=?", message(error), now(), op);
    return false;
  }
}

/** Single instance. Each alarm runs one bounded slice of one operation, then schedules the next,
 * so every invocation stays inside the Free plan's per-invocation subrequest and query limits. */
export class JobRunner extends DurableObject<Env> {
  async enqueue(op: string) {
    const queue = ((await this.ctx.storage.get<string[]>('queue')) ?? []).filter(item => item !== op);
    queue.push(op);
    await this.ctx.storage.put('queue', queue);
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now());
  }
  async alarm() {
    let current = await this.ctx.storage.get<string>('current');
    const resuming = !!current;
    if (!current) {
      const queue = (await this.ctx.storage.get<string[]>('queue')) ?? [];
      current = queue.shift();
      await this.ctx.storage.put('queue', queue);
      if (!current) return;
      await this.ctx.storage.put('current', current);
    }
    let more = false;
    try {
      more = await executeSlice(this.env, current, resuming);
    } catch (error) {
      // Never let the alarm throw (it would be retried); the operation stays visible for review.
      console.error('Job slice failed', error);
    }
    if (!more) await this.ctx.storage.delete('current');
    const queued = ((await this.ctx.storage.get<string[]>('queue')) ?? []).length;
    if (more || queued) await this.ctx.storage.setAlarm(Date.now() + (more ? 250 : 0));
  }
}

export async function spawn(env: Env, op: string) {
  const stub = env.JOBS.get(env.JOBS.idFromName('global')) as DurableObjectStub<JobRunner>;
  await stub.enqueue(op);
}

/** Operations left running when a previous runner stopped are marked for review, like a server restart. */
export async function markInterrupted(db: D1Database) {
  await run(db, "UPDATE operations SET state='interrupted',error='The worker stopped. Review and resume this operation; it keeps the original idempotency key.' WHERE state='running' AND updated_at<?", now() - 15 * 60);
}

export { choice };
