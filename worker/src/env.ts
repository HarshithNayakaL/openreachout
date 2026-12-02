// Worker bindings and server configuration. Keys stay on the Worker.
import { ApiError } from './http';
export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  JOBS: DurableObjectNamespace;
  APP_ORIGIN: string;
  ACCESS_PASSWORD?: string;
  ALLOW_UNAUTHENTICATED_LOCAL?: string;
  AI_PROVIDER?: string;
  AI_MODEL?: string;
  AI_API_KEY?: string;
  AI_FALLBACK_MODEL?: string;
  TREG_TOKEN?: string;
  TREG_ORG?: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  SPAM_CHECK_MODEL?: string;
  SPAM_CHECK_FALLBACK_MODEL?: string;
  ANTHROPIC_API_KEY?: string;
  CLAUDE_MODEL?: string;
  AI_COMPATIBLE_BASE_URL?: string;
  AI_COMPATIBLE_MODEL?: string;
  AI_COMPATIBLE_API_KEY?: string;
  LOOKUP_BUDGET_USD?: string;
  LOOKUP_CACHE_TTL_SECONDS?: string;
  LOOKUP_CACHE_MISS_TTL_SECONDS?: string;
}

export interface AiChoice {
  provider: string;
  model: string;
  fallbackModels?: string[];
}

export const AI_PROVIDERS = ['openai', 'gemini', 'claude', 'compatible'] as const;

const clampInt = (raw: string | undefined, fallback: number, max: number) => {
  const value = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(value) && value >= 0 && value <= max ? value : fallback;
};

export function config(env: Env) {
  const aiProvider = (env.AI_PROVIDER ?? '').trim().toLowerCase();
  const fallbackModel = (env.AI_FALLBACK_MODEL ?? '').trim();
  if (fallbackModel && !/^[a-zA-Z0-9_.-]{1,200}$/.test(fallbackModel)) throw new ApiError(503, 'Use a model ID without a URL or path for AI_FALLBACK_MODEL.');
  if (aiProvider && !(AI_PROVIDERS as readonly string[]).includes(aiProvider)) {
    throw new ApiError(503, 'Set AI_PROVIDER to gemini, openai, claude, or compatible in Cloudflare.');
  }
  const key = (provider: string, legacy: string | undefined) =>
    (aiProvider === provider ? env.AI_API_KEY : undefined) || legacy || '';
  const model = (provider: string, legacy: string | undefined, fallback = '') =>
    (aiProvider === provider ? env.AI_MODEL : undefined) || legacy || fallback;
  const origin = env.APP_ORIGIN || 'http://localhost:8787';
  const url = new URL(origin);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const password = env.ACCESS_PASSWORD ?? '';
  const budgetUsd = Number.parseFloat(env.LOOKUP_BUDGET_USD ?? '1');
  return {
    aiProvider,
    fallbackModel,
    origin,
    secureCookie: url.protocol === 'https:',
    password,
    passwordConfigured: password.length >= 12 && password.length <= 128,
    localPreview: env.ALLOW_UNAUTHENTICATED_LOCAL === 'true' && loopback && password === '',
    tregKey: env.TREG_TOKEN ?? '',
    tregOrg: env.TREG_ORG ?? '',
    tregBase: 'https://treg.to',
    openaiKey: key('openai', env.OPENAI_API_KEY),
    openaiModel: model('openai', env.OPENAI_MODEL, 'gpt-4.1-mini'),
    openaiBase: 'https://api.openai.com/v1',
    geminiKey: key('gemini', env.GEMINI_API_KEY),
    geminiModel: model('gemini', env.GEMINI_MODEL),
    geminiBase: 'https://generativelanguage.googleapis.com/v1beta',
    claudeKey: key('claude', env.ANTHROPIC_API_KEY),
    claudeModel: model('claude', env.CLAUDE_MODEL, 'claude-sonnet-4-6'),
    claudeBase: 'https://api.anthropic.com/v1',
    compatibleKey: key('compatible', env.AI_COMPATIBLE_API_KEY),
    compatibleModel: model('compatible', env.AI_COMPATIBLE_MODEL),
    compatibleBase: (env.AI_COMPATIBLE_BASE_URL ?? '').replace(/\/+$/, ''),
    defaultBudgetMicro: Number.isFinite(budgetUsd) && budgetUsd >= 0 && budgetUsd <= 1000 ? Math.round(budgetUsd * 1e6) : 1_000_000,
    cacheTtlSeconds: clampInt(env.LOOKUP_CACHE_TTL_SECONDS, 3600, 86400),
    cacheMissTtlSeconds: clampInt(env.LOOKUP_CACHE_MISS_TTL_SECONDS, 300, 3600),
  };
}
export type Config = ReturnType<typeof config>;

export function selectedProvider(c: Config, saved: string): string {
  return c.aiProvider || saved;
}

export function choice(c: Config, provider: string): AiChoice {
  const model = ({ openai: c.openaiModel, gemini: c.geminiModel, claude: c.claudeModel, compatible: c.compatibleModel } as Record<string, string>)[provider];
  if (model === undefined) throw new Error('Choose a supported AI provider.');
  const fallbackModels = provider === 'gemini' && c.fallbackModel && c.fallbackModel !== model ? [c.fallbackModel] : [];
  return { provider, model, ...(fallbackModels.length ? { fallbackModels } : {}) };
}

export function configured(c: Config, provider: string): boolean {
  switch (provider) {
    case 'openai': return !!c.openaiKey && !!c.openaiModel;
    case 'gemini': return !!c.geminiKey && !!c.geminiModel;
    case 'claude': return !!c.claudeKey && !!c.claudeModel;
    // A Worker cannot reach a loopback model, so the compatible provider always needs HTTPS and a key.
    case 'compatible': return c.compatibleBase.startsWith('https://') && !!c.compatibleModel && !!c.compatibleKey;
    default: return false;
  }
}

export function providerBase(c: Config, provider: string): string {
  return ({ openai: c.openaiBase, gemini: c.geminiBase, claude: c.claudeBase, compatible: c.compatibleBase } as Record<string, string>)[provider] ?? '';
}

export function providerHeaders(c: Config, provider: string): Record<string, string> {
  switch (provider) {
    case 'openai': return { authorization: `Bearer ${c.openaiKey}` };
    case 'gemini': return { 'x-goog-api-key': c.geminiKey };
    case 'claude': return { 'x-api-key': c.claudeKey, 'anthropic-version': '2023-06-01' };
    case 'compatible': return c.compatibleKey ? { authorization: `Bearer ${c.compatibleKey}` } : {};
    default: return {};
  }
}
