import assert from 'node:assert/strict';
import test from 'node:test';
import { executeB02Compare } from '../web-foundation/src/services/researchApi.ts';

function installBrowser(t, port = '') {
  const previousWindow = globalThis.window;
  const previousFetch = globalThis.fetch;
  globalThis.window = { location: { port }, setTimeout, clearTimeout };
  t.after(() => {
    globalThis.window = previousWindow;
    globalThis.fetch = previousFetch;
  });
}

function successfulResponse() {
  return new Response(JSON.stringify({
    ok: true,
    summary: { doc_count: 2, chunk_count: 2, total_tokens_est: 10, within_1m_budget: true, citations_total: 2, verified_count: 2, blocked_unverified_count: 0, zero_fake_bibtex: true },
    docs: [], matrix: [], citations: [], bibtex: '',
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

test('live B02 request submits the stated built-in examples when both fields are blank', async (t) => {
  installBrowser(t);
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return successfulResponse();
  };

  const result = await executeB02Compare('', { doc1: '', doc2: '', offline: false });
  const body = JSON.parse(request.options.body);
  assert.equal(result.source, 'live');
  assert.equal(request.url, '/api/research-b/run/compare');
  assert.equal(body.offline, false);
  assert.equal(body.docs.length, 2);
  assert.match(body.docs[0].content, /Attention Is All You Need/);
  assert.match(body.docs[0].content, /10\.48550\/arXiv\.1706\.03762/);
  assert.match(body.docs[1].content, /BERT: Pre-training/);
  assert.match(body.docs[1].content, /10\.48550\/arXiv\.1810\.04805/);
});

test('live B02 request preserves entered text and fills a blank second example', async (t) => {
  installBrowser(t);
  let request;
  globalThis.fetch = async (_url, options) => {
    request = options;
    return successfulResponse();
  };

  await executeB02Compare('', { doc1: 'Title: User paper\nDOI: 10.1234/example', doc2: '', offline: false });
  const body = JSON.parse(request.body);
  assert.deepEqual(body.docs.map((doc) => doc.filename), ['custom_paper_1.md', 'paper_b_edge_cloud_research.md']);
  assert.equal(body.docs[0].content, 'Title: User paper\nDOI: 10.1234/example');
  assert.match(body.docs[1].content, /10\.48550\/arXiv\.1810\.04805/);
});

test('development preview keeps B02 on its local fallback unless a backend is configured', async (t) => {
  installBrowser(t, '5173');
  let requests = 0;
  globalThis.fetch = async () => { requests += 1; throw new Error('unexpected request'); };

  const result = await executeB02Compare('', { doc1: '', doc2: '', offline: false });
  assert.equal(requests, 0);
  assert.equal(result.source, 'offline');
  assert.equal(result.data.summary.doc_count, 2);
  assert.equal(result.data.summary.verified_count, 2);
});
