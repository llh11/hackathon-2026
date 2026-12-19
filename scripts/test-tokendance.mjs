import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import test from 'node:test';
import {
  TOKENDANCE_APP_URL,
  TokenDanceRequestError,
  buildTokenDanceAuthorizationUrl,
  exchangeTokenDanceCode,
  getTokenDanceChatModels,
  requestTokenDanceChat,
} from '../web-foundation/src/services/tokenDance.ts';

function installBrowser(t) {
  const previousWindow = globalThis.window;
  const previousFetch = globalThis.fetch;
  const values = new Map();
  globalThis.window = {
    crypto: webcrypto,
    btoa: (value) => Buffer.from(value, 'binary').toString('base64'),
    sessionStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
    location: { origin: 'https://research.teamagents.top' },
  };
  t.after(() => {
    globalThis.window = previousWindow;
    globalThis.fetch = previousFetch;
  });
  return values;
}

test('PKCE authorization uses a fresh verifier, S256 and the configured app attribution', async (t) => {
  const storage = installBrowser(t);
  const url = new URL(await buildTokenDanceAuthorizationUrl());
  const verifier = storage.get('yanxu-tokendance-pkce-verifier');
  const challenge = url.searchParams.get('code_challenge');
  const digest = await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const expectedChallenge = Buffer.from(digest).toString('base64url');

  assert.equal(url.origin, 'https://tokendance.space');
  assert.equal(url.pathname, '/auth');
  assert.equal(url.searchParams.get('callback_url'), 'https://research.teamagents.top/ai');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('app_url'), TOKENDANCE_APP_URL);
  assert.equal(url.searchParams.get('key_name'), '研序科研助手');
  assert.equal(verifier.length, 86);
  assert.equal(challenge, expectedChallenge);
  assert.ok(storage.get('yanxu-tokendance-pkce-created-at'));
});

test('authorization code exchange sends the verifier once and returns the granted key', async (t) => {
  const storage = installBrowser(t);
  const verifier = 'v'.repeat(64);
  storage.set('yanxu-tokendance-pkce-verifier', verifier);
  storage.set('yanxu-tokendance-pkce-created-at', String(Date.now()));
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({ key: 'td-test-key' }), { status: 200 });
  };

  assert.equal(await exchangeTokenDanceCode('one-time-test-code'), 'td-test-key');
  assert.equal(request.url, 'https://tokendance.space/portal/api/v1/auth/keys');
  assert.deepEqual(JSON.parse(request.options.body), {
    code: 'one-time-test-code',
    code_verifier: verifier,
    code_challenge_method: 'S256',
  });
  assert.equal(storage.has('yanxu-tokendance-pkce-verifier'), false);
  assert.equal(storage.has('yanxu-tokendance-pkce-created-at'), false);
});

test('expired PKCE state is cleared and cannot be exchanged', async (t) => {
  const storage = installBrowser(t);
  storage.set('yanxu-tokendance-pkce-verifier', 'v'.repeat(64));
  storage.set('yanxu-tokendance-pkce-created-at', String(Date.now() - 11 * 60 * 1000));
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error('fetch should not run'); };

  await assert.rejects(exchangeTokenDanceCode('expired-code'), /已过期或缺失/);
  assert.equal(called, false);
  assert.equal(storage.has('yanxu-tokendance-pkce-verifier'), false);
});

test('model list shows only chat-completion models', async (t) => {
  installBrowser(t);
  globalThis.fetch = async () => new Response(JSON.stringify({ data: [
    { id: 'image-model', supported_protocols: ['openai:image-generations'] },
    { id: 'chat-z', supported_protocols: ['openai:chat-completions'] },
    { id: 'chat-a', supported_protocols: ['openai:chat-completions', 'openai:responses'] },
    { supported_protocols: ['openai:chat-completions'] },
  ] }), { status: 200 });

  assert.deepEqual(await getTokenDanceChatModels(), ['chat-a', 'chat-z']);
});

test('chat request includes app attribution and returns model text', async (t) => {
  installBrowser(t);
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({ choices: [{ message: { content: '依据应回到原文核对。' } }] }), { status: 200 });
  };

  const answer = await requestTokenDanceChat('td-test-key', 'chat-a', [{ role: 'user', content: '解释研究方法' }], new AbortController().signal);
  const headers = new Headers(request.options.headers);
  assert.equal(answer, '依据应回到原文核对。');
  assert.equal(request.url, 'https://tokendance.space/gateway/v1/chat/completions');
  assert.equal(headers.get('X-App-URL'), TOKENDANCE_APP_URL);
  assert.equal(headers.get('Authorization'), 'Bearer td-test-key');
  assert.equal(headers.has('X-App-Pricing'), false);
  assert.equal(JSON.parse(request.options.body).stream, false);
});

test('model error retains TokenDance recovery action for user guidance', async (t) => {
  installBrowser(t);
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: '余额不足' } }), {
    status: 402,
    headers: { 'TokenDance-Recovery-Action': 'top_up_balance' },
  });

  await assert.rejects(
    requestTokenDanceChat('td-test-key', 'chat-a', [{ role: 'user', content: '问题' }], new AbortController().signal),
    (error) => error instanceof TokenDanceRequestError
      && error.status === 402
      && error.recoveryAction === 'top_up_balance'
      && error.message === '余额不足',
  );
});
