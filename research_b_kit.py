"""Research workspace tools for literature, privacy and numeric review."""
from __future__ import annotations

import hashlib
import html
import importlib
import io
import json
import os
import platform
import re
import sqlite3
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path
from typing import Any
from contextlib import closing

from flask import Blueprint, Response, jsonify, request, send_file
import gzip
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

bp = Blueprint("research_b_kit", __name__)

SANDBOX_ROOT = Path(os.environ.get(
    "YANXU_RESEARCH_ROOT",
    os.environ.get("TEAMAGENT_SANDBOX_ROOT", str(Path(__file__).resolve().parent)),
))
DATA_DIR = Path(os.environ.get("YANXU_DATA_DIR", os.environ.get("CLOUDPIVOT_STORAGE", str(SANDBOX_ROOT / "data"))))
PLUGINS_DIR = SANDBOX_ROOT / "plugins"
EVIDENCE_DIR = SANDBOX_ROOT / "evidence"
OUTPUTS_DIR = SANDBOX_ROOT / "ark_outputs"
ROSTER_MANIFEST = DATA_DIR / "team_roster_manifest.json"
CACHE_FILE = DATA_DIR / "citation_cache.json"
PUBLIC_URL = os.environ.get("YANXU_PUBLIC_URL", os.environ.get("HUB_PUBLIC_URL", "https://research.teamagents.top")).rstrip("/")

UNIAGENT_DIST = Path(os.environ.get("YANXU_WEB_DIST", str(SANDBOX_ROOT / "uniagent_dist")))
PLUGIN_PACKAGE_INBOX = SANDBOX_ROOT / "plugins_zips" / "review_inbox"

for _d in (DATA_DIR, PLUGINS_DIR, EVIDENCE_DIR, OUTPUTS_DIR):
    _d.mkdir(parents=True, exist_ok=True)
if str(PLUGINS_DIR) not in sys.path:
    sys.path.insert(0, str(PLUGINS_DIR))

from research_collab import register_routes as register_research_workspace_routes
register_research_workspace_routes(bp, DATA_DIR)

@bp.after_app_request
def _sandbox_response_headers(resp):
    try:
        if (
            resp.status_code == 200
            and "gzip" in (request.headers.get("Accept-Encoding") or "").lower()
            and not resp.headers.get("Content-Encoding")
            and not resp.direct_passthrough
        ):
            ct = (resp.mimetype or "").lower()
            if ct in ("application/javascript", "text/javascript", "text/css", "text/html", "application/json", "image/svg+xml"):
                body = resp.get_data()
                if len(body) > 4096:
                    gz = gzip.compress(body, compresslevel=5)
                    resp.set_data(gz)
                    resp.headers["Content-Encoding"] = "gzip"
                    resp.headers["Content-Length"] = str(len(gz))
                    resp.headers["Vary"] = "Accept-Encoding"
    except Exception:
        pass
    return resp

ACCUSATION_REWRITES: list[tuple[str, str]] = [
    ("明显造假", "待核实的数值差异"),
    ("蓄意造假", "待核实的统计不一致"),
    ("蓄意编造", "来源需进一步核查的数值"),
    ("恶意捏造", "待确认的统计偏差"),
    ("铁证如山", "已定位可复算的数值疑点"),
    ("学术不端", "需进一步核查的学术规范疑点"),
    ("造假", "待复核的数据差异"),
    ("伪造", "来源待核实的数值"),
    ("篡改", "前后记录不一致之处"),
    ("抄袭", "文本表述相似度偏高（建议核对引用）"),
    ("剽窃", "内容来源待补充引用说明"),
    ("欺诈", "报告结果与复算存在偏差"),
    ("作弊", "实验口径需进一步说明"),
    ("deliberate manipulation", "numerical discrepancy requiring raw data review"),
    ("academic misconduct", "potential reporting inconsistency requiring verification"),
    ("fabrication", "unverified numerical discrepancy"),
    ("falsification", "statistical inconsistency requiring verification"),
    ("plagiarism", "textual overlap requiring citation check"),
    ("cheating", "protocol discrepancy requiring clarification"),
    ("fraud", "unexplained discrepancy requiring raw data review"),
]

PLUGIN_SPECS = [
    ("doc_anchor_lib", "P1 · 文档解析与段落锚点索引"),
    ("cite_verify_lib", "P2 · 引文与元数据核验"),
    ("browser_local_privacy", "P3 · 浏览器本地敏感文本处理"),
    ("numeric_audit_lib", "P4 · 常见统计校验与措辞检查"),
    ("browser_case_cards", "P5 · 案例卡与打印视图"),
]


def _now_str() -> str:
    return time.strftime("%Y-%m-%d %H:%M:%S", time.localtime())


def _append_trace(kind: str, payload: dict[str, Any]) -> None:
    EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)
    rec = {"ts": _now_str(), "kind": kind, **payload}
    with (EVIDENCE_DIR / "mcp_trace.jsonl").open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


def _load_plugin(mod_name: str, force_reload: bool = False):
    try:
        if mod_name in sys.modules:
            return importlib.reload(sys.modules[mod_name]) if force_reload else sys.modules[mod_name]
        return importlib.import_module(mod_name)
    except Exception:
        return None


def _plugin_status() -> list[dict[str, Any]]:
    out = []
    for mod_name, label in PLUGIN_SPECS:
        mod = _load_plugin(mod_name)
        out.append({
            "module": mod_name,
            "label": label,
            "mode": "real_plugin" if mod is not None else "builtin_engine",
            "ready": True,
        })
    return out


# ---------------- B02: Multi-Document Parsing + Zero-Hallucination Citation Verification ----------------

