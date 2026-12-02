import { createServer } from 'vite';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { config, selectedProvider, configured, choice, providerHeaders } =
    await server.ssrLoadModule('/@fs/' + resolve('../worker/src/env.ts').replaceAll('\\', '/'));
  const env = { APP_ORIGIN: 'https://workspace.example', AI_PROVIDER: 'gemini', AI_MODEL: 'gemini-test-model', AI_API_KEY: 'fixture-google-key' };
  const c = config(env);
  assert.equal(selectedProvider(c, 'openai'), 'gemini');
  assert.deepEqual(choice(c, 'gemini'), { provider: 'gemini', model: 'gemini-test-model' });
  assert.equal(providerHeaders(c, 'gemini')['x-goog-api-key'], 'fixture-google-key');
  assert.equal(configured(c, 'gemini'), true);
  assert.equal(configured(c, 'claude'), false);
  assert.equal(c.claudeKey, '');
  assert.equal(c.tregKey, '');
  const claude = config({ ...env, AI_PROVIDER: 'claude', AI_MODEL: 'claude-test-model', AI_API_KEY: 'fixture-anthropic-key' });
  assert.equal(claude.geminiKey, '');
  assert.equal(providerHeaders(claude, 'claude')['x-api-key'], 'fixture-anthropic-key');
  const old = config({ APP_ORIGIN: env.APP_ORIGIN, GEMINI_API_KEY: 'fixture-legacy-key', GEMINI_MODEL: 'legacy-model' });
  assert.equal(selectedProvider(old, 'gemini'), 'gemini');
  assert.equal(old.geminiKey, 'fixture-legacy-key');
  assert.throws(() => config({ ...env, AI_PROVIDER: 'unknown' }), /AI_PROVIDER/);
  assert.deepEqual(choice(config({ ...env, AI_FALLBACK_MODEL: 'gemini-fallback-test' }), 'gemini').fallbackModels, ['gemini-fallback-test']);
  const { withModelFallback, ModelUnavailable, restoreDraftReceipt } = await server.ssrLoadModule('/@fs/' + resolve('../worker/src/model-fallback.ts').replaceAll('\\', '/'));
  const ai = { provider: 'gemini', model: 'primary', fallbackModels: ['fallback'] };
  for (const status of [429, 503]) {
    const calls = [];
    const result = await withModelFallback(ai, async model => {
      calls.push(model);
      if (model === 'primary') throw new ModelUnavailable(status, 'explicit rejection');
      return { subject: 'Intro', body: 'Fixture', model };
    });
    assert.deepEqual(calls, ['primary', 'fallback']);
    assert.equal(result.model, 'fallback');
  }
  for (const message of ['network timeout', 'authentication rejected', 'malformed output', 'model refusal']) {
    const calls = [];
    await assert.rejects(withModelFallback(ai, async model => { calls.push(model); throw new Error(message); }), new RegExp(message));
    assert.deepEqual(calls, ['primary']);
  }
  const parse = () => ({ subject: 'Saved intro', body: 'Saved fixture' });
  const rejected = { provider: 'gemini', state: 'failed', response: JSON.stringify({ _reachwork_model: 'primary', _reachwork_http_status: 503 }) };
  const completed = { provider: 'gemini', state: 'completed', response: JSON.stringify({ _reachwork_model: 'fallback' }) };
  let newRequests = 0;
  const resumed = await withModelFallback(ai, async model => {
    if (model === 'primary') return restoreDraftReceipt(rejected, 'gemini', model, parse);
    if (completed) return restoreDraftReceipt(completed, 'gemini', model, parse);
    newRequests++;
  });
  assert.equal(resumed.model, 'fallback');
  assert.equal(newRequests, 0);
  await assert.rejects(withModelFallback(ai, async model => restoreDraftReceipt({ provider: 'gemini', state: 'running', response: '' }, 'gemini', model, parse)), /unresolved/);
  assert.throws(() => restoreDraftReceipt(completed, 'claude', 'fallback', parse), /another provider/);
  console.log('PASS: generic AI configuration; 429/503 fallback; no timeout, refusal or auth fallback; cached completion and unresolved-outcome protection.');
} finally {
  await server.close();
}
