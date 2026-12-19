/** Restrict browser model calls to llama.cpp running on this computer. */
export function normalizeLocalModelBase(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error('本机服务地址格式不正确。');
  }

  const allowedHosts = new Set(['127.0.0.1', 'localhost', '[::1]']);
  if (
    url.protocol !== 'http:' ||
    !allowedHosts.has(url.hostname) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !/^\/v1\/?$/i.test(url.pathname)
  ) {
    throw new Error('为保护研究材料，只允许连接本机 http://127.0.0.1:端口/v1 服务。');
  }

  return url.toString().replace(/\/$/, '');
}
