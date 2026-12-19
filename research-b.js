(function () {
  "use strict";
  var APP_URL = "https://tokendance.space/apps/01MA782FZH7PN4K0DD5RVR7CE6";
  var GATEWAY = "https://tokendance.space/gateway/v1";
  var apiKey = null;
  var codeVerifier = null;
  var privateMap = Object.create(null);
  var privateOriginal = "";
  var privateMasked = "";
  var latestResults = Object.create(null);

  function $(id) { return document.getElementById(id); }
  function show(id, value) { var el = $(id); if (el) el.textContent = value; }
  function setStatus(id, value, cls) {
    var el = $(id); if (!el) return;
    el.textContent = value; el.className = "inline-note" + (cls ? " " + cls : "");
  }
  function switchTab(id) {
    document.querySelectorAll(".section").forEach(function (s) { s.classList.toggle("active", s.id === "tab-" + id); });
    document.querySelectorAll(".tab").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-tab") === id); });
  }
  function displayResult(scene, data) {
    latestResults[scene] = data;
    var id = scene === "compare" ? "lit-out" : scene === "private" ? "private-out" : "audit-out";
    show(id, JSON.stringify(data, null, 2));
    var button = document.getElementById("download-" + scene + "-result");
    if (!button) {
      button = document.createElement("button");
      button.id = "download-" + scene + "-result";
      button.type = "button";
      button.className = "result-download";
      button.textContent = "下载本次结果（JSON）";
      $(id).insertAdjacentElement("beforebegin", button);
      button.addEventListener("click", function () { downloadResult(scene); });
    }
    button.disabled = !data || data.ok === false;
  }
  function downloadResult(scene) {
    var data = latestResults[scene];
    if (!data || data.ok === false) return;
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url;
    a.download = "yanxu-" + scene + "-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function clearResult(scene) {
    latestResults[scene] = null;
    var button = document.getElementById("download-" + scene + "-result");
    if (button) button.disabled = true;
  }
  async function apiJson(url, options) {
    var res = await fetch(url, options || {}), body = await res.text(), data;
    try { data = JSON.parse(body); } catch (_) { data = { ok: false, error: "服务返回了无法读取的内容（HTTP " + res.status + ")" }; }
    if (!res.ok) data.ok = false;
    return data;
  }
  async function runCompare(offline) {
    clearResult("compare");
    var files = Array.from(($("lit-files") || {}).files || []);
    var pasted = ($("lit-text").value || "").trim();
    if (!files.length && !pasted) { show("lit-out", "请先选择文献文件或粘贴需要整理的文本。"); return; }
    show("lit-out", "正在读取文献并核对引用…");
    try {
      var data;
      if (files.length) {
        var fd = new FormData(); files.forEach(function (f) { fd.append("files", f, f.name); });
        if (pasted) fd.append("text", pasted);
        fd.append("offline", offline ? "true" : "false");
        data = await apiJson("/api/research-b/run/compare", { method: "POST", body: fd });
      } else {
        data = await apiJson("/api/research-b/run/compare", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ docs: [{ filename: "pasted-research-text.md", content: pasted }], offline: !!offline }),
        });
      }
      displayResult("compare", data);
    } catch (_) { displayResult("compare", { ok: false, error: "服务暂时无法连接，请稍后重试。" }); }
  }
  function escapeRegExp(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function maskPrivateText(text, customTerms) {
    var source = text, entries = [], counters = Object.create(null);
    function add(kind, value) {
      if (!value) return "";
      if (privateMap[value]) return privateMap[value];
      counters[kind] = (counters[kind] || 0) + 1;
      var token = "<<" + kind + "_" + String(counters[kind]).padStart(3, "0") + ">>";
      privateMap[value] = token; entries.push([value, token]); return token;
    }
    var rules = [
      ["EMAIL", /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi],
      ["ID", /\b\d{17}[\dXx]\b/g],
      ["PHONE", /(?<!\d)1[3-9]\d{9}(?!\d)/g],
      ["IP", /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g],
    ];
    rules.forEach(function (rule) { source = source.replace(rule[1], function (v) { return add(rule[0], v); }); });
    customTerms.filter(Boolean).sort(function (a, b) { return b.length - a.length; }).forEach(function (term) {
      source = source.replace(new RegExp(escapeRegExp(term), "gi"), function (v) { return add("CUSTOM", v); });
    });
    return { masked: source, entries: entries };
  }
  function findUnmasked(text, customTerms) {
    var checks = [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, /\b\d{17}[\dXx]\b/, /(?<!\d)1[3-9]\d{9}(?!\d)/, /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/];
    for (var i = 0; i < checks.length; i++) if (checks[i].test(text)) return true;
    return customTerms.some(function (term) { return term && new RegExp(escapeRegExp(term), "i").test(text); });
  }
  function restoreLocally(masked) {
    var out = masked;
    Object.keys(privateMap).forEach(function (original) { out = out.split(privateMap[original]).join(original); });
    return out;
  }
  async function runPrivate() {
    clearResult("private");
    var text = ($("private-text").value || "").trim();
    if (!text) { show("private-out", "请先填写研究文本。"); return; }
    var terms = ($("private-terms").value || "").split(/[,，\n]/).map(function (s) { return s.trim(); }).filter(Boolean);
    var a, b;
    try { a = JSON.parse($("run-a").value); b = JSON.parse($("run-b").value); }
    catch (_) { show("private-out", "实验参数格式不正确，请检查 A、B 两栏的 JSON。"); return; }
    privateMap = Object.create(null); privateOriginal = text;
    var masked = maskPrivateText(text, terms);
    privateMasked = masked.masked;
    if (findUnmasked(masked.masked, terms)) {
      show("private-out", "自动检查仍发现可能的个人标识或自定义词。请补充自定义词，或在本机删除这些内容后再试。原文没有发送。");
      setStatus("privacy-status", "尚有未替换内容，未发送", "warn"); return;
    }
    show("private-out", "浏览器已替换 " + masked.entries.length + " 处内容。只发送脱敏文本…\n\n脱敏预览\n" + masked.masked);
    setStatus("privacy-status", "检查通过，服务只收到脱敏文本", "ok");
    var result;
    try { result = await apiJson("/api/research-b/run/private", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: masked.masked, run_a: a, run_b: b, custom_terms: [] }),
    }); } catch (_) { show("private-out", "科研服务暂时无法连接。原文仍只保留在当前页面，请稍后重试。"); return; }
    if (!result.ok) { show("private-out", JSON.stringify(result, null, 2)); return; }
    var view = {
      masked_text: masked.masked,
      local_replacements: masked.entries.map(function (pair) { return { placeholder: pair[1], local_only: true }; }),
      leak_audit: { checked_entities: masked.entries.length, leaked_count: 0, passed: true, scope: "browser-side pattern and custom-term check" },
      experiment_comparison: result.compare || result.compare_result || (result.data && result.data.compare) || result,
      note: "还原映射只保存在当前页面内存，未发送给科研服务。关闭或刷新页面后映射会清除。",
    };
    displayResult("private", view);
  }
  async function runAudit() {
    clearResult("audit");
    var text = ($("audit-text").value || "").trim();
    if (!text) { show("audit-out", "请先填写统计段落或表格转写。"); return; }
    show("audit-out", "正在执行规则核查…");
    try {
      var data = await apiJson("/api/research-b/run/audit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paper_text: text, draft_comment: $("audit-draft").value || "" }),
      });
      displayResult("audit", data);
    } catch (_) { displayResult("audit", { ok: false, error: "服务暂时无法连接，请稍后重试。" }); }
  }
  function base64url(bytes) {
    var binary = ""; bytes.forEach(function (b) { binary += String.fromCharCode(b); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  async function authorize() {
    if (!window.isSecureContext || !window.crypto || !window.crypto.subtle) {
      setStatus("oauth-status", "连接已禁用：本网站需启用 HTTPS 后才能安全授权。", "error"); return;
    }
    var bytes = new Uint8Array(32); window.crypto.getRandomValues(bytes);
    codeVerifier = base64url(bytes);
    var digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(codeVerifier));
    var challenge = base64url(new Uint8Array(digest));
    var q = new URLSearchParams({
      code_challenge: challenge, code_challenge_method: "S256",
      app_url: APP_URL, key_name: "研究工作台",
    });
    window.open("https://tokendance.space/auth?" + q.toString(), "_blank", "noopener,noreferrer");
    setStatus("oauth-status", "请在 TokenDance 确认授权，然后把页面显示的授权码粘贴到这里。", "warn");
  }
  async function exchangeCode() {
    if (!window.isSecureContext) { setStatus("oauth-status", "当前连接不安全，请切换到 HTTPS 后再授权。", "error"); return; }
    var code = ($("auth-code").value || "").trim();
    if (!code || !codeVerifier) { setStatus("oauth-status", "请先开始授权，并粘贴本次授权码。", "warn"); return; }
    setStatus("oauth-status", "正在完成授权…", "warn");
    try {
      var res = await fetch("https://tokendance.space/portal/api/v1/auth/keys", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code, code_verifier: codeVerifier, code_challenge_method: "S256" }),
      });
      var body = await res.json();
      if (!res.ok || !body.key) throw new Error(body.message || "授权码无效或已过期，请重新授权。");
      apiKey = body.key; codeVerifier = null; $("auth-code").value = "";
      setStatus("oauth-status", "已连接。Key 只保留在当前页面内存。", "ok");
      await loadModels();
    } catch (e) { setStatus("oauth-status", e.message || "授权失败，请重新开始。", "error"); }
  }
  async function loadModels() {
    if (!apiKey) return;
    try {
      var res = await fetch(GATEWAY + "/models", { headers: { Authorization: "Bearer " + apiKey, "X-App-URL": APP_URL } });
      var data = await res.json(), models = data.data || [], select = $("model-select");
      select.textContent = "";
      models.forEach(function (m) { var op = document.createElement("option"); op.value = m.id; op.textContent = m.name ? m.name + " (" + m.id + ")" : m.id; select.appendChild(op); });
      if (!models.length) { var op = document.createElement("option"); op.value = ""; op.textContent = "暂无可用模型"; select.appendChild(op); }
      setStatus("ai-status", models.length + " 个模型可用。模型请求会按 TokenDance 平台价格计费。", "ok");
    } catch (_) { setStatus("ai-status", "模型目录暂时无法读取，请检查连接后重试。", "warn"); }
  }
  function recoveryMessage(action, body) {
    if (action === "top_up_balance") return "TokenDance 余额不足。请到账户页面自行充值，到账后再重新发送。";
    if (action === "reauthorize_api_key") { apiKey = null; return "当前 API Key 已失效或被撤销。请重新授权。"; }
    if (action === "api_key_quota") return "当前 Key 的周期额度已用完。请等待额度刷新，或在 TokenDance 调整 Key 后重新授权。";
    return (body && (body.error && (body.error.message || body.error) || body.message)) || "模型请求失败，请检查模型选择、Key 状态和 TokenDance 服务状态。";
  }
  async function askAi() {
    if (!apiKey) { setStatus("ai-status", "请先连接 TokenDance。", "warn"); return; }
    var model = $("model-select").value, question = ($("ai-question").value || "").trim(), context = ($("ai-context").value || "").trim();
    if (!model || !question) { setStatus("ai-status", "请选择模型并填写研究问题。", "warn"); return; }
    show("ai-out", "正在请求模型…");
    try {
      var res = await fetch(GATEWAY + "/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey, "X-App-URL": APP_URL },
        body: JSON.stringify({ model: model, messages: [{ role: "user", content: question + (context ? "\n\n可用材料如下。请区分原文信息与推断，并指出不确定之处。\n" + context : "") }] }),
      });
      var body = await res.json();
      if (!res.ok) { var action = res.headers.get("TokenDance-Recovery-Action"); show("ai-out", recoveryMessage(action, body)); setStatus("ai-status", "请求未完成。", "warn"); return; }
      var msg = body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content;
      show("ai-out", typeof msg === "string" ? msg : JSON.stringify(msg || body, null, 2));
      setStatus("ai-status", "已收到模型回复。请核对引用与事实，并留意账户用量。", "ok");
    } catch (_) { show("ai-out", "暂时无法连接 TokenDance。请稍后重试。"); }
  }
  function checkService() {
    apiJson("/api/research-b/status").then(function (r) {
      if (r.ok) setStatus("service-status", "科研分析服务已连接。引用核验会按联网或离线状态分别标记。", "ok");
      else setStatus("service-status", "科研分析服务未连接，请稍后重试。", "warn");
    }).catch(function () { setStatus("service-status", "科研分析服务未连接。", "warn"); });
    var secure = window.isSecureContext && !!(window.crypto && window.crypto.subtle);
    var warning = $("oauth-warning");
    if (warning) {
      warning.textContent = secure
        ? "授权使用 PKCE S256。确认页面会在 TokenDance 打开，授权码只需复制回此处。"
        : "安全连接未就绪：当前网站使用 HTTP。为保护 API Key，TokenDance 授权在此页面已停用，需先为网站配置 HTTPS。";
      if (!secure) warning.className = "notice error";
    }
    var button = $("authorize-button"); if (button && !secure) button.disabled = true;
  }
  document.addEventListener("click", function (ev) {
    var el = ev.target.closest("[data-tab], [data-action]"); if (!el) return;
    var tab = el.getAttribute("data-tab"); if (tab) { switchTab(tab); return; }
    var act = el.getAttribute("data-action");
    if (act === "run-compare") runCompare(false);
    else if (act === "run-compare-offline") runCompare(true);
    else if (act === "run-private") runPrivate();
    else if (act === "restore-private") {
      if (!privateOriginal) show("private-out", "当前页面没有可还原的脱敏文本。刷新页面后需要重新运行脱敏。");
      else show("private-out", "本机还原预览\n\n" + restoreLocally(privateMasked) + "\n\n该内容仅显示在本机页面，没有发送给分析服务。");
    } else if (act === "run-audit") runAudit();
    else if (act === "authorize") authorize();
    else if (act === "exchange-code") exchangeCode();
    else if (act === "disconnect") { apiKey = null; codeVerifier = null; setStatus("oauth-status", "已断开，当前页面内存中的 Key 已清除。", ""); show("model-select", ""); }
    else if (act === "ask-ai") askAi();
  });
  document.addEventListener("DOMContentLoaded", checkService);
})();
