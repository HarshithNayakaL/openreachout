import type { AiChoice } from './env';

export interface DraftResult { subject: string; body: string; model: string }
export interface SavedDraftReceipt { provider: string; state: string; response: string }

// Only explicit Gemini rate/capacity rejection can authorize the next model.
export class ModelUnavailable extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}
export const isAvailabilityRejection = (provider: string, status: number) =>
  provider === 'gemini' && (status === 429 || status === 503);

export async function withModelFallback<T>(ai: AiChoice, attempt: (model: string, index: number) => Promise<T>): Promise<T> {
  const candidates = [...new Set([ai.model, ...(ai.provider === 'gemini' ? ai.fallbackModels ?? [] : [])])].slice(0, 2);
  for (let index = 0; index < candidates.length; index++) {
    try { return await attempt(candidates[index], index); }
    catch (error) {
      if (!(error instanceof ModelUnavailable) || !isAvailabilityRejection(ai.provider, error.status) || index + 1 === candidates.length) throw error;
    }
  }
  throw new Error('No drafting model is configured.');
}

export function restoreDraftReceipt(
  saved: SavedDraftReceipt,
  provider: string,
  model: string,
  parse: (provider: string, response: Record<string, any>) => { subject: string; body: string },
): DraftResult {
  if (saved.provider !== provider) throw new Error('This operation belongs to another provider. It will not be redirected or billed again.');
  let value: Record<string, any> = {};
  try { value = JSON.parse(saved.response); } catch { /* Unknown outcomes stay blocked. */ }
  if (value?._reachwork_model && value._reachwork_model !== model) throw new Error('This attempt belongs to another model. It will not be redirected.');
  if (saved.state === 'completed') return { ...parse(provider, value), model: value?._reachwork_model || model };
  const status = Number(value?._reachwork_http_status);
  if (saved.state === 'failed' && isAvailabilityRejection(provider, status)) throw new ModelUnavailable(status, model + ' rejected the request for rate or capacity limits.');
  throw new Error('An earlier AI attempt has an unresolved or failed outcome. It will not be repeated or switched automatically. Review the original provider usage.');
}
