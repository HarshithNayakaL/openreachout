// Email spam checker: Gemini reviews a pasted template and returns a risk report plus exact edits.
import { ApiError, json, readJson } from './http';
import { config, type Env } from './env';

const PRIMARY = 'gemini-3.8-flash';
const FALLBACK = 'gemini-3.5-flash-lite';
const MODEL_ID = /^[a-zA-Z0-9_.-]{1,200}$/;
const MAX_CHARS = 8000;

export const SPAM_SYSTEM_PROMPT = `You are an email deliverability and copy editor for B2B cold outreach.
Review the email the user pastes. Judge how likely it is to land in spam or be ignored, then improve it.

Check for:
- Spam trigger words and phrases (free, guarantee, act now, risk-free, 100%, $$$, "click here", urgency, "limited time").
- ALL CAPS words, repeated exclamation marks, excessive punctuation, emoji overload.
- Misleading or clickbait subject lines; "Re:" or "Fwd:" on a first email.
- Too many links, bare or shortened URLs, link-heavy or image-only content, attachments mentioned up front.
- Unverifiable claims, hype, superlatives, fake familiarity or flattery.
- Missing personalization or obvious mail-merge placeholders ({{first_name}}, [Company]).
- Length: long walls of text, more than one call to action, no clear ask.
- Missing sender identity or an easy way to opt out (mention it, do not invent legal text).
- Grammar, spelling and awkward phrasing.

Rules for edits:
- Each edit replaces one exact, contiguous span copied verbatim from the original ("find"), with improved text ("replace").
- Keep "find" short (a word, phrase or sentence). Never overlap edits. At most 8 edits, most important first.
- Keep the sender's meaning, facts, names and placeholders. Do not invent claims, numbers or links.
- category is one of: deliverability, tone, clarity.
Also return the fully improved email in "improved" with all edits applied plus any small fixes.`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    score: { type: 'INTEGER', description: 'Spam risk 0 (safe) to 100 (very likely spam).' },
    verdict: { type: 'STRING', description: 'One short sentence summary.' },
    issues: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
      category: { type: 'STRING', enum: ['deliverability', 'tone', 'clarity'] },
      severity: { type: 'STRING', enum: ['high', 'medium', 'low'] },
      message: { type: 'STRING' },
    }, required: ['category', 'severity', 'message'] } },
    edits: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
      find: { type: 'STRING' }, replace: { type: 'STRING' }, reason: { type: 'STRING' },
      category: { type: 'STRING', enum: ['deliverability', 'tone', 'clarity'] },
    }, required: ['find', 'replace', 'reason', 'category'] } },
    improved: { type: 'STRING' },
  },
  required: ['score', 'verdict', 'issues', 'edits', 'improved'],
};

class Unavailable extends Error { constructor(public status: number, msg: string) { super(msg); } }

async function callGemini(base: string, key: string, model: string, text: string) {
  const response = await fetch(`${base}/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SPAM_SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: 'Email to review:\n\n' + text }] }],
      generationConfig: { temperature: 0.3, responseMimeType: 'application/json', responseSchema: SCHEMA },
    }),
  });
  // Not found (model not offered to this key), rate or capacity limits: try the fallback model.
  if ([404, 429, 503].includes(response.status)) throw new Unavailable(response.status, model + ' is not available right now.');
  if (!response.ok) throw new ApiError(502, 'Gemini could not review this email. Try again in a moment.');
  const data: any = await response.json();
  const raw = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('') ?? '';
  try { return JSON.parse(raw); } catch { throw new ApiError(502, 'Gemini returned an unreadable review. Try again.'); }
}

const clean = (v: unknown, max = 600) => String(v ?? '').slice(0, max);

export function sanitizeReport(report: any, text: string) {
  const used: [number, number][] = [];
  const edits = (Array.isArray(report?.edits) ? report.edits : []).flatMap((e: any) => {
    const find = clean(e?.find, 400);
    if (!find) return [];
    const at = text.indexOf(find);
    if (at < 0 || used.some(([a, b]) => at < b && at + find.length > a)) return [];
    used.push([at, at + find.length]);
    const category = ['deliverability', 'tone', 'clarity'].includes(e?.category) ? e.category : 'clarity';
    return [{ find, replace: clean(e?.replace, 600), reason: clean(e?.reason, 240), category, at }];
  }).slice(0, 8);
  const issues = (Array.isArray(report?.issues) ? report.issues : []).slice(0, 12).map((i: any) => ({
    category: ['deliverability', 'tone', 'clarity'].includes(i?.category) ? i.category : 'clarity',
    severity: ['high', 'medium', 'low'].includes(i?.severity) ? i.severity : 'low',
    message: clean(i?.message, 300),
  }));
  const score = Math.max(0, Math.min(100, Math.round(Number(report?.score) || 0)));
  return { score, verdict: clean(report?.verdict, 240), issues, edits, improved: clean(report?.improved, MAX_CHARS * 2) };
}

export async function spamCheck(request: Request, env: Env) {
  const body = await readJson<{ text?: string }>(request, 64 * 1024);
  const text = String(body?.text ?? '').replace(/\r\n/g, '\n').trim();
  if (text.length < 20) throw new ApiError(400, 'Paste an email of at least 20 characters.');
  if (text.length > MAX_CHARS) throw new ApiError(400, `Keep the email under ${MAX_CHARS.toLocaleString()} characters.`);
  const c = config(env);
  if (!c.geminiKey) throw new ApiError(503, 'Add GEMINI_API_KEY in Cloudflare to use the spam checker.');
  const pick = (v: string | undefined, d: string) => (v && MODEL_ID.test(v.trim()) ? v.trim() : d);
  const models = [...new Set([pick(env.SPAM_CHECK_MODEL, PRIMARY), pick(env.SPAM_CHECK_FALLBACK_MODEL, FALLBACK)])];
  for (let i = 0; i < models.length; i++) {
    try {
      const report = await callGemini(c.geminiBase, c.geminiKey, models[i], text);
      return json({ ...sanitizeReport(report, text), model: models[i], fallback: i > 0 });
    } catch (error) {
      if (!(error instanceof Unavailable) || i === models.length - 1) {
        if (error instanceof Unavailable) throw new ApiError(503, 'Gemini is busy right now. Try again in a minute.');
        throw error;
      }
    }
  }
  throw new ApiError(503, 'No Gemini model is available.');
}
