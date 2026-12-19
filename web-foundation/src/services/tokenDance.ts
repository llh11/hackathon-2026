export const TOKENDANCE_APP_URL = 'https://tokendance.space/apps/01MA782FZH7PN4K0DD5RVR7CE6';
const TOKENDANCE_AUTH_URL = 'https://tokendance.space/auth';
const TOKENDANCE_EXCHANGE_URL = 'https://tokendance.space/portal/api/v1/auth/keys';
const TOKENDANCE_MODELS_URL = 'https://tokendance.space/gateway/v1/models';
const TOKENDANCE_CHAT_URL = 'https://tokendance.space/gateway/v1/chat/completions';
const VERIFIER_KEY = 'yanxu-tokendance-pkce-verifier';
const VERIFIER_TIME_KEY = 'yanxu-tokendance-pkce-created-at';

export type TokenDanceMessage = { role: 'user' | 'assistant'; content: string };

export class TokenDanceRequestError extends Error {
  recoveryAction: string | null;
  status: number;

  constructor(message: string, status: number, recoveryAction: string | null) {
    super(message);
    this.name = 'TokenDanceRequestError';
    this.status = status;
    this.recoveryAction = recoveryAction;
  }
}

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((value) => { binary += String.fromCharCode(value); });
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export async function buildTokenDanceAuthorizationUrl(): Promise<string> {
  if (!window.crypto?.subtle) throw new Error('当前浏览器暂不支持安全授权，请使用 HTTPS 页面重新打开。');
  const random = new Uint8Array(64);
  window.crypto.getRandomValues(random);
  const verifier = base64Url(random);
  const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64Url(new Uint8Array(digest));
  window.sessionStorage.setItem(VERIFIER_KEY, verifier);
  window.sessionStorage.setItem(VERIFIER_TIME_KEY, String(Date.now()));

  const callbackUrl = new URL('/ai', window.location.origin).toString();
  const authorizationUrl = new URL(TOKENDANCE_AUTH_URL);
  authorizationUrl.searchParams.set('callback_url', callbackUrl);
  authorizationUrl.searchParams.set('code_challenge', challenge);
  authorizationUrl.searchParams.set('code_challenge_method', 'S256');
  authorizationUrl.searchParams.set('app_url', TOKENDANCE_APP_URL);
  authorizationUrl.searchParams.set('key_name', '研序科研助手');
  return authorizationUrl.toString();
}

export async function exchangeTokenDanceCode(code: string): Promise<string> {
  const verifier = window.sessionStorage.getItem(VERIFIER_KEY);
  const createdAt = Number(window.sessionStorage.getItem(VERIFIER_TIME_KEY) || 0);
  window.sessionStorage.removeItem(VERIFIER_KEY);
  window.sessionStorage.removeItem(VERIFIER_TIME_KEY);
  if (!verifier || !createdAt || Date.now() - createdAt > 10 * 60 * 1000) {
    throw new Error('授权信息已过期或缺失，请重新连接 TokenDance。');
  }

  const response = await fetch(TOKENDANCE_EXCHANGE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
  });
  const result = await response.json().catch(() => ({})) as { key?: string; error?: string; message?: string };
  if (!response.ok || typeof result.key !== 'string' || !result.key) {
    throw new Error(result.message || result.error || `TokenDance 授权未完成（HTTP ${response.status}），请重新授权。`);
  }
  return result.key;
}

export async function getTokenDanceChatModels(): Promise<string[]> {
  const response = await fetch(TOKENDANCE_MODELS_URL, { cache: 'no-store' });
  if (!response.ok) throw new Error(`暂时无法读取模型目录（HTTP ${response.status}）。`);
  const result = await response.json() as { data?: Array<{ id?: string; supported_protocols?: string[] }> };
  return (result.data || [])
    .filter((item) => item.id && item.supported_protocols?.includes('openai:chat-completions'))
    .map((item) => item.id as string)
    .sort((a, b) => a.localeCompare(b));
}

export async function requestTokenDanceChat(
  apiKey: string,
  model: string,
  messages: TokenDanceMessage[],
  signal: AbortSignal,
): Promise<string> {
  const response = await fetch(TOKENDANCE_CHAT_URL, {
    method: 'POST',
    cache: 'no-store',
    signal,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'X-App-URL': TOKENDANCE_APP_URL,
    },
    body: JSON.stringify({
      model,
      stream: false,
      messages: [
        { role: 'system', content: '你是研序科研工作助手。清晰说明依据与不确定性，不编造文献、数据或结论。研究建议供研究者复核。' },
        ...messages,
      ],
    }),
  });
  const result = await response.json().catch(() => ({})) as {
    error?: { message?: string } | string;
    choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
  };
  if (!response.ok) {
    const errorMessage = typeof result.error === 'string' ? result.error : result.error?.message;
    throw new TokenDanceRequestError(
      errorMessage || `模型请求失败（HTTP ${response.status}）。`,
      response.status,
      response.headers.get('TokenDance-Recovery-Action'),
    );
  }
  const content = result.choices?.[0]?.message?.content;
  if (typeof content === 'string' && content.trim()) return content;
  if (Array.isArray(content)) {
    const text = content.map((part) => part.text || '').join('').trim();
    if (text) return text;
  }
  throw new Error('模型没有返回文字内容，请更换模型或重试。');
}

