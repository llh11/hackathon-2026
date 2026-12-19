import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ArrowUpRight, Copy } from 'lucide-react';
import { smoothScrollToSectionId } from '@/components/layout/ScrollManager';
import { useFoundation } from '@/context/FoundationContext';
import { siteData } from '@/data/siteData';
import { EASE_ART, EASE_SMOOTH, gsap, prefersReducedMotion } from '@/lib/gsapSetup';
import { APP_ROUTES } from '@/router/routes';

async function copyWithFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 降级复制
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * 04 · 暗夜极简策展级整屏收尾页（彻底移除伪表单与突兀纯白切换）
 */
export function ClosingContactSection() {
  const { closing, brand } = siteData;
  const { pushToast } = useFoundation();
  const closingRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const root = closingRef.current;
    if (!root || prefersReducedMotion()) return undefined;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: 'top 86%',
          once: true,
        },
      });

      // 05 REPRODUCE: 电影片尾级慢节奏（巨型大字拉伸收敛 -> 双行宣言遮罩抬升 -> 战队与交付通道慢速交错）
      tl.fromTo(
        '.module-en-display',
        { yPercent: 110, scaleY: 1.3, letterSpacing: '0.1em', opacity: 0.1, transformOrigin: 'left bottom' },
        {
          yPercent: 0,
          scaleY: 1,
          letterSpacing: '-0.02em',
          opacity: 1,
          duration: 1.35,
          ease: EASE_ART,
          clearProps: 'transform,letterSpacing',
        },
        0,
      )
        .from('.module-head-meta', { y: 20, opacity: 0, duration: 0.9, ease: EASE_SMOOTH, clearProps: 'transform' }, 0.2)
        .fromTo(
          '.closing-title-line',
          { yPercent: 120, scaleY: 1.2, opacity: 0.1, transformOrigin: 'left bottom' },
          {
            yPercent: 0,
            scaleY: 1,
            opacity: 1,
            duration: 1.2,
            stagger: 0.16,
            ease: EASE_ART,
            clearProps: 'transform',
          },
          0.34,
        )
        .from('.closing-subtitle', { y: 26, opacity: 0, duration: 0.95, ease: EASE_SMOOTH, clearProps: 'transform' }, 0.56)
        .from(
          '.team-member-pill',
          { y: 28, opacity: 0, duration: 0.85, stagger: 0.08, ease: EASE_SMOOTH, clearProps: 'transform' },
          0.64,
        )
        .from(
          '.closing-col-cell',
          { y: 48, opacity: 0, duration: 1.05, stagger: 0.13, ease: EASE_SMOOTH, clearProps: 'transform' },
          0.78,
        );
    }, closingRef);

    return () => ctx.revert();
  }, []);

  const handleCopy = async (label: string, value: string) => {
    const ok = await copyWithFallback(value);
    pushToast(ok ? `已复制${label}：${value}` : `请手动复制：${value}`);
  };

  const scrollToTop = () => {
    smoothScrollToSectionId('hero');
  };

  const repoChannel = closing.channels[0];
  const mcpChannel = closing.channels[1];

  return (
    <section
      ref={closingRef}
      id="contact"
      className="closing-section"
      data-section="contact"
    >
      <div className="container closing-inner" style={{ position: 'relative' }}>
        <div className="module-mega-head" style={{ borderBottomColor: 'var(--closing-border)', marginBottom: 0 }}>
          <div className="module-en-display" aria-hidden="true">
            REPRODUCE
          </div>
          <div className="module-head-meta">
            <span className="chapter-num-line">05 —— REPRODUCE &amp; TEAM</span>
            <span className="mono" style={{ fontSize: 12, color: 'var(--closing-muted)' }}>
              RESEARCH WORKSPACE · 项目与协作入口
            </span>
          </div>
        </div>

        {/* 上半区：大留白左对齐宣言 + 战队铭牌 */}
        <div style={{ position: 'relative', zIndex: 2, maxWidth: 960 }}>
          <h2 className="closing-title" style={{ marginTop: 0 }}>
            <span className="art-mask-clip">
              <span className="closing-title-line hero-gradient-line">把研究过程整理在一个工作空间</span>
            </span>
            <span className="art-mask-clip">
              <span className="closing-title-line hero-gradient-line">从个人研究到团队协作，持续记录每次推进。</span>
            </span>
          </h2>

          <p className="closing-subtitle" style={{ maxWidth: '58ch' }}>
            {closing.subtitle}
          </p>

          <div className="team-roster-grid" aria-label="常见研究项目角色">
            {closing.teamMembers.map((member) => (
              <div key={member.name} className="team-member-pill" title={member.scope}>
                <strong>{member.name}</strong>
                <span>· {member.role}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 中部：3 列无框直达区（0.5px 顶线与细竖线分割，零伪表单） */}
        <div className="closing-columns-3" style={{ position: 'relative', zIndex: 2 }}>
          <a
            className="closing-col-cell"
            href={repoChannel.value}
            target="_blank"
            rel="noreferrer"
            aria-label="在新窗口打开研序 GitHub 仓库"
          >
            <div
              className="mono"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 11,
                color: 'var(--accent-primary)',
              }}
            >
              <span>PROJECT SOURCE // OPEN REPOSITORY</span>
              <ArrowUpRight size={13} />
            </div>
            <strong style={{ fontSize: 'var(--text-h3)', marginTop: 4 }}>
              {repoChannel.value}
            </strong>
            <span style={{ fontSize: 12.5, color: 'var(--closing-muted)' }}>
              在 GitHub 查看源码、说明和版本记录
            </span>
          </a>

          <button
            type="button"
            className="closing-col-cell"
            onClick={() => handleCopy(mcpChannel.label, mcpChannel.value)}
          >
            <div
              className="mono"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 11,
                color: 'var(--accent-primary)',
              }}
            >
              <span>PROJECT ACKNOWLEDGMENT // CLICK TO COPY</span>
              <Copy size={12} />
            </div>
            <strong style={{ fontSize: 'var(--text-h3)', marginTop: 4 }}>
              {mcpChannel.value}
            </strong>
            <span style={{ fontSize: 12.5, color: 'var(--closing-muted)' }}>
              研序保有独立账号、项目数据与科研工作区；感谢 TeamAgent 的协作设计经验。
            </span>
          </button>

          <Link to="/card" className="closing-col-cell">
            <div
              className="mono"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 11,
                color: 'var(--accent-primary)',
              }}
            >
              <span>ONE-PAGE CASE CARD // LIVE ARCHIVE</span>
              <ArrowUpRight size={13} />
            </div>
            <strong style={{ fontSize: 'var(--text-h3)', marginTop: 4 }}>
              打开《一页案例卡》与白底印刷版
            </strong>
            <span style={{ fontSize: 12.5, color: 'var(--closing-muted)' }}>
              内置结果示例可查看与筛选，工具运行后可展示当前结果并打印
            </span>
          </Link>
        </div>

        <div className="workspace-powered" style={{ justifyContent: 'center', position: 'relative', zIndex: 2 }}>
          致谢与灵感来源 <a href="https://github.com/llh11/TeamAgent" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)' }}>TeamAgent</a>
        </div>

        {/* 底部极简状态条与返回顶部 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="closing-footer-bar">
            <div>{brand.copyright}</div>

            <div className="closing-route-links">
              {APP_ROUTES.filter((r) => !r.path.includes(':')).map((route) => (
                <Link key={route.path} to={route.path}>
                  {route.code} {route.title}
                </Link>
              ))}
            </div>

            <button
              type="button"
              className="btn-skew btn-skew-sm btn-skew-outline"
              onClick={scrollToTop}
            >
              <span>BACK TO TOP</span>
              <ArrowUp size={13} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
