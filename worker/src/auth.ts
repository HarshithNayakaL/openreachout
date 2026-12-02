// Owner-password access. Mirrors src/access.rs, with sessions in D1 instead of memory.
// The password is a Worker secret, so a slow hash adds nothing against offline attack; we compare
// SHA-256 digests in constant time, which stays well inside the free plan's CPU limit.
import { ApiError, json } from './http';
import { now, run, first } from './db';
import { config, type Env } from './env';

export const SESSION_SECONDS = 8 * 60 * 60;
const COOKIE = 'reachwork_session';
const PUBLIC_PATHS = new Set(['/api/health', '/api/access/status', '/api/access/login', '/api/access/logout', '/api/requirements/preview']);

const encoder = new TextEncoder();
async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
}
function hex(bytes: Uint8Array) {
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
}
function equal(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
function cookieToken(request: Request): string | null {
  const header = request.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === COOKIE) return rest.join('=') || null;
  }
  return null;
}
function setCookie(env: Env, token: string, maxAge: number) {
  const secure = config(env).secureCookie ? '; Secure' : '';
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export async function authenticated(request: Request, env: Env): Promise<boolean> {
  const token = cookieToken(request);
  if (!token) return false;
  const hash = hex(await sha256(token));
  const row = await first<{ created_at: number; expires_at: number }>(env.DB, 'SELECT created_at,expires_at FROM sessions WHERE token_hash=?', hash);
  const stamp = now();
  if (!row) return false;
  if (row.created_at > stamp || row.expires_at <= stamp) {
    await run(env.DB, 'DELETE FROM sessions WHERE token_hash=?', hash);
    return false;
  }
  return true;
}

export async function status(request: Request, env: Env) {
  const c = config(env);
  return json({
    configured: c.passwordConfigured,
    local_preview: c.localPreview,
    authenticated: c.localPreview || (await authenticated(request, env)),
    preview: {
      preview: true, mode: 'live', treg_configured: !!c.tregKey, qualification_policy: {},
      budget_micro: c.defaultBudgetMicro, spent_micro: 0, reserved_micro: 0, saved_lists: 0, saved_drafts: 0,
    },
  });
}

/** One shared ten-attempt window per minute, like the local server. */
async function allowAttempt(env: Env): Promise<boolean> {
  const stamp = now();
  await run(env.DB, "INSERT INTO login_window(id,window_start,attempts) VALUES('global',?,0) ON CONFLICT(id) DO UPDATE SET window_start=CASE WHEN window_start<=?-60 THEN ? ELSE window_start END,attempts=CASE WHEN window_start<=?-60 THEN 0 ELSE attempts END", stamp, stamp, stamp, stamp);
  const changed = await run(env.DB, "UPDATE login_window SET attempts=attempts+1 WHERE id='global' AND attempts<10");
  return changed === 1;
}

export async function login(request: Request, env: Env) {
  const c = config(env);
  if (!c.passwordConfigured) throw new ApiError(503, 'Set ACCESS_PASSWORD on the server to unlock this workspace.');
  if (!(await allowAttempt(env))) throw new ApiError(429, 'Too many unlock attempts. Wait one minute and try again.', { 'retry-after': '60' });
  const text = await request.text();
  if (text.length > 2048) throw new ApiError(413, 'The request is too large.');
  let password = '';
  try {
    password = String(JSON.parse(text).password ?? '');
  } catch {
    throw new ApiError(400, 'The request body is not valid JSON.');
  }
  const bytes = encoder.encode(password).length;
  if (bytes < 12 || bytes > 128 || !equal(await sha256(password), await sha256(c.password))) {
    throw new ApiError(401, 'Incorrect workspace password.');
  }
  const old = cookieToken(request);
  if (old) await run(env.DB, 'DELETE FROM sessions WHERE token_hash=?', hex(await sha256(old)));
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const stamp = now();
  await run(env.DB, 'DELETE FROM sessions WHERE expires_at<=?', stamp);
  await run(env.DB, 'INSERT INTO sessions(token_hash,created_at,expires_at) VALUES(?,?,?)', hex(await sha256(token)), stamp, stamp + SESSION_SECONDS);
  return json({ authenticated: true }, 200, { 'set-cookie': setCookie(env, token, SESSION_SECONDS) });
}

export async function logout(request: Request, env: Env) {
  const token = cookieToken(request);
  if (token) await run(env.DB, 'DELETE FROM sessions WHERE token_hash=?', hex(await sha256(token)));
  return json({ authenticated: false }, 200, { 'set-cookie': setCookie(env, '', 0) });
}

/** Throws unless the request may reach a protected API route. */
export async function requireAccess(request: Request, env: Env, path: string) {
  const c = config(env);
  if (!path.startsWith('/api/') || PUBLIC_PATHS.has(path) || c.localPreview) return;
  if (await authenticated(request, env)) return;
  if (c.passwordConfigured) throw new ApiError(401, 'Unlock the workspace to continue.');
  throw new ApiError(503, 'Set ACCESS_PASSWORD on the server to unlock this workspace.');
}

/** Host and origin checks from the local server's security middleware. */
export function checkRequest(request: Request, env: Env, url: URL) {
  const origin = new URL(config(env).origin);
  if (url.host !== origin.host) throw new ApiError(403, 'Unexpected host.');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && url.pathname.startsWith('/api/')) {
    const sent = request.headers.get('origin');
    if (request.headers.get('x-reachwork-request') !== '1' || (sent !== null && sent !== config(env).origin)) {
      throw new ApiError(403, 'Request origin could not be verified.');
    }
  }
}
