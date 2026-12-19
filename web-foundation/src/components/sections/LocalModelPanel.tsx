import { useState } from 'react';
import { Cpu, RefreshCw, Send } from 'lucide-react';
import { normalizeLocalModelBase } from '@/services/localModel';

interface LocalModelRecord {
  id: string;
}

interface ModelListResponse {
  data?: LocalModelRecord[];
}

interface ChatResponse {
  choices?: { message?: { content?: string } }[];
  error?: { message?: string } | string;
}

export function LocalModelPanel() {
  const [baseDraft, setBaseDraft] = useState('http://127.0.0.1:9931/v1');
  const [base, setBase] = useState('');
  const [models, setModels] = useState<LocalModelRecord[]>([]);
  const [model, setModel] = useState('');
  const [question, setQuestion] = useState('');
  const [context, setContext] = useState('');
  const [answer, setAnswer] = useState('本机模型回复会显示在这里。');
  const [notice, setNotice] = useState('尚未连接');
  const [busy, setBusy] = useState(false);

  const request = async <T,>(path: string, body?: unknown, apiBase = base): Promise<T> => {
    const response = await fetch(`${apiBase}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(180_000),
    });
    const data = await response.json().catch(() => ({})) as T & ChatResponse;
    if (!response.ok) {
      const message = typeof data.error === 'string' ? data.error : data.error?.message;
      throw new Error(message || `本机服务返回 HTTP ${response.status}`);
    }
    return data;
  };

  const connect = async () => {
    setBusy(true);
    setNotice('正在检测本机 llama.cpp…');
    try {
      const localBase = normalizeLocalModelBase(baseDraft);
      setBase(localBase);
      const data = await request<ModelListResponse>('/models', undefined, localBase);
      const available = Array.isArray(data.data) ? data.data : [];
      setModels(available);
      setModel((current) => available.some((item) => item.id === current) ? current : available[0]?.id ?? '');
      setNotice(available.length ? `已连接本机服务 · ${available.length} 个模型可用` : '服务已连接，但尚未发现已加载模型。');
    } catch (error) {
      setModels([]);
      setModel('');
      setNotice(error instanceof Error ? error.message : '本机模型暂时不可用。');
    } finally {
      setBusy(false);
    }
  };

  const ask = async () => {
    if (!base || !model) {
      setNotice('请先连接并选择本机模型。');
      return;
    }
    if (!question.trim()) {
      setNotice('请填写研究问题。');
      return;
    }

    setBusy(true);
    setAnswer('正在由本机模型生成回复…');
    try {
      const prompt = question.trim() + (context.trim()
        ? `\n\n可用材料如下。请区分原文信息与推断，并指出不确定之处。\n${context.trim()}`
        : '');
      const data = await request<ChatResponse>('/chat/completions', {
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        max_tokens: 768,
      });
      setAnswer(data.choices?.[0]?.message?.content || '本机模型没有返回文本。');
      setNotice('已由本机模型处理。请自行核对生成内容。');
    } catch (error) {
      setAnswer(error instanceof Error ? error.message : '本机模型请求失败，请确认服务仍在运行。');
      setNotice('本机模型请求未完成。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="demo-pane" aria-labelledby="local-model-title" style={{ marginTop: 16 }}>
      <div className="demo-pane-head">
        <div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--accent-primary)' }}>LOCAL INFERENCE · LOOPBACK ONLY</div>
          <strong id="local-model-title" style={{ fontSize: 15 }}>本机 4B 模型助手 · llama.cpp</strong>
        </div>
        <span className="demo-status-pill" style={{ background: 'var(--demo-chip-bg)', color: 'var(--demo-chip-fg)' }}>
          <Cpu size={12} />仅连接当前电脑
        </span>
      </div>

      <p style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>
        模型文件、问题、材料和回复只在当前电脑处理，不会发送至研序服务器或 TokenDance。首次访问时，浏览器可能要求允许页面连接本机服务。
      </p>

      <div className="workbench-conn-inputs" style={{ marginTop: 10 }}>
        <input
          type="url"
          className="workbench-api-input"
          value={baseDraft}
          onChange={(event) => setBaseDraft(event.target.value)}
          aria-label="本机 llama.cpp 服务地址"
          spellCheck={false}
        />
        <button type="button" className="demo-tool-btn" onClick={() => void connect()} disabled={busy}>
          <RefreshCw size={13} />检测本机服务
        </button>
      </div>
      <div className="mono" role="status" aria-live="polite" style={{ fontSize: 11, marginTop: 6, color: 'var(--text-muted)' }}>{notice}</div>

      {models.length > 0 ? (
        <label className="demo-num-field" style={{ marginTop: 12 }}>
          <span>本机模型</span>
          <select className="demo-num-input" value={model} onChange={(event) => setModel(event.target.value)}>
            {models.map((item) => <option key={item.id} value={item.id}>{item.id}</option>)}
          </select>
        </label>
      ) : null}

      <label className="demo-num-field" style={{ marginTop: 12 }}>
        <span>研究问题</span>
        <textarea className="demo-textarea" rows={2} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="例如：请帮我梳理论文摘要中的研究问题、方法和局限。" />
      </label>
      <label className="demo-num-field" style={{ marginTop: 12 }}>
        <span>可选材料</span>
        <textarea className="demo-textarea" rows={3} value={context} onChange={(event) => setContext(event.target.value)} placeholder="材料仅发给本机 llama.cpp。请勿粘贴未获授权的个人或敏感信息。" />
      </label>
      <div className="demo-action-row">
        <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>连接地址必须是本机 `127.0.0.1`、`localhost` 或 `::1`。</span>
        <button type="button" className="btn-skew btn-skew-sm btn-skew-cyan" onClick={() => void ask()} disabled={busy || !model}>
          <Send size={13} />{busy ? '处理中…' : '使用本机模型'}
        </button>
      </div>
      <pre className="workbench-json-pre" aria-live="polite" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{answer}</pre>
    </section>
  );
}
