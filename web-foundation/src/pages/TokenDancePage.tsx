import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ExternalLink, KeyRound, LoaderCircle, Send, ShieldCheck, Trash2, Unplug } from 'lucide-react';
import { Link } from 'react-router-dom';
import '@/styles/tokenDance.css';
import {
  buildTokenDanceAuthorizationUrl,
  exchangeTokenDanceCode,
  getTokenDanceChatModels,
  requestTokenDanceChat,
  TokenDanceRequestError,
  type TokenDanceMessage,
} from '@/services/tokenDance';

const recoveryAdvice: Record<string, string> = {
  top_up_balance: 'TokenDance 账户余额不足。请在平台充值后重试，当前授权仍有效。',
  reauthorize_api_key: '当前授权 Key 已失效或额度用尽。请重新授权后再试。',
  api_key_quota: '当前 Key 的周期额度已用完。请等额度重置，或重新授权并设置合适额度。',
};

export function TokenDancePage() {
  const [apiKey, setApiKey] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState('');
  const [messages, setMessages] = useState<TokenDanceMessage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [recovery, setRecovery] = useState('');
  const [loadingModels, setLoadingModels] = useState(true);
  const processedCallback = useRef(false);

  useEffect(() => {
    let active = true;
    getTokenDanceChatModels()
      .then((available) => {
        if (!active) return;
        setModels(available);
        setModel(available.includes('deepseek-flash-latest') ? 'deepseek-flash-latest' : available[0] || '');
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : '读取模型目录失败。');
      })
      .finally(() => { if (active) setLoadingModels(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (processedCallback.current) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const denied = params.get('error');
    if (!code && !denied) return;
    processedCallback.current = true;
    window.history.replaceState({}, document.title, window.location.pathname);
    if (denied) {
      window.sessionStorage.removeItem('yanxu-tokendance-pkce-verifier');
      window.sessionStorage.removeItem('yanxu-tokendance-pkce-created-at');
      setError(denied === 'access_denied' ? '你取消了 TokenDance 授权。需要使用时可以重新连接。' : 'TokenDance 返回了授权错误，请稍后重试。');
      return;
    }
    if (!code) return;
    setBusy(true);
    setError('');
    exchangeTokenDanceCode(code)
      .then((key) => {
        setApiKey(key);
        setMessages([]);
        setNotice('TokenDance 已连接。授权 Key 仅保存在当前标签页内存，关闭或刷新页面后会清除。');
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'TokenDance 授权失败。'))
      .finally(() => setBusy(false));
  }, []);

  const connect = async () => {
    setError('');
    setNotice('正在准备 PKCE 授权…');
    try {
      window.location.assign(await buildTokenDanceAuthorizationUrl());
    } catch (cause) {
      setNotice('');
      setError(cause instanceof Error ? cause.message : '无法启动 TokenDance 授权。');
    }
  };

  const clearSession = () => {
    setApiKey('');
    setMessages([]);
    setPrompt('');
    setNotice('已清除当前标签页中的 TokenDance 授权。');
    setError('');
    setRecovery('');
  };

  const sendPrompt = async (event: FormEvent) => {
    event.preventDefault();
    const text = prompt.trim();
    if (!text || !apiKey || !model || busy) return;
    const userMessage: TokenDanceMessage = { role: 'user', content: text };
    const nextMessages: TokenDanceMessage[] = [...messages, userMessage].slice(-20);
    setMessages(nextMessages);
    setPrompt('');
    setBusy(true);
    setError('');
    setRecovery('');
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 120_000);
      try {
        const answer = await requestTokenDanceChat(apiKey, model, nextMessages, controller.signal);
        setMessages([...nextMessages, { role: 'assistant', content: answer }]);
      } finally {
        window.clearTimeout(timer);
      }
    } catch (cause) {
      const advice = cause instanceof TokenDanceRequestError && cause.recoveryAction
        ? recoveryAdvice[cause.recoveryAction]
        : '';
      if (cause instanceof TokenDanceRequestError && cause.recoveryAction === 'reauthorize_api_key') setApiKey('');
      setRecovery(advice);
      setError(cause instanceof Error && cause.name === 'AbortError' ? '请求超时。可检查网络后重试。' : cause instanceof Error ? cause.message : '请求失败，请稍后重试。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-enter tokendance-page">
      <div className="container tokendance-container">
        <div className="tokendance-back-row">
          <Link to="/demo" className="demo-tool-btn"><ArrowLeft size={14} /><span>返回科研工作台</span></Link>
          <span className="tokendance-status"><ShieldCheck size={14} /> 授权由你控制</span>
        </div>

        <section className="tokendance-heading">
          <span className="eyebrow-tag"><span>AI WORKSPACE</span></span>
          <h1>TokenDance 科研助手</h1>
          <p>使用你授权的模型，整理研究问题、解释方法或润色草稿。引用与数据结论仍需回到原始材料核对。</p>
        </section>

        <section className="tokendance-grid" aria-label="TokenDance AI 设置和对话">
          <aside className="demo-pane tokendance-setup">
            <div className="tokendance-panel-heading">
              <div><span className="mono tokendance-kicker">01 // CONNECTION</span><h2>连接 TokenDance</h2></div>
              <KeyRound size={18} />
            </div>
            <p>通过 PKCE 在 TokenDance 页面确认授权。研序不会保存你的 Key，也不会把它上传到研序服务器。</p>
            <button className="btn btn-primary tokendance-connect" type="button" onClick={() => void connect()} disabled={busy}>
              {busy ? <LoaderCircle size={16} className="tokendance-spin" /> : <ExternalLink size={16} />}
              <span>{apiKey ? '重新授权' : '前往 TokenDance 授权'}</span>
            </button>
            {apiKey ? (
              <div className="tokendance-connected">
                <span><ShieldCheck size={15} /> 当前标签页已连接</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={clearSession}><Unplug size={14} />断开并清除</button>
              </div>
            ) : <div className="tokendance-disconnected"><span className="tokendance-dot" /> 尚未连接</div>}

            <label className="tokendance-label" htmlFor="tokendance-model">模型</label>
            <select id="tokendance-model" className="tokendance-select" value={model} onChange={(event) => setModel(event.target.value)} disabled={loadingModels || !models.length}>
              {loadingModels && <option value="">正在读取实时模型目录…</option>}
              {!loadingModels && !models.length && <option value="">暂时无法读取模型目录</option>}
              {models.map((available) => <option key={available} value={available}>{available}</option>)}
            </select>
            <p className="tokendance-footnote">模型列表来自 TokenDance 实时目录。费用按平台价格从授权账户余额扣除，不会在发送前自动调用。</p>
          </aside>

          <section className="demo-pane tokendance-chat" aria-label="AI 对话">
            <div className="tokendance-panel-heading">
              <div><span className="mono tokendance-kicker">02 // RESEARCH CHAT</span><h2>开始一轮对话</h2></div>
              {messages.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMessages([])}><Trash2 size={14} />清空对话</button>}
            </div>
            <div className="tokendance-messages" aria-live="polite">
              {messages.length === 0 ? (
                <div className="tokendance-empty"><span className="tokendance-empty-mark">研</span><strong>{apiKey ? '连接已就绪' : '连接后即可开始'}</strong><p>例如：请用通俗语言解释某种研究方法，并列出我还需要核对的前提。</p></div>
              ) : messages.map((message, index) => (
                <article className={`tokendance-message is-${message.role}`} key={`${message.role}-${index}`}>
                  <span>{message.role === 'user' ? '你' : '研序助手'}</span>
                  <p>{message.content}</p>
                </article>
              ))}
              {busy && apiKey && <div className="tokendance-thinking"><LoaderCircle size={15} className="tokendance-spin" /> 正在等待模型回复…</div>}
            </div>
            <form className="tokendance-composer" onSubmit={(event) => void sendPrompt(event)}>
              <label className="tokendance-sr-only" htmlFor="tokendance-prompt">研究问题</label>
              <textarea id="tokendance-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="输入研究问题或希望整理的文字…" rows={3} maxLength={12000} disabled={!apiKey || busy} />
              <div className="tokendance-composer-bottom"><span>{prompt.length}/12000 · 请勿粘贴未经许可的敏感信息</span><button className="btn btn-primary" type="submit" disabled={!apiKey || !model || !prompt.trim() || busy}><Send size={15} /><span>发送给模型</span></button></div>
            </form>
          </section>
        </section>

        {(notice || error || recovery) && <div className={`tokendance-feedback ${error ? 'has-error' : ''}`} role={error ? 'alert' : 'status'}>{error || notice}{recovery && <p>{recovery}</p>}{recovery === recoveryAdvice.top_up_balance && <a href="https://tokendance.space/portal" target="_blank" rel="noreferrer">打开 TokenDance 账户 ↗</a>}</div>}

        <p className="tokendance-privacy"><ShieldCheck size={15} /> 每次点击「发送给模型」都会把当前对话内容发给 TokenDance，并按平台价格扣费。不要发送病历、身份资料、未公开研究数据或其他你无权共享的内容。关闭或刷新此页会清除本页保存的授权 Key。</p>
      </div>
    </div>
  );
}

