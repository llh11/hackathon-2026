import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';

const api = await import('../web-foundation/src/services/researchApi.ts');

const params = {
  text: '受试者：张三、王五在青岛大学附属医院做课题，电话 13812345678，邮箱 study@example.com，编号 SYN-001，地址 192.0.2.10。青岛大学附属医院再次出现。',
  customTerms: ['内部课题 X', '青岛大学附属医院'],
  runA: { params: { rate: 0.1 }, metrics: { score: 0.7 } },
  runB: { params: { rate: 0.2 }, metrics: { score: 0.8 } },
};

test('B03 runs locally without sending text to any endpoint', async () => {
  let requests = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { requests += 1; throw new Error('unexpected network request'); };
  try {
    const result = await api.executeB03Private('https://research.teamagents.top', params, true);
    assert.equal(result.source, 'local');
    assert.equal(requests, 0);
    assert.equal(result.data.scene, 'private');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('B03 masks contact details, IDs, named people, organizations and custom terms', async () => {
  const { data } = await api.executeB03Private('', params);
  assert.doesNotMatch(data.masked_text, /13812345678|study@example\.com|192\.0\.2\.10|SYN-001|张三|王五|青岛大学附属医院|内部课题 X/);
  assert.match(data.masked_text, /<<PHONE_001>>/);
  assert.match(data.masked_text, /<<EMAIL_001>>/);
  assert.match(data.masked_text, /<<IP_001>>/);
  assert.equal(data.leak_audit.leaked_count, 0);
  assert.equal(data.leak_audit.passed, true);
});

test('B03 deduplicates repeated names and restores text exactly from the local map', async () => {
  const { data } = await api.executeB03Private('', params);
  assert.equal(Object.keys(data.vault.token_map).length, 7);
  const restored = Object.entries(data.vault.token_map).reduce((text, [token, original]) => text.split(token).join(original), data.masked_text);
  assert.equal(restored, params.text);
});

test('B03 compares numeric inputs without claiming a model experiment ran', async () => {
  const { data } = await api.executeB03Private('', params);
  assert.equal(data.compare.parameter_changes.rate.delta, 0.1);
  assert.equal(data.compare.metric_changes.score.delta, 0.1);
  assert.equal(data.compare.isolation_valid, true);
  assert.match(data.engines_used.join(' '), /browser_local_rules/);
});

test('legacy research workbench keeps B03 local and restores text only on request', () => {
  const values = {
    'private-text': { value: '参与者张三，电话 13812345678。' },
    'private-terms': { value: '张三' },
    'run-a': { value: JSON.stringify({ params: { rate: 0.1 }, metrics: { score: 0.7 } }) },
    'run-b': { value: JSON.stringify({ params: { rate: 0.2 }, metrics: { score: 0.8 } }) },
    'private-out': { textContent: '', insertAdjacentElement() {} },
    'privacy-status': { textContent: '', className: '' },
  };
  const listeners = {};
  const document = {
    getElementById: (id) => values[id] || null,
    createElement: () => ({ addEventListener() {} }),
    addEventListener: (name, callback) => { listeners[name] = callback; },
  };
  let requests = 0;
  const sandbox = {
    document,
    fetch: async () => { requests += 1; throw new Error('unexpected network request'); },
    setTimeout,
    URL,
    Blob,
    console,
    AbortController,
  };
  vm.runInNewContext(fs.readFileSync(new URL('../research-b.js', import.meta.url), 'utf8'), sandbox);
  const click = (action) => listeners.click({
    target: { closest: () => ({ getAttribute: (name) => name === 'data-action' ? action : null }) },
  });
  click('run-private');
  assert.equal(requests, 0);
  assert.match(values['private-out'].textContent, /<<PHONE_001>>/);
  assert.match(values['private-out'].textContent, /"delta": 0\.1/);
  click('restore-private');
  assert.match(values['private-out'].textContent, /参与者张三，电话 13812345678。/);
});

import { normalizeLocalModelBase } from '../web-foundation/src/services/localModel.ts';

test('local model accepts only the configured local llama.cpp endpoints', () => {
  assert.equal(normalizeLocalModelBase('http://127.0.0.1:9931/v1'), 'http://127.0.0.1:9931/v1');
  assert.equal(normalizeLocalModelBase('http://localhost:9931/v1/'), 'http://localhost:9931/v1');
  assert.equal(normalizeLocalModelBase('http://[::1]:9931/v1'), 'http://[::1]:9931/v1');
});

test('local model rejects public hosts, credentials, query strings and unrelated paths', () => {
  for (const value of [
    'https://127.0.0.1:9931/v1',
    'http://192.168.1.4:9931/v1',
    'http://127.0.0.2:9931/v1',
    'http://127.0.0.1:9931/v1?forward=https://example.com',
    'http://user:pass@127.0.0.1:9931/v1',
    'http://127.0.0.1:9931/proxy',
  ]) {
    assert.throws(() => normalizeLocalModelBase(value), /只允许连接本机/);
  }
});
