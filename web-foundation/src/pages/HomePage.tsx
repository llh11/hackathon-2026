import { ArrowUpRight, BookOpenCheck, FileCheck2, ShieldCheck } from 'lucide-react';
import { HeroSection } from '@/components/sections/HeroSection';

const capabilities = [
  { icon: BookOpenCheck, title: '论文协作与写作', detail: '在 TeamAgent 论文工作区分配章节、记录修订、处理批注，并导出 Markdown、LaTeX 或 BibTeX。', href: 'https://www.teamagents.top/app' },
  { icon: FileCheck2, title: '文献与实验核查', detail: '结合引用核验、科研工作项和运行证据，整理可以回到来源复核的线索。', href: 'https://www.teamagents.top/app' },
  { icon: ShieldCheck, title: '隐私与数据复核', detail: '在本科研工作台处理敏感文本，并复核常见统计信息。', href: '/research-b' },
];

const researchSteps = [
  { title: '计划章节与研究工作', detail: '在 TeamAgent 论文工作区安排章节负责人和科研工作项，记录依赖、人工事项与修订。' },
  { title: '核对文献与结果来源', detail: '通过文献库、引用核验、批注和运行记录，查看论点与来源之间的对应关系。' },
  { title: '整理复现与交付材料', detail: '汇总代码、数据来源、实验产物和运行说明，生成可供团队复核的交付记录。' },
];

export function HomePage() {
  return (
    <>
      <HeroSection />
      <section id="research-capabilities" className="research-capabilities" aria-labelledby="research-capabilities-title">
        <div className="container">
          <div className="research-capabilities-heading">
            <span>RESEARCH WORKSPACE</span>
            <h2 id="research-capabilities-title">把研究材料整理得更清楚</h2>
            <p>论文协作、引用核验和复现流程沿用 TeamAgent；隐私处理与常见数据核查由本科研工作台补充。</p>
          </div>
          <div className="research-capabilities-grid">
            {capabilities.map(({ icon: Icon, title, detail, href }, index) => (
              <a className="research-capability" href={href} key={title}>
                <span className="research-capability-index">0{index + 1}</span>
                <Icon size={22} strokeWidth={1.6} />
                <h3>{title}</h3>
                <p>{detail}</p>
                <span className="research-capability-link">打开对应工作区 <ArrowUpRight size={15} /></span>
              </a>
            ))}
          </div>
        </div>
      </section>
      <section className="research-flow" aria-labelledby="research-flow-title">
        <div className="container">
          <div className="research-capabilities-heading">
            <span>TEAMAGENT RESEARCH FLOW</span>
            <h2 id="research-flow-title">从研究计划走到可复核交付</h2>
            <p>研究工作、文献来源和实验产物相互关联，团队可以沿着记录继续协作。</p>
          </div>
          <div className="research-flow-grid">
            {researchSteps.map((step, index) => (
              <article className="research-flow-card" key={step.title}>
                <span className="research-flow-index">0{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </article>
            ))}
          </div>
          <div className="research-flow-actions">
            <a className="btn-skew btn-skew-cyan" href="https://www.teamagents.top/app">打开 TeamAgent 论文工作区 <ArrowUpRight size={16} /></a>
            <a className="research-flow-secondary" href="/research-b">使用科研材料工具</a>
          </div>
        </div>
      </section>
      <footer className="research-capabilities-footer">
        <div className="container"><span>研序 · 通用科研工作台</span><span>让证据清楚，让复核更容易</span></div>
      </footer>
    </>
  );
}
