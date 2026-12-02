// OpenReachOut Worker entry: security checks, access control, API routing and static assets.
import { checkRequest, login, logout, requireAccess, status } from './auth';
import { ApiError, errorResponse, json, withSecurityHeaders } from './http';
import { type Env } from './env';
import * as r from './routes';
import { spamCheck } from './spam-check';

export { JobRunner } from './jobs';

type Handler = (request: Request, env: Env, params: string[], url: URL) => Promise<Response>;
const routes: [string, RegExp, Handler][] = [
  ['GET', /^\/api\/health$/, async () => json({ status: 'ok', version: 'worker' })],
  ['GET', /^\/api\/access\/status$/, (q, e) => status(q, e)],
  ['POST', /^\/api\/access\/login$/, (q, e) => login(q, e)],
  ['POST', /^\/api\/access\/logout$/, (q, e) => logout(q, e)],
  ['GET', /^\/api\/settings$/, (_, e) => r.settings(e)],
  ['PUT', /^\/api\/settings$/, (q, e) => r.saveSettings(q, e)],
  ['POST', /^\/api\/mode$/, (q, e) => r.setMode(q, e)],
  ['GET', /^\/api\/lists$/, (_, e) => r.lists(e)],
  ['POST', /^\/api\/requirements$/, (q, e) => r.createList(q, e)],
  ['POST', /^\/api\/requirements\/preview$/, q => r.previewRequirements(q)],
  ['GET', /^\/api\/lists\/([^/]+)$/, (_, e, [id]) => r.listDetail(e, id)],
  ['PUT', /^\/api\/lists\/([^/]+)$/, (q, e, [id]) => r.saveList(q, e, id)],
  ['POST', /^\/api\/lists\/([^/]+)\/research$/, (q, e, [id]) => r.research(q, e, id)],
  ['POST', /^\/api\/lists\/([^/]+)\/enrich$/, (q, e, [id]) => r.enrich(q, e, id)],
  ['POST', /^\/api\/lists\/([^/]+)\/context$/, (q, e, [id]) => r.context(q, e, id)],
  ['GET', /^\/api\/lists\/([^/]+)\/export$/, (_, e, [id], u) => r.exportList(e, id, u)],
  ['GET', /^\/api\/leads\/([^/]+)\/context$/, (_, e, [id]) => r.getContext(e, id)],
  ['PUT', /^\/api\/leads\/([^/]+)\/context$/, (q, e, [id]) => r.approveContext(q, e, id)],
  ['PUT', /^\/api\/leads\/([^/]+)$/, (q, e, [id]) => r.editLead(q, e, id)],
  ['DELETE', /^\/api\/leads\/([^/]+)$/, (_, e, [id]) => r.removeLead(e, id)],
  ['GET', /^\/api\/drafts$/, (_, e) => r.drafts(e)],
  ['POST', /^\/api\/spam-check$/, (q, e) => spamCheck(q, e)],
  ['POST', /^\/api\/drafts$/, (q, e) => r.generateDrafts(q, e)],
  ['PUT', /^\/api\/drafts\/([^/]+)$/, (q, e, [id]) => r.editDraft(q, e, id)],
  ['POST', /^\/api\/drafts\/([^/]+)\/regenerate$/, (q, e, [id]) => r.regenerate(q, e, id)],
  ['GET', /^\/api\/drafts\/([^/]+)\/compose$/, (_, e, [id]) => r.compose(e, id)],
  ['GET', /^\/api\/operations\/([^/]+)$/, (_, e, [id]) => r.operation(e, id)],
  ['POST', /^\/api\/operations\/([^/]+)\/resume$/, (_, e, [id]) => r.resumeOperation(e, id)],
  ['POST', /^\/api\/operations\/([^/]+)\/cancel$/, (_, e, [id]) => r.cancel(e, id)],
  ['GET', /^\/api\/cache$/, (_, e) => r.cacheStats(e)],
  ['DELETE', /^\/api\/cache$/, (_, e) => r.clearCache(e)],
];

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    try {
      checkRequest(request, env, url);
      if (!url.pathname.startsWith('/api/')) return withSecurityHeaders(await env.ASSETS.fetch(request));
      await requireAccess(request, env, url.pathname);
      const method = request.method === 'HEAD' ? 'GET' : request.method;
      let pathMatched = false;
      for (const [verb, pattern, handler] of routes) {
        const match = url.pathname.match(pattern);
        if (!match) continue;
        pathMatched = true;
        if (verb !== method) continue;
        return await handler(request, env, match.slice(1).map(decodeURIComponent), url);
      }
      throw pathMatched ? new ApiError(405, 'Method not allowed.') : new ApiError(404, 'This record was not found.');
    } catch (error) {
      return errorResponse(error);
    }
  },
} satisfies ExportedHandler<Env>;