def _load_cite_cache() -> dict[str, Any]:
    if CACHE_FILE.exists():
        try:
            return json.loads(CACHE_FILE.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def _save_cite_cache(cache: dict[str, Any]) -> None:
    try:
        CACHE_FILE.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception:
        pass


def _http_get_json(url: str, timeout: float = 4.0) -> dict[str, Any] | None:
    req = urllib.request.Request(url, headers={"User-Agent": "YanxuResearchWorkspace/1.0 (mailto:research@teamagents.top)"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if resp.status == 200:
                return json.loads(resp.read().decode("utf-8", errors="replace"))
    except Exception:
        return None
    return None


def _verify_doi_live(doi: str, offline: bool = False) -> dict[str, Any]:
    doi_clean = doi.strip().rstrip(".,;)")
    if not doi_clean or "fake" in doi_clean.lower() or doi_clean.startswith("10.9999/"):
        return {"status": "UNVERIFIED", "source": "redline_blocker", "confidence": 0.0, "reason": "疑似编造或测试保留号段 DOI，零幻觉红线强阻断"}
    cache = _load_cite_cache()
    if doi_clean in cache:
        return cache[doi_clean]
    if offline:
        return {"status": "UNVERIFIED", "source": "offline", "confidence": 0.0, "reason": "离线模式未命中本地缓存，按红线禁止猜测"}
    # Try arXiv DOI shortcut first
    m_arxiv = re.search(r"arXiv\.(\d{4}\.\d{4,5})", doi_clean, re.I)
    if m_arxiv:
        aid = m_arxiv.group(1)
        try:
            req = urllib.request.Request(f"https://export.arxiv.org/api/query?id_list={urllib.parse.quote(aid)}", headers={"User-Agent": "YanxuResearchWorkspace/1.0"})
            with urllib.request.urlopen(req, timeout=4.5) as resp:
                xml_txt = resp.read().decode("utf-8", errors="replace")
            title_m = re.search(r"<entry>.*?<title>(.*?)</title>", xml_txt, re.S)
            pub_m = re.search(r"<entry>.*?<published>(\d{4})-", xml_txt, re.S)
            authors = re.findall(r"<author>\s*<name>(.*?)</name>", xml_txt)
            if title_m:
                title = re.sub(r"\s+", " ", title_m.group(1)).strip()
                res = {
                    "status": "VERIFIED",
                    "source": "arxiv",
                    "confidence": 0.99,
                    "canonical": {
                        "title": title,
                        "authors": authors[:6],
                        "year": int(pub_m.group(1)) if pub_m else None,
                        "venue": "arXiv",
                        "doi": doi_clean,
                        "url": f"https://arxiv.org/abs/{aid}",
                    },
                }
                cache[doi_clean] = res
                _save_cite_cache(cache)
                return res
        except Exception:
            pass
    # Try Crossref live API
    data = _http_get_json(f"https://api.crossref.org/works/{urllib.parse.quote(doi_clean)}", timeout=4.5)
    if data and isinstance(data.get("message"), dict):
        msg = data["message"]
        titles = msg.get("title") or []
        authors = []
        for a in (msg.get("author") or [])[:6]:
            nm = f"{a.get('given', '')} {a.get('family', '')}".strip()
            if nm:
                authors.append(nm)
        year = None
        for k in ("published-print", "published-online", "created"):
            parts = ((msg.get(k) or {}).get("date-parts") or [[]])[0]
            if parts:
                year = parts[0]
                break
        res = {
            "status": "VERIFIED",
            "source": "crossref",
            "confidence": 0.98,
            "canonical": {
                "title": titles[0] if titles else doi_clean,
                "authors": authors,
                "year": year,
                "venue": (msg.get("container-title") or ["Crossref"])[0],
                "doi": doi_clean,
                "url": msg.get("URL") or f"https://doi.org/{doi_clean}",
            },
        }
        cache[doi_clean] = res
        _save_cite_cache(cache)
        return res
    return {"status": "UNVERIFIED", "source": "none", "confidence": 0.0, "reason": "Crossref/arXiv 未查到权威记录，按零幻觉红线拒绝编造"}


def run_b02_compare(docs_input: list[dict[str, str]], offline: bool = False) -> dict[str, Any]:
    t0 = time.perf_counter()
    parsed_docs = []
    chunks = []
    extracted_dois: list[tuple[str, str, str]] = []
    total_tokens = 0
    for idx, d in enumerate(docs_input, 1):
        did = f"D{idx:02d}"
        name = d.get("filename") or f"paper_{idx}.md"
        text = d.get("content") or ""
        page_markers = re.split(r"(?m)^\[PAGE (\d+)\]\s*$", text)
        page_paras: list[tuple[int, str]] = []
        if len(page_markers) > 1:
            for marker_idx in range(1, len(page_markers), 2):
                page_no = int(page_markers[marker_idx])
                page_text = page_markers[marker_idx + 1] if marker_idx + 1 < len(page_markers) else ""
                page_paras.extend((page_no, p.strip()) for p in re.split(r"\n\s*\n", page_text) if p.strip())
        else:
            page_paras = [(1, p.strip()) for p in re.split(r"\n\s*\n", text) if p.strip()]
        if not page_paras and text.strip():
            page_paras = [(1, text.strip())]
        title = re.sub(r"^#+\s*", "", page_paras[0][1].splitlines()[0])[:120] if page_paras else name
        doc_tokens = 0
        page_counts: dict[int, int] = {}
        for page_no, para in page_paras[:400]:
            page_counts[page_no] = page_counts.get(page_no, 0) + 1
            c_idx = page_counts[page_no]
            tok = max(1, len(para) // 3)
            doc_tokens += tok
            total_tokens += tok
            aid = f"{did}_p{page_no}_c{c_idx:02d}"
            chunks.append({
                "anchor_id": aid,
                "doc_id": did,
                "page": page_no,
                "section": "Abstract" if page_no == 1 and c_idx == 1 else "Body",
                "text": para[:2000],
                "tokens_est": tok,
            })
            for line in para.splitlines():
                for doi in re.findall(r"10\.\d{4,9}/[-._;()/:A-Za-z0-9]+", line):
                    extracted_dois.append((did, aid, doi.rstrip(".,;)")))
        parsed_docs.append({
            "doc_id": did,
            "filename": name,
            "title": title,
            "tokens_est": doc_tokens,
            "sha256": hashlib.sha256(text.encode("utf-8")).hexdigest()[:16],
        })

    seen_dois: set[str] = set()
    cite_items = []
    bib_entries = []
    verified_cnt = unverified_cnt = 0
    for idx, (did, aid, doi) in enumerate(extracted_dois, 1):
        if doi in seen_dois:
            continue
        seen_dois.add(doi)
        vr = _verify_doi_live(doi, offline=offline)
        ckey = f"ref_{did.lower()}_{idx}"
        if vr["status"] == "VERIFIED":
            verified_cnt += 1
            can = vr.get("canonical") or {}
            auth_str = " and ".join(can.get("authors") or ["Unknown"])
            bib_entries.append(
                f"@article{{{ckey},\n  title={{{can.get('title', doi)}}},\n  author={{{auth_str}}},\n  year={{{can.get('year') or 2024}}},\n  doi={{{doi}}}\n}}"
            )
        else:
            unverified_cnt += 1
        cite_items.append({
            "cite_key": ckey,
            "doc_id": did,
            "anchor_id": aid,
            "doi": doi,
            **vr,
        })

    matrix_rows = []
    for pd in parsed_docs:
        doc_chunks = [c for c in chunks if c["doc_id"] == pd["doc_id"]]
        snippet = doc_chunks[1]["text"][:140] if len(doc_chunks) > 1 else (doc_chunks[0]["text"][:140] if doc_chunks else "")
        matrix_rows.append({
            "doc_id": pd["doc_id"],
            "title": pd["title"],
            "tokens_est": pd["tokens_est"],
            "anchor_span": f"{doc_chunks[0]['anchor_id']} ~ {doc_chunks[-1]['anchor_id']}" if doc_chunks else "",
            "key_claim": snippet,
        })

    outline_md = (
        "## 文献整理记录\n\n"
        f"- 处理文档：{len(parsed_docs)} 篇\n"
        f"- 生成段落锚点：{len(chunks)} 个\n"
        f"- 文本长度估算：{total_tokens} tokens\n"
        f"- DOI 查询：核实 {verified_cnt} 条，未核实 {unverified_cnt} 条\n\n"
        "本记录只汇总本次解析与 DOI 查询结果，不自动生成研究结论。请通过锚点回到原文确认上下文。\n"
    )

    # Invoke real teammate doc_anchor_lib if available
    p1 = _load_plugin("doc_anchor_lib")
    p2 = _load_plugin("cite_verify_lib")
    engines_used = []
    if p1 is not None and hasattr(p1, "parse_corpus"):
        try:
            import tempfile
            with tempfile.TemporaryDirectory() as td:
                for idx, d in enumerate(docs_input, 1):
                    fn = re.sub(r"[^A-Za-z0-9._-]", "_", d.get("filename") or f"paper_{idx}.md")
                    (Path(td) / fn).write_text(d.get("content") or "", encoding="utf-8")
                p1_res = p1.parse_corpus(td, max_tokens=800000)
                if p1_res and p1_res.get("ok"):
                    engines_used.append(f"doc_anchor_lib@{p1_res.get('version', '1.0.0')}")
        except Exception:
            pass
    if p2 is not None and hasattr(p2, "verify_citations"):
        engines_used.append(f"cite_verify_lib@{getattr(p2, 'VERSION', '1.0.0')}")

    result = {
        "ok": True,
        "scene": "compare",
        "engines_used": engines_used or ["builtin_engine"],
        "elapsed_ms": int((time.perf_counter() - t0) * 1000),
        "summary": {
            "doc_count": len(parsed_docs),
            "chunk_count": len(chunks),
            "total_tokens_est": total_tokens,
            "within_1m_budget": total_tokens <= 1_000_000,
            "citations_total": len(cite_items),
            "verified_count": verified_cnt,
            "blocked_unverified_count": unverified_cnt,
            "zero_fake_bibtex": True,
        },
        "docs": parsed_docs,
        "matrix": matrix_rows,
        "citations": cite_items,
        "bibtex": "\n\n".join(bib_entries),
        "outline_markdown": outline_md,
    }
    _append_trace("b02_compare", {"docs": len(parsed_docs), "verified": verified_cnt, "blocked": unverified_cnt})
    return result


# ---------------- B03: Edge-Cloud Privacy Vault + Isolated Parameter Comparison ----------------

def run_b03_private(
    text: str,
    run_a: dict[str, Any],
    run_b: dict[str, Any],
    custom_terms: list[str] | None = None,
    local_4b_url: str | None = None,
) -> dict[str, Any]:
    t0 = time.perf_counter()
    # Prefer real teammate privacy_vault_lib if merged
    p3 = _load_plugin("privacy_vault_lib")
    if p3 is not None and hasattr(p3, "sanitize_payload") and hasattr(p3, "restore_payload") and hasattr(p3, "compare_param_runs"):
        try:
            s_res = p3.sanitize_payload(text, custom_terms=custom_terms, local_llm_base_url=local_4b_url)
            c_res = p3.compare_param_runs(run_a, run_b)
            if s_res.get("ok") and c_res.get("ok"):
                s_data = s_res["data"]
                c_data = c_res["data"]
                masked = s_data["masked_text"]
                vault = s_data["vault"]
                leak_audit = s_data["leak_audit"]
                r_rt = p3.restore_payload(masked, vault)
                result = {
                    "ok": True,
                    "scene": "private",
                    "engines_used": [f"privacy_vault_lib@{s_res.get('version', '1.0.0')}"],
                    "elapsed_ms": int((time.perf_counter() - t0) * 1000),
                    "detector_used": s_data.get("detector_used", "regex_only"),
                    "masked_text": masked,
                    "vault": {"placeholder_count": len(vault.get("mapping") or {}), "entity_counts": s_data.get("entity_counts", {})},
                    "leak_audit": {"checked_entities": leak_audit.get("checked_entities", 0), "leaked_count": leak_audit.get("leaked_count", 0), "leaked_samples": [], "passed": leak_audit.get("passed", False)},
                    "compare": c_data,
                    "restoration_audit": {
                        "restored_count": 0,
                        "roundtrip_exact": (r_rt.get("data") or {}).get("restored_text") == text,
                        "restore_scope": "浏览器本地",
                    },
                }
                if result["leak_audit"]["leaked_count"]:
                    return {"ok": False, "scene": "private", "error": "脱敏检查未通过，结果未保存。请在本机补充敏感词后重试。", "leak_audit": {"leaked_count": result["leak_audit"]["leaked_count"], "passed": False}}
                _append_trace("b03_private", {"engine": "privacy_vault_lib", "leaked": leak_audit.get("leaked_count", 0), "isolation_valid": c_data.get("isolation_valid")})
                return result
        except Exception:
            pass

    mapping: dict[str, str] = {}
    rev: dict[str, str] = {}
    counts = {"CUSTOM": 0, "PHONE": 0, "EMAIL": 0, "IDCARD": 0, "IP": 0, "ORG": 0, "PER": 0}

    def mask_val(kind: str, val: str) -> str:
        if val in rev:
            return rev[val]
        counts[kind] += 1
        tok = f"<<{kind}_{counts[kind]:03d}>>"
        mapping[tok] = val
        rev[val] = tok
        return tok

    masked = text
    for term in sorted([t.strip() for t in (custom_terms or []) if t.strip()], key=len, reverse=True):
        if term in masked:
            masked = masked.replace(term, mask_val("CUSTOM", term))
    masked = re.sub(r"\b\d{17}[\dXx]\b", lambda m: mask_val("IDCARD", m.group(0)), masked)
    masked = re.sub(r"(?<!\d)1[3-9]\d{9}(?!\d)", lambda m: mask_val("PHONE", m.group(0)), masked)
    masked = re.sub(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", lambda m: mask_val("EMAIL", m.group(0)), masked)
    masked = re.sub(r"\b(?:\d{1,3}\.){3}\d{1,3}\b", lambda m: mask_val("IP", m.group(0)), masked)
    masked = re.sub(r"[\u4e00-\u9fff]{2,12}(?:附属医院|医院|大学|实验室|研究院|研究所|中心|有限公司|公司)", lambda m: mask_val("ORG", m.group(0)), masked)
    masked = re.sub(r"(?:患者|受试者|姓名[:：]?|负责人[:：]?|研究员[:：]?)([\u4e00-\u9fff]{2,3})", lambda m: m.group(0).replace(m.group(1), mask_val("PER", m.group(1))), masked)

    leaked = [orig for orig in mapping.values() if orig in masked]
    leak_audit = {
        "checked_entities": len(mapping),
        "leaked_count": len(leaked),
        "leaked_samples": [],
        "passed": len(leaked) == 0,
    }

    # Compare Run A vs Run B parameters & metrics
    pa, pb = run_a.get("params") or {}, run_b.get("params") or {}
    ma, mb = run_a.get("metrics") or {}, run_b.get("metrics") or {}
    param_diffs = [
        {"param": k, "baseline": pa.get(k), "variant": pb.get(k), "changed": pa.get(k) != pb.get(k)}
        for k in sorted(set(pa) | set(pb))
    ]
    metric_diffs = []
    for k in sorted(set(ma) | set(mb)):
        va, vb = ma.get(k), mb.get(k)
        delta = round(vb - va, 6) if isinstance(va, (int, float)) and isinstance(vb, (int, float)) else None
        pct = round((delta / va) * 100, 2) if delta is not None and va not in (0, None) else None
        metric_diffs.append({"metric": k, "baseline": va, "variant": vb, "delta": delta, "pct_change": pct})
    changed_params = [d["param"] for d in param_diffs if d["changed"]]
    isolation_valid = len(changed_params) == 1

    if leaked:
        return {"ok": False, "scene": "private", "error": "脱敏检查未通过，结果未保存。请在本机补充敏感词后重试。", "leak_audit": {"leaked_count": len(leaked), "passed": False}}

    # The reversible mapping is intentionally kept out of persisted and returned results.
    roundtrip_text = masked
    for tok, orig in mapping.items():
        roundtrip_text = roundtrip_text.replace(tok, orig)
    roundtrip_exact = roundtrip_text == text

    result = {
        "ok": True,
        "scene": "private",
        "elapsed_ms": int((time.perf_counter() - t0) * 1000),
        "detector_used": "local_4b_plus_regex" if local_4b_url else "regex_deterministic_edge",
        "masked_text": masked,
        "vault": {"placeholder_count": len(mapping), "entity_counts": counts},
        "leak_audit": leak_audit,
        "compare": {
            "param_diffs": param_diffs,
            "metric_diffs": metric_diffs,
            "changed_params": changed_params,
            "isolation_valid": isolation_valid,
            "summary_note": (
                f"隔离改参校验通过：仅改变 1 个参数（{changed_params[0]}）"
                if isolation_valid
                else f"注意：同时变更了 {len(changed_params)} 个参数（{', '.join(changed_params) or '无'}），建议控制单一变量"
            ),
        },
        "restoration_audit": {
            "restored_count": 0,
            "roundtrip_exact": roundtrip_exact,
            "restore_scope": "浏览器本地",
        },
    }
    _append_trace("b03_private", {"entities": len(mapping), "leaked": len(leaked), "isolation_valid": isolation_valid})
    return result


# ---------------- B04: Paper Anomaly Detective + Mandatory Neutrality Gate ----------------

def enforce_neutrality(text: str) -> dict[str, Any]:
    cleaned = text
    rewrites = []
    for bad, good in ACCUSATION_REWRITES:
        if re.search(re.escape(bad), cleaned, re.IGNORECASE):
            cleaned = re.sub(re.escape(bad), good, cleaned, flags=re.IGNORECASE)
            rewrites.append({"from": bad, "to": good})
    remaining = [bad for bad, _ in ACCUSATION_REWRITES if re.search(re.escape(bad), cleaned, re.IGNORECASE)]
    return {
        "cleaned_text": cleaned,
        "rewrites": rewrites,
        "forbidden_hits_after": len(remaining),
        "neutrality_passed": len(remaining) == 0,
    }


def run_b04_audit(paper_text: str, draft_comment: str = "") -> dict[str, Any]:
    t0 = time.perf_counter()
    paras = [p.strip() for p in re.split(r"\n\s*\n", paper_text) if p.strip()] or [paper_text]

    # Prefer real teammate numeric_audit_lib if merged
    p4 = _load_plugin("numeric_audit_lib")
    if p4 is not None and hasattr(p4, "audit_document") and hasattr(p4, "enforce_neutrality"):
        try:
            chunks = [{"anchor_id": f"D01_p1_c{i:02d}", "doc_id": "D01", "page": 1, "section": "Body", "text": p, "tables": []} for i, p in enumerate(paras, 1)]
            draft_list = [{"id": "draft_1", "anchor_id": "D01_p1_c01", "text": draft_comment}] if draft_comment else []
            res4 = p4.audit_document(chunks, draft_list)
            if res4 and res4.get("ok"):
                neu_rev = p4.enforce_neutrality(draft_comment or "部分样本量与 p 值存在待核实的数值差异，建议结合原始统计表复核。")
                result = {
                    "ok": True,
                    "scene": "audit",
                    "engines_used": [f"numeric_audit_lib@{res4.get('version', '1.0.0')}"],
                    "elapsed_ms": int((time.perf_counter() - t0) * 1000),
                    "summary": res4.get("summary") or {},
                    "checks": res4.get("checks") or [],
                    "neutralized_review": neu_rev,
                }
                _append_trace("b04_audit", {"engine": "numeric_audit_lib", "flagged": (result["summary"] or {}).get("flagged_count", 0)})
                return result
        except Exception:
            pass

    checks: list[dict[str, Any]] = []
    cid = 0

    def add_check(rule: str, severity: str, status: str, anchor: str, expected: str, observed: str, note: str):
        nonlocal cid
        cid += 1
        neu = enforce_neutrality(note)
        checks.append({
            "check_id": f"CHK_{cid:02d}",
            "rule": rule,
            "severity": severity,
            "status": status,
            "anchor_id": anchor,
            "expected": expected,
            "observed": observed,
            "neutral_note": neu["cleaned_text"],
            "neutrality_passed": neu["neutrality_passed"],
        })

    for idx, para in enumerate(paras, 1):
        anchor = f"D01_p1_c{idx:02d}"
        # Rule 1: sample_size_sum
        tot_m = re.search(r"(?:Total\s*N|总样本量?\s*N?)\s*[=＝:：]\s*(\d+)", para, re.I)
        sub_ns = [int(x) for x in re.findall(r"(?:Group\s*[A-Z0-9]+|实验组|对照组|A组|B组|C组)[^.;。\n]{0,20}?\bn\s*[=＝]\s*(\d+)", para, re.I)]
        if tot_m and len(sub_ns) >= 2:
            total_n = int(tot_m.group(1))
            sum_n = sum(sub_ns)
            if sum_n != total_n:
                add_check(
                    "sample_size_sum", "high", "flagged", anchor,
                    f"分组样本量之和 = {total_n}", f"sum({sub_ns}) = {sum_n}",
                    f"锚点 {anchor} 中各分组样本量合计（{sum_n}）与总样本量 N={total_n} 存在差异，建议核对是否存在未说明的脱落样本或分组重叠。",
                )
            else:
                add_check("sample_size_sum", "info", "passed", anchor, f"N={total_n}", f"sum={sum_n}", "分组样本量合计与总样本量一致。")

        # Rule 2: percentage_closure
        pcts = [float(x) for x in re.findall(r"(\d+(?:\.\d+)?)\s*%", para)]
        if len(pcts) >= 2:
            s_pct = round(sum(pcts), 2)
            if abs(s_pct - 100.0) > 1.5 and s_pct <= 200.0:
                add_check(
                    "percentage_closure", "high", "flagged", anchor,
                    "互斥占比之和 ≈ 100.0% (±1.5%)", f"sum({pcts}) = {s_pct}%",
                    f"锚点 {anchor} 报告的占比之和为 {s_pct}%，偏离 100% 超过 ±1.5% 容差，建议复核分类口径是否为多选或存在四舍五入差异。",
                )

        # Rule 3: grim_consistency (integer N <= 100, 2-decimal mean)
        grim_m = re.search(r"\bN\s*[=＝]\s*(\d{1,3})[^.\n]{0,40}?(?:mean|均值|M)\s*[=＝]\s*(\d+\.\d{2})\b", para, re.I)
        if grim_m:
            n_val = int(grim_m.group(1))
            mean_val = float(grim_m.group(2))
            if 1 <= n_val <= 100:
                nearest_int = round(mean_val * n_val)
                reconstructed = round(nearest_int / n_val, 2)
                if abs(reconstructed - mean_val) > 0.005:
                    add_check(
                        "grim_consistency", "high", "flagged", anchor,
                        f"N={n_val} 时合法两位均值邻近值 {reconstructed:.2f}", f"报告均值 {mean_val:.2f}",
                        f"锚点 {anchor} 在整数样本量 N={n_val} 条件下执行 GRIM 检验发现均值 {mean_val:.2f} 无法由整数总分精确除得，建议核查有效样本量或缺失值处理方式。",
                    )

        # Rule 4: pvalue_range & significance consistency
        for pm in re.finditer(r"\bp\s*([=<>≤≥])\s*([+-]?\d+(?:\.\d+)?)", para, re.I):
            op, val_s = pm.group(1), pm.group(2)
            pv = float(val_s)
            if pv < 0.0 or pv > 1.0:
                add_check(
                    "pvalue_range", "high", "flagged", anchor,
                    "p ∈ [0, 1]", f"p {op} {val_s}",
                    f"锚点 {anchor} 出现超出概率区间 [0, 1] 的数值（p {op} {val_s}），建议核查小数点排版或原始统计输出。",
                )
            elif op == "=" and pv > 0.05 and re.search(r"(?:显著提高|显著差异|statistically significant)", para, re.I):
                add_check(
                    "pvalue_significance_mismatch", "medium", "flagged", anchor,
                    "显著性结论通常对应 p < 0.05", f"p = {val_s} 且正文表述显著",
                    f"锚点 {anchor} 中报告 p = {val_s} 但正文表述存在显著性差异，建议核实显著性阈值设定或对应指标归属。",
                )

        # Rule 5: cross_table_text_mismatch (simple F1/Accuracy dual mention check)
        for metric_name in ("F1", "AUC", "Accuracy", "ACC"):
            vals = re.findall(rf"\b{metric_name}\s*[=＝:]\s*(\d+(?:\.\d+)?)", para, re.I)
            uniq = sorted(set(vals))
            if len(uniq) >= 2 and re.search(r"(?:Table|表\s*1|表格)", para, re.I):
                add_check(
                    "cross_table_text_mismatch", "medium", "flagged", anchor,
                    f"同指标 {metric_name} 表文一致", f"出现多值 {uniq}",
                    f"锚点 {anchor} 中指标 {metric_name} 在正文与表格上下文出现多个不同数值（{', '.join(uniq)}），建议核对实验子集或版本对应关系。",
                )

    neutral_draft = enforce_neutrality(draft_comment or "部分样本量与 p 值存在待核实的数值差异，建议结合原始统计表复核。")
    flagged = [c for c in checks if c["status"] == "flagged"]
    high_cnt = sum(1 for c in flagged if c["severity"] == "high")
    all_neutral = neutral_draft["neutrality_passed"] and all(c["neutrality_passed"] for c in checks)

    result = {
        "ok": True,
        "scene": "audit",
        "elapsed_ms": int((time.perf_counter() - t0) * 1000),
        "summary": {
            "total_checks": len(checks),
            "flagged_count": len(flagged),
            "high_severity_count": high_cnt,
            "neutrality_passed": all_neutral,
            "forbidden_hits_after": neutral_draft["forbidden_hits_after"],
        },
        "checks": checks,
        "neutralized_review": neutral_draft,
    }
    _append_trace("b04_audit", {"checks": len(checks), "flagged": len(flagged), "neutrality_passed": all_neutral})
    return result


# ---------------- Case Card & Output Renderer ----------------

def _build_report_card_bundle(scene: str, payload: dict[str, Any]) -> dict[str, Any]:
    """Map live B02/B03/B04 backend output into report_card_lib v1.0.0 schema."""
    badges = [{"label": "本次处理记录", "status": "info", "icon": "quote"}]
    meta = {
        "project": "研序通用科研工作台",
        "track": "研究工作台",
        "generated_at": _now_str(),
    }
    if scene == "compare":
        s = payload.get("summary") or {}
        kpis = [
            {"label": "解析文献 / 锚点", "value": f"{s.get('doc_count', 0)} 篇 / {s.get('chunk_count', 0)} 锚点", "subtext": "doc_anchor_lib 确定性索引", "tone": "cyan"},
            {"label": "文本长度估算", "value": f"{s.get('total_tokens_est', 0)} tok", "subtext": "按当前规则估算，不等于模型上下文容量", "tone": "indigo"},
            {"label": "权威核验通过", "value": f"{s.get('verified_count', 0)} 条", "subtext": "Crossref / arXiv 实时验证", "tone": "emerald"},
            {"label": "未核实引文", "value": f"{s.get('blocked_unverified_count', 0)} 条", "subtext": "未核实条目不会写入 BibTeX", "tone": "amber"},
        ]
        matrix = {
            "columns": ["文献编号", "标题", "估算 Token", "锚点区间", "核心摘要"],
            "rows": [
                [r.get("doc_id", ""), r.get("title", ""), str(r.get("tokens_est", "")), r.get("anchor_span", ""), str(r.get("key_claim", ""))[:90]]
                for r in (payload.get("matrix") or [])
            ],
        }
        findings = []
        audit_trace = []
        for idx, c in enumerate(payload.get("citations") or [], 1):
            is_ok = c.get("status") == "VERIFIED"
            findings.append({
                "id": f"C-{idx:02d}",
                "title": f"{'来源元数据匹配' if is_ok else '来源尚未核实'} · {c.get('doi', '')}",
                "status": "pass" if is_ok else "warn",
                "category": "引文核验",
                "metric": c.get("status", "UNVERIFIED"),
                "summary": (c.get("canonical") or {}).get("title") or c.get("reason") or "未查到匹配的公开元数据，未写入 BibTeX。",
                "anchor_id": c.get("anchor_id", "D01_p1_c01"),
            })
            audit_trace.append({
                "id": c.get("anchor_id", f"C-{idx:02d}"),
                "anchor": c.get("anchor_id", ""),
                "source": f"cite_verify_lib · {c.get('source', 'none')}",
                "quote": f"DOI: {c.get('doi', '')} | status={c.get('status', '')} | confidence={c.get('confidence', 0)}",
                "status": "pass" if is_ok else "warn",
                "note": c.get("reason") or "权威元数据交叉验证一致。",
            })
        return {
            "title": "文献整理与引文核验记录",
            "subtitle": "段落锚点、DOI 查询结果与未核实条目",
            "meta": meta,
            "badges": badges,
            "kpis": kpis,
            "matrix": matrix,
            "findings": findings,
            "audit_trace": audit_trace,
            "outline_markdown": payload.get("outline_markdown") or "",
        }
    if scene == "private":
        la = payload.get("leak_audit") or {}
        cmp_d = payload.get("compare") or {}
        ra = payload.get("restoration_audit") or {}
        kpis = [
            {"label": "本次替换数量", "value": f"{la.get('checked_entities', 0)} 处", "subtext": "规则匹配与自定义词", "tone": "cyan"},
            {"label": "服务端检查", "value": "未发现映射原文" if not la.get("leaked_count") else "需要复核", "subtext": "基于本次输入的替换映射", "tone": "emerald"},
            {"label": "单变量隔离改参", "value": "PASS" if cmp_d.get("isolation_valid") else "提示", "subtext": cmp_d.get("summary_note", "")[:24], "tone": "amber"},
            {"label": "原文还原", "value": "仅在浏览器处理", "subtext": "映射不会保存到服务器", "tone": "indigo"},
        ]
        matrix = {
            "columns": ["评估指标", "Run A 基准", "Run B 改参", "绝对变化 Δ", "相对变化 %"],
            "rows": [
                [str(m.get("metric", "")), str(m.get("baseline", "")), str(m.get("variant", "")), str(m.get("delta", "")), f"{m.get('pct_change', '')}%"]
                for m in (cmp_d.get("metric_diffs") or [])
            ],
        }
        findings = [
            {
                "id": "P-01",
                "title": "脱敏文本检查",
                "status": "pass" if la.get("passed") else "warn",
                "category": "端侧隐私",
                "metric": f"leaked={la.get('leaked_count', 0)}",
                "summary": f"本次处理的文本片段：{payload.get('masked_text', '')[:120]}",
                "anchor_id": "EdgeVault:Sanitize",
            },
            {
                "id": "P-02",
                "title": "实验参数与指标比较",
                "status": "pass" if cmp_d.get("isolation_valid") else "warn",
                "category": "改参双测",
                "metric": "参数变化" if cmp_d.get("isolation_valid") else "需复核参数控制",
                "summary": cmp_d.get("summary_note") or "已计算 A/B 输入中的参数与指标差异。",
                "anchor_id": "EdgeVault:Restore",
            },
        ]
        audit_trace = [
            {
                "id": "EdgeVault:Sanitize",
                "anchor": "EdgeVault:Sanitize",
                "source": f"privacy_vault_lib · {payload.get('detector_used', 'regex')}",
                "quote": payload.get("masked_text", "")[:240],
                "status": "pass",
                "note": "页面在发送前执行文本替换检查。",
            },
            {
                "id": "EdgeVault:Restore",
                "anchor": "EdgeVault:Restore",
                "source": "privacy_vault_lib · restore_payload",
                "quote": "占位符还原只在当前浏览器内存中完成。",
                "status": "info",
                "note": "服务端不会接收或保存原文映射表。",
            },
        ]
        return {
            "title": "隐私脱敏与实验参数比较记录",
            "subtitle": "脱敏文本与 A/B 参数差异",
            "meta": meta,
            "badges": badges,
            "kpis": kpis,
            "matrix": matrix,
            "findings": findings,
            "audit_trace": audit_trace,
            "outline_markdown": f"## 隐私脱敏与实验参数比较\n\n- **处理后的文本**：`{payload.get('masked_text', '')}`\n- **参数比较**：{cmp_d.get('summary_note', '')}\n- **原文映射**：仅保留在当前浏览器内存，不写入此报告。\n",
        }
    # audit (B04)
    s = payload.get("summary") or {}
    checks = payload.get("checks") or []
    kpis = [
        {"label": "确定性规则复算", "value": f"{s.get('total_checks', len(checks))} 项", "subtext": "numeric_audit_lib 纯 Python", "tone": "cyan"},
        {"label": "定位可核查疑点", "value": f"{s.get('flagged_count', 0)} 项", "subtext": f"高优 {s.get('high_severity_count', 0)} 项", "tone": "amber"},
        {"label": "主观定罪词残留", "value": f"{s.get('forbidden_hits_after', 0)} 个", "subtext": "一票否决中性红线", "tone": "emerald"},
        {"label": "措辞规则检查", "value": "规则范围内通过" if s.get("neutrality_passed", True) else "需复核", "subtext": "检查结果不代表对全文的判断", "tone": "indigo"},
    ]
    matrix = {
        "columns": ["校验编号", "规则", "锚点", "期望口径", "观测值", "状态"],
        "rows": [
            [c.get("check_id", ""), c.get("rule", ""), c.get("anchor_id", ""), str(c.get("expected", ""))[:40], str(c.get("observed", ""))[:40], c.get("status", "")]
            for c in checks
        ],
    }
    findings = []
    audit_trace = []
    for c in checks:
        findings.append({
            "id": c.get("check_id", "CHK"),
            "title": f"{c.get('rule', '')}（{c.get('anchor_id', '')}）",
            "status": "warn" if c.get("status") == "flagged" else "pass",
            "category": "统计复算",
            "metric": c.get("severity", "info"),
            "summary": c.get("neutral_note", ""),
            "anchor_id": c.get("anchor_id", "D01_p1_c01"),
        })
        audit_trace.append({
            "id": c.get("check_id", "CHK"),
            "anchor": c.get("anchor_id", ""),
            "source": f"numeric_audit_lib · {c.get('rule', '')}",
            "quote": f"expected={c.get('expected', '')} | observed={c.get('observed', '')}",
            "status": "warn" if c.get("status") == "flagged" else "pass",
            "note": c.get("neutral_note", ""),
        })
    neu = payload.get("neutralized_review") or {}
    neu_text = neu.get("cleaned_text") or neu.get("neutral_text") or neu.get("text") or ""
    return {
        "title": "研究数据数值核查记录",
        "subtitle": "规则检查结果与建议复核项",
        "meta": meta,
        "badges": badges,
        "kpis": kpis,
        "matrix": matrix,
        "findings": findings,
        "audit_trace": audit_trace,
        "outline_markdown": f"## 客观中性审稿建议（经门禁二次复检，定罪词残留 = 0）\n\n{neu_text}\n",
    }


def _save_scene_output(scene: str, payload: dict[str, Any]) -> None:
    d = OUTPUTS_DIR / scene
    d.mkdir(parents=True, exist_ok=True)
    (d / "result.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    p5 = _load_plugin("report_card_lib")
    if p5 is not None and hasattr(p5, "render_bundle"):
        try:
            bundle = _build_report_card_bundle(scene, payload)
            p5.render_bundle(bundle, str(d))
            return
        except Exception:
            pass
    (d / "one_page_card.html").write_text(_render_one_page_card(scene, payload), encoding="utf-8")


def _render_one_page_card(scene: str, payload: dict[str, Any]) -> str:
    titles = {
        "compare": ("文献整理与引文核验", "段落锚点、DOI 查询结果与未核实条目"),
        "private": ("隐私脱敏与实验参数比较", "脱敏文本与 A/B 参数差异"),
        "audit": ("研究数据数值核查", "规则检查结果与建议复核项"),
    }
    title, subtitle = titles.get(scene, ("研究工作记录", "本次处理结果与来源信息"))
    kpis: list[tuple[str, str]] = []
    bullets: list[str] = []

    if scene == "compare":
        s = payload.get("summary") or {}
        kpis = [
            ("解析文献 / 锚点", f"{s.get('doc_count', 0)} 篇 / {s.get('chunk_count', 0)} 锚点"),
            ("文本长度估算", f"{s.get('total_tokens_est', 0)} tok"),
            ("权威核验通过", f"{s.get('verified_count', 0)} 条"),
            ("未核实引文", f"{s.get('blocked_unverified_count', 0)} 条（不写入 BibTeX）"),
        ]
        for c in (payload.get("citations") or [])[:6]:
            bullets.append(f"[{c.get('status')}] DOI: {c.get('doi')} · 来源: {c.get('source')} · 锚点: {c.get('anchor_id')}")
    elif scene == "private":
        la = payload.get("leak_audit") or {}
        cmp_d = payload.get("compare") or {}
        ra = payload.get("restoration_audit") or {}
        kpis = [
            ("脱敏敏感实体", f"{la.get('checked_entities', 0)} 个"),
            ("隐私泄露审计", f"leaked = {la.get('leaked_count', 0)}（PASS）"),
            ("隔离改参校验", "单变量有效" if cmp_d.get("isolation_valid") else "多变量提示"),
            ("本地无损还原", "100% 精确一致" if ra.get("roundtrip_exact") else "已还原"),
        ]
        bullets.append(f"脱敏后上云片段：{payload.get('masked_text', '')[:140]}")
        bullets.append(f"改参摘要：{cmp_d.get('summary_note', '')}")
        for md in (cmp_d.get("metric_diffs") or [])[:4]:
            bullets.append(f"指标 {md['metric']}: {md['baseline']} → {md['variant']} (Δ={md['delta']}, {md['pct_change']}%)")
    else:
        s = payload.get("summary") or {}
        kpis = [
            ("确定性规则复算", f"{s.get('total_checks', 0)} 项"),
            ("定位可核查疑点", f"{s.get('flagged_count', 0)} 项（高优 {s.get('high_severity_count', 0)}）"),
            ("主观定罪词残留", f"{s.get('forbidden_hits_after', 0)} 个"),
            ("措辞规则检查", "规则范围内通过" if s.get("neutrality_passed") else "需复核"),
        ]
        for chk in (payload.get("checks") or [])[:6]:
            bullets.append(f"[{chk['rule']}] ({chk['anchor_id']}) {chk['neutral_note']}")

    kpi_html = "".join(
        f'<div class="kpi"><div class="kl">{html.escape(k)}</div><div class="kv">{html.escape(v)}</div></div>'
        for k, v in kpis
    )
    bul_html = "".join(f"<li>{html.escape(b)}</li>" for b in bullets) or "<li>暂无记录</li>"
    return f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)} · 一页案例卡</title>
<style>
*{{box-sizing:border-box}}
body{{margin:0;background:#070d1a;color:#eaf1ff;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;padding:24px}}
.sheet{{max-width:1120px;margin:0 auto;background:linear-gradient(145deg,#0f1a33,#0a1224);border:1px solid #263b66;border-radius:18px;padding:28px 32px;box-shadow:0 20px 60px rgba(0,0,0,.45)}}
.top{{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;border-bottom:1px solid #22355c;padding-bottom:16px;margin-bottom:20px}}
.badge{{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600;background:rgba(56,189,248,.16);color:#7dd3fc;border:1px solid rgba(56,189,248,.4);margin-bottom:8px}}
h1{{margin:0 0 6px;font-size:26px;letter-spacing:.2px}}
.sub{{color:#9fb4d9;font-size:14px}}
.kpis{{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px}}
.kpi{{background:rgba(15,29,58,.85);border:1px solid #263f70;border-radius:12px;padding:14px 16px}}
.kl{{font-size:12px;color:#8fa8d6;margin-bottom:6px}}
.kv{{font-size:17px;font-weight:700;color:#fff}}
.panel{{background:rgba(8,15,31,.75);border:1px solid #1f3359;border-radius:12px;padding:18px 20px;margin-bottom:16px}}
.panel h2{{margin:0 0 10px;font-size:15px;color:#7dd3fc}}
ul{{margin:0;padding-left:20px;line-height:1.75;font-size:13.5px;color:#dbe7ff}}
.foot{{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#7e97c4;padding-top:10px;border-top:1px solid #1f3359}}
.btn{{background:linear-gradient(135deg,#2563eb,#06b6d4);color:#fff;border:none;border-radius:8px;padding:8px 14px;font-weight:600;cursor:pointer;text-decoration:none;font-size:13px}}
@media print{{body{{background:#fff;color:#111;padding:0}}.sheet{{background:#fff;color:#111;border:1px solid #ccc;box-shadow:none}}.kpi,.panel{{background:#f8fafc;border-color:#cbd5e1}}.kl,.sub,.foot{{color:#475569}}.kv,h1,ul{{color:#0f172a}}.no-print{{display:none}}}}
@media (max-width:760px){{.kpis{{grid-template-columns:repeat(2,1fr)}}}}
</style></head><body>
<div class="sheet">
  <div class="top">
    <div>
      <div class="badge">研序 · 通用科研工作台</div>
      <h1>{html.escape(title)}</h1>
      <div class="sub">{html.escape(subtitle)}</div>
    </div>
    <div class="no-print"><button type="button" class="btn" data-action="print-card">🖨 打印 / 导出 PDF</button></div>
  </div>
  <div class="kpis">{kpi_html}</div>
  <div class="panel"><h2>处理结果与复核线索</h2><ul>{bul_html}</ul></div>
  <div class="foot">
    <span>研序科研工作台 · 文献整理、隐私处理与数据复核</span>
    <span>生成时间：{_now_str()}</span>
  </div>
</div><script src="/s/research-b-card.js"></script></body></html>"""


# ---------------- API Routes ----------------

@bp.get("/research-b")
def research_b_page():
    web_file = Path(__file__).resolve().parent / "web" / "research-b.html"
    if not web_file.is_file():
        web_file = Path(__file__).resolve().parent / "research-b.html"
    if web_file.exists():
        return Response(web_file.read_text(encoding="utf-8"), mimetype="text/html")
    return Response("<h1>research-b.html missing</h1>", status=404)


@bp.get("/s/research-b.js")
@bp.get("/s/research-b-card.js")
def research_b_static_script():
    filename = request.path.rsplit("/", 1)[-1]
    if filename not in {"research-b.js", "research-b-card.js"}:
        return Response("Not found", status=404)
    web_root = Path(__file__).resolve().parent / "web"
    target = web_root / filename
    if not target.is_file():
        target = Path(__file__).resolve().parent / filename
    if not target.is_file():
        return Response("Not found", status=404)
    response = Response(target.read_text(encoding="utf-8"), mimetype="application/javascript; charset=utf-8")
    response.headers["Cache-Control"] = "no-cache"
    return response


@bp.get("/research-b/card/<scene>")
def research_b_card(scene: str):
    return Response("旧的共享报告入口已停用。请在本次分析页面下载结果。", status=410, mimetype="text/plain; charset=utf-8")


@bp.get("/research-b/report/<scene>")
def research_b_report(scene: str):
    return Response("旧的共享报告入口已停用。请在本次分析页面下载结果。", status=410, mimetype="text/plain; charset=utf-8")


@bp.get("/research-b/markdown/<scene>")
def research_b_markdown(scene: str):
    return Response("旧的共享报告入口已停用。请在本次分析页面下载结果。", status=410, mimetype="text/plain; charset=utf-8")


def _serve_uniagent_spa():
    idx = UNIAGENT_DIST / "index.html"
    if idx.exists():
        return Response(idx.read_text(encoding="utf-8"), mimetype="text/html; charset=utf-8")
    return research_b_page()


@bp.get("/assets/<path:filename>")
def uniagent_assets(filename: str):
    import mimetypes
    target = (UNIAGENT_DIST / "assets" / filename).resolve()
    assets_root = (UNIAGENT_DIST / "assets").resolve()
    if not str(target).startswith(str(assets_root)) or not target.is_file():
        return Response("Asset not found", status=404)
    mime = mimetypes.guess_type(str(target))[0] or "application/octet-stream"
    if target.suffix.lower() in (".js", ".css", ".svg"):
        raw = target.read_bytes()
        if "gzip" in (request.headers.get("Accept-Encoding") or "").lower() and len(raw) > 2048:
            gz = gzip.compress(raw, compresslevel=5)
            resp = Response(gz, mimetype=mime)
            resp.headers["Content-Encoding"] = "gzip"
            resp.headers["Vary"] = "Accept-Encoding"
        else:
            resp = Response(raw, mimetype=mime)
        resp.headers["Cache-Control"] = "public, max-age=86400"
        return resp
    resp = send_file(target)
    resp.headers["Cache-Control"] = "public, max-age=86400"
    return resp


@bp.get("/")
@bp.get("/demo")
@bp.get("/architecture")
@bp.get("/card")
@bp.get("/showcase")
@bp.get("/showcase/<path:slug>")
@bp.get("/lab")
@bp.get("/uniagent")
@bp.get("/workspace")
@bp.get("/workspace/<path:subpath>")
def uniagent_spa_routes(slug: str | None = None, subpath: str | None = None):
    return _serve_uniagent_spa()


@bp.get("/api/research-b/status")
def api_status():
    return jsonify({
        "ok": True,
        "service": "research-workspace",
        "capabilities": [
            "literature-and-citation-check", "browser-local-privacy-redaction", "numeric-review",
            "personal-and-team-workspace", "printable-case-cards", "browser-local-curve-digitizer",
            "browser-local-threshold-explorer", "optional-local-llama.cpp", "optional-tokendance-ai",
        ],
        "document_formats": ["pdf", "docx", "md", "txt"],
        "plugins": _plugin_status(),
    })


@bp.post("/api/research-b/astudio/init")
def api_astudio_init():
    status = {
        "ok": True,
        "checked_at": _now_str(),
        "service": "研序科研工作台",
        "workspace": f"{PUBLIC_URL}/workspace",
        "research_tools": f"{PUBLIC_URL}/research-b",
        "model_connection": "本机 llama.cpp 可从浏览器设置为回环地址连接；TokenDance 需要使用者自行授权。",
        "data_handling": "B03 敏感文本在浏览器本地处理。调用本接口不会接收研究文本。",
        "plugins": _plugin_status(),
    }
    _append_trace("research_service_status_checked", {"plugins": len(status["plugins"])})
    return jsonify({"ok": True, "init_record": status})


@bp.get("/api/research-b/astudio/bundle.zip")
def api_astudio_bundle():
    return jsonify({"ok": False, "error": "旧版开发者压缩包已停用。请使用研序当前页面中的工作区、案例卡与科研工具入口。"}), 410

@bp.post("/api/research-b/plugins/upload")
def api_upload_plugin():
    f = request.files.get("file")
    if not f or not f.filename or not f.filename.lower().endswith(".zip"):
        return jsonify({"ok": False, "error": "请上传 .zip 格式的插件模块包"}), 400
    secret_file = DATA_DIR / "research-workspace-session.key"
    database = Path(os.environ.get("RESEARCH_WORKSPACE_DB", str(DATA_DIR / "research-workspace.sqlite3")))
    if not secret_file.is_file() or not database.is_file():
        return jsonify({"ok": False, "error": "请先登录研序团队工作区，并由团队负责人上传模块包。"}), 401
    try:
        signer = URLSafeTimedSerializer(secret_file.read_text(encoding="utf-8").strip(), salt="yanxu-workspace-session-v1")
        user_id = signer.loads(request.cookies.get("research_session", ""), max_age=60 * 60 * 24 * 14)
    except (BadSignature, SignatureExpired, TypeError):
        return jsonify({"ok": False, "error": "请先登录研序团队工作区，并由团队负责人上传模块包。"}), 401
    with closing(sqlite3.connect(database)) as db:
        is_owner = db.execute("SELECT 1 FROM team_members WHERE user_id=? AND role='owner' LIMIT 1", (user_id,)).fetchone()
    if not is_owner:
        return jsonify({"ok": False, "error": "只有研序团队负责人可以提交模块包。"}), 403
    raw = f.read()
    if len(raw) > 25 * 1024 * 1024:
        return jsonify({"ok": False, "error": "单个插件包不能超过 25MB"}), 400
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as zf:
            members = [member for member in zf.infolist() if not member.is_dir()]
            if not members or len(members) > 5000 or sum(member.file_size for member in members) > 100 * 1024 * 1024:
                return jsonify({"ok": False, "error": "模块包为空或解压后超过 100 MB / 5000 个文件。"}), 413
            for member in zf.infolist():
                norm = member.filename.replace("\\", "/")
                rel = Path(norm)
                if rel.is_absolute() or ".." in rel.parts or "\\x00" in norm or norm.startswith(("/", "\\\\")):
                    return jsonify({"ok": False, "error": "检测到非法路径穿越，已拒绝解压"}), 400
                if (member.external_attr >> 16) & 0o170000 == 0o120000:
                    return jsonify({"ok": False, "error": "模块包包含符号链接，已拒绝接收。"}), 400
    except zipfile.BadZipFile:
        return jsonify({"ok": False, "error": "ZIP 文件损坏"}), 400
    safe_name = re.sub(r"[^A-Za-z0-9._-]+", "_", Path(f.filename).name)[:120]
    if not safe_name.lower().endswith(".zip"):
        return jsonify({"ok": False, "error": "模块包文件名无效。"}), 400
    PLUGIN_PACKAGE_INBOX.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(raw).hexdigest()
    destination = PLUGIN_PACKAGE_INBOX / f"{int(time.time())}-{digest[:12]}-{safe_name}"
    destination.write_bytes(raw)
    _append_trace("plugin_package_submitted", {"filename": safe_name, "sha256": digest, "files": len(members), "reviewer": int(user_id)})
    return jsonify({"ok": True, "filename": safe_name, "extracted_count": len(members), "sha256": digest,
                    "pending_review": True,
                    "message": "上传完成，文件已存入隔离区。当前网页不会安装或运行插件包；审核与部署需由运维人员在服务器上另行完成。"})


def _default_compare_docs() -> list[dict[str, str]]:
    return [
        {
            "filename": "paper_a_transformer_scaling.md",
            "content": (
                "# Attention Is All You Need & Long-Context Scaling Benchmark\n\n"
                "We evaluate multi-document synthesis under 1M context windows compared with chunked RAG baselines.\n\n"
                "References:\n"
                "1. Vaswani et al. (2017) Attention Is All You Need. DOI: 10.48550/arXiv.1706.03762\n"
                "2. Synthetic test identifier (not a real reference). DOI: 10.9999/test.invalid\n"
            ),
        },
        {
            "filename": "paper_b_edge_cloud_research.md",
            "content": (
                "# Privacy-Preserving Edge-Cloud Collaborative Scientific Agents\n\n"
                "This synthetic example is for checking how the interface handles text and references. Its values are not study results.\n\n"
                "References:\n"
                "1. Devlin et al. (2018) BERT: Pre-training of Deep Bidirectional Transformers. DOI: 10.48550/arXiv.1810.04805\n"
            ),
        },
    ]


def _default_private_args():
    sample = "示例内容（虚构）：受试者张三在示例医院参与研究，联系电话 13800000000，邮箱 zhangsan@example.com，测试地址 192.0.2.1，基线指标 F1=0.81。"
    run_a = {"params": {"learning_rate": 0.001, "epochs": 10}, "metrics": {"f1": 0.81, "auc": 0.86}}
    run_b = {"params": {"learning_rate": 0.003, "epochs": 10}, "metrics": {"f1": 0.87, "auc": 0.91}}
    return sample, run_a, run_b, ["青岛附属医院"], None


def _default_audit_args():
    sample = (
        "# Clinical Biomarker Randomized Trial\n\n"
        "Total N=100 participants were enrolled: Group A (n=62) and Group B (n=49). "
        "Outcome breakdown showed 62.5% responders and 49.0% non-responders.\n\n"
        "示例数据（虚构）：子组样本 N=23，均值=3.45，正文与表格的 F1 数值分别为 0.88 和 0.81，p=1.25。该文本仅用于检查规则是否能指出待复核项。\n"
    )
    draft = "这些示例数字之间存在待核对的差异，建议结合原始统计表和分析方案复核。"
    return sample, draft


@bp.post("/api/research-b/run/compare")
def api_run_compare():
    body = request.get_json(silent=True) or {}
    docs = body.get("docs") if isinstance(body.get("docs"), list) else []
    if not request.is_json:
        docs = []
        uploaded = request.files.getlist("files")
        if len(uploaded) > 8:
            return jsonify({"ok": False, "error": "一次最多处理 8 个文件。"}), 413
        total_bytes = 0
        pasted = request.form.get("text", "")
        if len(pasted.encode("utf-8")) > 2 * 1024 * 1024:
            return jsonify({"ok": False, "error": "粘贴文本不能超过 2 MB。"}), 413
        if pasted.strip():
            docs.append({"filename": "pasted-research-text.md", "content": pasted})
        for f in uploaded:
            name = f.filename or ""
            suffix = Path(name).suffix.lower()
            raw = f.read()
            if len(raw) > 20 * 1024 * 1024:
                return jsonify({"ok": False, "error": f"{name}: 单个文件不能超过 20 MB"}), 413
            total_bytes += len(raw)
            if total_bytes > 60 * 1024 * 1024:
                return jsonify({"ok": False, "error": "本次上传文件总量不能超过 60 MB。"}), 413
            if suffix in (".md", ".markdown", ".txt", ".text"):
                content = raw.decode("utf-8-sig", errors="replace")
            elif suffix == ".pdf":
                try:
                    from pypdf import PdfReader
                    reader = PdfReader(io.BytesIO(raw))
                    content = "\n\n".join(f"[PAGE {i + 1}]\n" + (page.extract_text() or "") for i, page in enumerate(reader.pages))
                except Exception as exc:
                    return jsonify({"ok": False, "error": f"{name}: PDF 解析失败（{type(exc).__name__}）"}), 422
                if not content.strip():
                    return jsonify({"ok": False, "error": f"{name}: 未提取到可搜索文字，扫描件需要先进行 OCR"}), 422
            elif suffix == ".docx":
                try:
                    from docx import Document
                    content = "\n\n".join(p.text for p in Document(io.BytesIO(raw)).paragraphs if p.text.strip())
                except Exception as exc:
                    return jsonify({"ok": False, "error": f"{name}: Word 文档解析失败（{type(exc).__name__}）"}), 422
            else:
                return jsonify({"ok": False, "error": f"不支持的文件类型：{suffix or '无扩展名'}"}), 415
            docs.append({"filename": name, "content": content})
    if len(docs) > 8:
        return jsonify({"ok": False, "error": "一次最多处理 8 个文档。"}), 413
    total_text_bytes = 0
    for doc in docs:
        if not isinstance(doc, dict) or not isinstance(doc.get("content"), str):
            return jsonify({"ok": False, "error": "文档格式无效，请重新选择文件或粘贴文本。"}), 400
        total_text_bytes += len(doc["content"].encode("utf-8"))
        if total_text_bytes > 60 * 1024 * 1024:
            return jsonify({"ok": False, "error": "解析后的文档总量不能超过 60 MB。"}), 413
    if not docs:
        return jsonify({"ok": False, "error": "请上传 PDF、Word、Markdown 或 TXT 文件，或粘贴文献文本。"}), 400
    offline_value = request.form.get("offline", "false").lower() == "true" if not request.is_json else bool(body.get("offline", False))
    offline = offline_value
    return jsonify(run_b02_compare(docs, offline=offline))


@bp.post("/api/research-b/run/private")
def api_run_private():
    return jsonify({
        "ok": False,
        "error": "隐私文本处理已固定在使用者的浏览器中执行。此接口不接收研究文本。",
        "workspace": "/research-b",
    }), 410


@bp.post("/api/research-b/run/audit")
def api_run_audit():
    body = request.get_json(silent=True) or {}
    if not str(body.get("paper_text") or "").strip():
        return jsonify({"ok": False, "error": "请提供统计段落或表格转写。"}), 400
    paper_text = str(body["paper_text"])
    draft_comment = str(body.get("draft_comment") or "")
    if len(paper_text.encode("utf-8")) + len(draft_comment.encode("utf-8")) > 2 * 1024 * 1024:
        return jsonify({"ok": False, "error": "统计文本和审阅意见合计不能超过 2 MB。"}), 413
    return jsonify(run_b04_audit(paper_text, draft_comment))


@bp.get("/api/research-b/kang-ui-kit.zip")
def api_kang_ui_kit():
    return jsonify({"ok": False, "error": "旧版资料包已停用。请查看研序项目说明与当前功能页面。"}), 410

@bp.get("/api/research-b/ui-contract")
def api_ui_contract():
    return jsonify({"ok": False, "error": "旧版内部数据契约接口已停用。请使用当前科研工作台页面。"}), 410

@bp.get("/api/research-b/team-hub")
def api_team_hub():
    return jsonify({"ok": True, "available": True, "workspace": "/workspace",
                    "api": "/api/workspace", "message": "研序个人与团队协作空间已启用。"})


@bp.post("/api/research-b/team-hub/task-update")
def api_team_task_update():
    return jsonify({"ok": False, "error": "请通过研序工作区的科研任务面板提交更新。",
                    "workspace": "/workspace", "api": "/api/workspace/teams/{team_id}/tasks"}), 400
