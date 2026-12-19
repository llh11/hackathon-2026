import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Code2,
  Copy,
  Terminal,
} from 'lucide-react';
import { RESEARCH_EVIDENCE } from '@/config/astudioEvidence';
import { useFoundation } from '@/context/FoundationContext';
import { siteData } from '@/data/siteData';
import { EASE_ART, EASE_SMOOTH, gsap, prefersReducedMotion } from '@/lib/gsapSetup';

/**
 * 02 · 科研工作流与功能说明
 */
export function OverviewSection() {
  const { overview } = siteData;
  const { pushToast } = useFoundation();
  const [activeDimId, setActiveDimId] = useState(overview.dimensions[0]?.id ?? '');
  const [activeVertex, setActiveVertex] = useState(0);
  const [showTraceJson, setShowTraceJson] = useState(false);
  const overviewRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const root = overviewRef.current;
    if (!root || prefersReducedMotion()) return undefined;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: 'top 86%',
          once: true,
        },
      });

      // 02 ARCHITECTURE: 英文大标题竖向抬升 -> 宣言横向展幕 -> 指标与实据慢拍 stagger
      tl.fromTo(
        '.module-en-display',
        { yPercent: 105, scaleY: 1.28, opacity: 0.1, transformOrigin: 'left bottom' },
        { yPercent: 0, scaleY: 1, opacity: 1, duration: 1.25, ease: EASE_ART, clearProps: 'transform' },
        0,
      )
        .from('.module-head-meta', { y: 24, opacity: 0, duration: 0.9, ease: EASE_SMOOTH, clearProps: 'transform' }, 0.18)
        .fromTo(
          '.manifesto-chamfer',
          { clipPath: 'inset(0 100% 0 0)', x: -24, opacity: 0 },
          {
            clipPath: 'inset(0 0% 0 0)',
            x: 0,
            opacity: 1,
            duration: 1.15,
            ease: EASE_ART,
            clearProps: 'clipPath,transform',
          },
          0.32,
        )
        .from(
          '.kpi-band-cell',
          { y: 54, opacity: 0, duration: 1.05, stagger: 0.1, ease: EASE_SMOOTH, clearProps: 'transform' },
          0.48,
        )
        .from(
          '.astudio-evidence-card',
          { y: 52, opacity: 0, duration: 1.05, stagger: 0.11, ease: EASE_SMOOTH, clearProps: 'transform' },
          0.56,
        );

      // 下半区战斗面板独立滞后入场
      const consoleTl = gsap.timeline({
        scrollTrigger: {
          trigger: '.combat-console',
          start: 'top 86%',
          once: true,
        },
      });

      consoleTl
        .from(
          '.combat-stage-tab',
          { y: 34, opacity: 0, duration: 0.9, stagger: 0.09, ease: EASE_SMOOTH, clearProps: 'transform' },
          0,
        )
        .from(
          '.combat-console',
          { y: 48, opacity: 0, duration: 1.15, ease: EASE_ART, clearProps: 'transform' },
          0.12,
        );

      // 五维雷达轻量 GPU 滚动视差
      gsap.fromTo(
        '.combat-radar-parallax',
        { y: 24 },
        {
          y: -24,
          ease: 'none',
          scrollTrigger: {
            trigger: '.combat-console',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.9,
          },
        },
      );
    }, overviewRef);

    return () => ctx.revert();
  }, []);

  const handleCopyInit = async () => {
    const cmd = RESEARCH_EVIDENCE.initRecord.command;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(cmd);
      }
      pushToast(`已复制科研服务接口路径：${cmd}`);
    } catch {
      pushToast(`请手动复制接口路径：${cmd}`);
    }
  };

  const activeDim =
    overview.dimensions.find((dim) => dim.id === activeDimId) ??
    overview.dimensions[0];

  const sectionDestinations: Record<string, string> = {
    'dim-edge': '/showcase/b03-edge-cloud-privacy',
    'dim-cloud': '/showcase/b02-literature-matrix',
    'dim-team': '/workspace',
    'dim-output': '/card',
  };

  const bandMetrics = [
    { num: '6 类', label: '研究工具', sub: '文献 / 隐私 / 统计 / 曲线 / 数列', accent: true },
    { num: '个人 + 团队', label: '科研空间', sub: '独立账号、项目与成员', accent: true },
    { num: '按章节', label: '论文协作', sub: '分工 / 批注 / 修订 / 审核', accent: false },
    { num: 'CSV + PDF', label: '结果交付', sub: '数据下载与案例卡打印', accent: false },
  ];

  return (
    <section
      ref={overviewRef}
      id="overview"
      className="section-block section-divider"
      data-section="overview"
    >
      <div className="container" style={{ position: 'relative' }}>
        <div className="module-mega-head">
          <div className="module-en-display" aria-hidden="true">
            ARCHITECTURE
          </div>
          <div className="module-head-meta">
            <span className="chapter-num-line">02 —— EXPLAINER &amp; TELEMETRY</span>
            <span className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                科研工具、协作空间与数据处理方式
            </span>
          </div>
        </div>

        {/* 全幅切角设计宣言面板 */}
        <div className="manifesto-chamfer">
          <h2 className="manifesto-quote">
            “从来源到修订，让研究过程清楚可查。”
          </h2>
          <p
            style={{
              marginTop: 14,
              color: 'var(--text-secondary)',
              fontSize: 'var(--text-base)',
              maxWidth: '64ch',
            }}
          >
            先在本地处理敏感文本，再根据研究任务使用文献来源核对、常见统计复核与团队章节协作。结果会说明所依据的来源或规则，供研究者继续确认。
          </p>
        </div>

        {/* 无框巨型等宽数字指标带（0.5px 竖线分隔，消灭小卡片堆砌） */}
        <div className="kpi-band" aria-label="核心红线量化指标">
          {bandMetrics.map((m) => (
            <div key={m.label} className="kpi-band-cell">
              <div className={`kpi-band-num tabular-nums ${m.accent ? 'is-accent' : ''}`}>
                {m.num}
              </div>
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, marginTop: 4 }}>
                {m.label}
              </div>
              <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                {m.sub}
              </div>
            </div>
          ))}
        </div>

        {/* 研序科研工作流与服务接口说明 */}
        <div className="astudio-evidence-panel" aria-label="科研工作流与服务接口说明">
          <div className="astudio-evidence-head">
            <div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--accent-primary)' }}>
                {RESEARCH_EVIDENCE.badge}
              </div>
              <h3 style={{ fontSize: 'var(--text-h3)', fontWeight: 700, marginTop: 4 }}>
                研序科研工具与团队协作工作流
              </h3>
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                {RESEARCH_EVIDENCE.statusNote}
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="demo-tool-btn"
                onClick={handleCopyInit}
              >
                <Copy size={13} />
                <span>复制服务接口说明</span>
              </button>
              <button
                type="button"
                className="demo-tool-btn"
                onClick={() => setShowTraceJson((prev) => !prev)}
                aria-expanded={showTraceJson}
              >
                <Code2 size={13} />
                <span>{showTraceJson ? '收起 JSON 轨迹契约' : '展开 JSON 轨迹契约'}</span>
              </button>
            </div>
          </div>

          <div className="astudio-evidence-grid">
            <div className="astudio-evidence-card">
              <div className="mono" style={{ fontSize: 11, color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Terminal size={13} />
                <span>01 // 服务接口与工作区地址</span>
              </div>
              <code className="astudio-cmd-code">{RESEARCH_EVIDENCE.initRecord.command}</code>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                <div>功能入口：{RESEARCH_EVIDENCE.initRecord.workspace}</div>
                <div style={{ marginTop: 4 }}>支持能力：{RESEARCH_EVIDENCE.initRecord.loadedPacks}</div>
              </div>
            </div>

            <div className="astudio-evidence-card">
              <div className="mono" style={{ fontSize: 11, color: 'var(--accent-primary)' }}>
                02 // {RESEARCH_EVIDENCE.workflow.model}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                上下文窗口：{RESEARCH_EVIDENCE.workflow.contextWindow}
              </div>
              <ul className="astudio-trace-list">
                {RESEARCH_EVIDENCE.workflow.pipeline.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>

            <div className="astudio-evidence-card">
              <div className="mono" style={{ fontSize: 11, color: 'var(--accent-primary)' }}>
                03 // 服务状态与使用准备
              </div>
              <div className="astudio-checklist">
                {RESEARCH_EVIDENCE.submissionChecklist.map((item) => (
                  <div key={item.id} className="astudio-check-row">
                    <span className={`demo-status-pill ${item.status === 'ready' || item.status === 'optional' ? 'is-pass' : 'is-danger'}`}>
                      {item.status === 'ready' ? <CheckCircle2 size={12} /> : <Clock3 size={12} />}
                      <span>{item.status === 'ready' ? '已就绪' : '按需连接'}</span>
                    </span>
                    <div>
                      <strong style={{ fontSize: 12.5, display: 'block' }}>{item.label}</strong>
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{item.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {showTraceJson ? (
            <pre className="astudio-trace-pre" aria-label="研序科研工作流目录 JSON">
              <code>{RESEARCH_EVIDENCE.workflow.jsonPreview}</code>
            </pre>
          ) : null}
        </div>

        {/* 可交互的能力目录与实际功能入口 */}
        <div style={{ marginTop: 34 }}>
          <div className="section-header" style={{ marginBottom: 18 }}>
            <div>
              <h2 className="section-title" style={{ marginTop: 0 }}>
                {overview.title}
              </h2>
            </div>
            <p className="section-lead">{overview.lead}</p>
          </div>

          <div className="combat-stage-tabs" role="tablist" aria-label="架构层级视角">
            {overview.dimensions.map((dim) => (
              <button
                key={dim.id}
                type="button"
                role="tab"
                aria-selected={dim.id === activeDim.id}
                className={`combat-stage-tab ${
                  dim.id === activeDim.id ? 'is-active' : ''
                }`}
                onClick={() => setActiveDimId(dim.id)}
              >
                <div className="mono" style={{ fontSize: 11, color: 'var(--accent-primary)' }}>
                  STAGE {dim.index}
                </div>
                <strong style={{ display: 'block', fontSize: 14, marginTop: 4 }}>
                  {dim.title.split('（')[0]}
                </strong>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {dim.subtitle}
                </span>
              </button>
            ))}
          </div>

          <div className="combat-console">
            <div className="grid-12" style={{ alignItems: 'center' }}>
              {/* 左侧为当前功能的目录，点击条目可切换说明 */}
              <div className="col-span-5">
                <div className="mono" style={{ fontSize: 11, color: 'var(--accent-primary)', marginBottom: 10 }}>当前模块的实际工作内容</div>
                <div className="skew-bar-list" role="list" aria-label={`${activeDim.title}功能目录`}>
                  {activeDim.previewBars.map((item, idx) => (
                    <button
                      key={item.label}
                      type="button"
                      className={`skew-bar-row ${idx === activeVertex ? 'is-focused' : ''}`}
                      aria-pressed={idx === activeVertex}
                      onClick={() => setActiveVertex(idx)}
                      style={{ textAlign: 'left', color: 'var(--text-primary)', background: 'transparent', font: 'inherit' }}
                    >
                      <span className="mono" style={{ color: 'var(--accent-primary)', marginRight: 10 }}>0{idx + 1}</span>
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
                <div className="radar-vertex-readout" aria-live="polite">
                  <strong style={{ color: 'var(--accent-primary)' }}>{activeDim.previewBars[activeVertex]?.label}</strong>
                  <div style={{ marginTop: 5 }}>{activeDim.summary}</div>
                </div>
                <Link to={sectionDestinations[activeDim.id] || '/showcase'} className="btn-skew btn-skew-sm btn-skew-cyan" style={{ display: 'inline-flex', marginTop: 8 }}>
                  <span>打开对应功能</span><ArrowUpRight size={14} />
                </Link>
              </div>

              {/* 右侧说明处理方法与边界 */}
              <div
                className="col-span-7"
                style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
              >
                <div>
                  <div className="mono" style={{ fontSize: 11.5, color: 'var(--accent-primary)' }}>
                    {activeDim.index} // {activeDim.subtitle}
                  </div>
                  <h3 style={{ fontSize: 'var(--text-h2)', fontWeight: 700, marginTop: 6 }}>
                    {activeDim.title}
                  </h3>
                  <p style={{ color: 'var(--text-secondary)', marginTop: 8 }}>
                    {activeDim.summary}
                  </p>
                </div>

                <div className="skew-bar-list">
                  <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 11 }}>实际运行可使用页面中的工具；本页说明适用方法和需要人工核对的边界。</p>
                  {activeDim.dials.map((item) => (
                    <div key={item.label} className="skew-bar-row" style={{ cursor: 'default' }}>
                      <strong>{item.label} · {item.value}</strong>
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{item.subtext}</span>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 24,
                    paddingTop: 14,
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  {activeDim.telemetryChips.map((chip) => (
                    <div key={chip.label}>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {chip.label}
                      </span>
                      <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 2 }}>
                        {chip.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
