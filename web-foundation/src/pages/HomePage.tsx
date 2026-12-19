import { ArrowUpRight, BookOpenCheck, FileCheck2, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HeroSection } from '@/components/sections/HeroSection';
import { LiveDemoSection } from '@/components/sections/LiveDemoSection';

const capabilities = [
  { icon: BookOpenCheck, title: '整理文献', detail: '提取文献信息，保留出处与复核线索。' },
  { icon: ShieldCheck, title: '保护隐私', detail: '先在本地替换敏感信息，再处理研究文本。' },
  { icon: FileCheck2, title: '核查数据', detail: '复算常见统计结果，提示值得回原文确认的内容。' },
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
            <p>从文献、隐私到数据核查，在一个工作台里继续你的研究流程。</p>
          </div>
          <div className="research-capabilities-grid">
            {capabilities.map(({ icon: Icon, title, detail }, index) => (
              <Link className="research-capability" to="/research-b" key={title}>
                <span className="research-capability-index">0{index + 1}</span>
                <Icon size={22} strokeWidth={1.6} />
                <h3>{title}</h3>
                <p>{detail}</p>
                <span className="research-capability-link">进入科研工作台 <ArrowUpRight size={15} /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <LiveDemoSection />
      <footer className="research-capabilities-footer">
        <div className="container"><span>研序 · 通用科研工作台</span><span>让证据清楚，让复核更容易</span></div>
      </footer>
    </>
  );
}
