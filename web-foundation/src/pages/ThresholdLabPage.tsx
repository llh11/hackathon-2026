import { useMemo, useState } from 'react';
import { ArrowLeft, Download, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';

type Analysis = { count: number; mean: number; median: number; stdev: number; split: number; before: number; after: number; score: number };

function analyze(values: number[]): Analysis | null {
  if (values.length < 6) return null;
  const mean = (items: number[]) => items.reduce((sum, value) => sum + value, 0) / items.length;
  const sorted = [...values].sort((a, b) => a - b);
  const average = mean(values);
  const variance = values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (values.length - 1);
  let best = { split: 3, before: 0, after: 0, score: 0 };
  for (let split = 3; split <= values.length - 3; split += 1) {
    const left = values.slice(0, split); const right = values.slice(split);
    const a = mean(left); const b = mean(right);
    const va = left.reduce((sum, value) => sum + (value - a) ** 2, 0) / (left.length - 1);
    const vb = right.reduce((sum, value) => sum + (value - b) ** 2, 0) / (right.length - 1);
    const score = Math.abs(b - a) / Math.sqrt(va / left.length + vb / right.length || Number.EPSILON);
    if (score > best.score) best = { split, before: a, after: b, score };
  }
  const midpoint = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[midpoint] : (sorted[midpoint - 1] + sorted[midpoint]) / 2;
  return { count: values.length, mean: average, median, stdev: Math.sqrt(variance), ...best };
}

export function ThresholdLabPage() {
  const [text, setText] = useState('12, 13, 11, 14, 12, 15, 19, 21, 20, 23, 22, 24');
  const [notice, setNotice] = useState('输入按时间或顺序记录的数值，每组至少 6 个点。');
  const values = useMemo(() => text.trim().split(/[\s,，;；]+/).filter(Boolean).map(Number), [text]);
  const valid = values.length >= 6 && values.every(Number.isFinite);
  const result = useMemo(() => valid ? analyze(values) : null, [valid, values]);

  const exportCsv = () => {
    if (!result) return;
    const lines = ['指标,数值', `样本数,${result.count}`, `整体均值,${result.mean}`, `中位数,${result.median}`, `样本标准差,${result.stdev}`, `候选分界点,${result.split}`, `分界前均值,${result.before}`, `分界后均值,${result.after}`, `标准化均值差,${result.score}`];
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })); link.download = '研序-数列变化点复核.csv'; link.click(); URL.revokeObjectURL(link.href);
  };

  return <div className="research-tool-page"><div className="research-tool-container">
    <Link to="/showcase/b06-ignobel-lab" className="workspace-back"><ArrowLeft size={16} />返回工具说明</Link>
    <header className="research-tool-heading"><span>研序 // 探索性统计</span><h1>数列变化点探索</h1><p>输入一组按顺序记录的数字，查看前后均值差异最大的候选分界位置和基本统计量。</p></header>
    <section className="research-tool-panel"><label className="research-tool-field">观察值（用逗号或空格分隔）<textarea rows={6} value={text} onChange={(event) => setText(event.target.value)} placeholder="例如 12, 13, 11, 14, 20, 22, 21" /></label><div className="research-tool-actions"><button className="workspace-action-button" onClick={() => { setText(''); setNotice('已清除输入。'); }}><RotateCcw size={14} />清除</button><span>{valid ? `${values.length} 个有效数值` : '至少需要 6 个有效数值'}</span></div>{!valid && <p className="research-tool-notice" role="status">请检查输入，只能包含以逗号或空格分隔的数字。</p>}</section>
    {result && <section className="research-tool-panel"><div className="research-tool-panel-heading"><h2>探索结果</h2><button className="workspace-action-button" onClick={exportCsv}><Download size={15} />下载统计 CSV</button></div><div className="research-tool-stat-grid"><div><span>样本数</span><strong>{result.count}</strong></div><div><span>均值</span><strong>{result.mean.toPrecision(5)}</strong></div><div><span>中位数</span><strong>{result.median.toPrecision(5)}</strong></div><div><span>样本标准差</span><strong>{result.stdev.toPrecision(5)}</strong></div></div><div className="research-tool-result"><strong>变化候选位置在第 {result.split} 与第 {result.split + 1} 个值之间</strong><p>此前均值 {result.before.toPrecision(5)}，此后均值 {result.after.toPrecision(5)}，标准化均值差约 {result.score.toPrecision(4)}。</p><div className="threshold-bars">{values.map((value, index) => <span key={index} className={index < result.split ? 'before' : 'after'} title={`${index + 1}: ${value}`} style={{ height: `${Math.max(8, Math.min(100, (Math.abs(value) / Math.max(...values.map(Math.abs), 1)) * 100))}%` }} />)}</div></div><small>这是探索性提示，未校正多重比较，也未控制自相关或实验设计因素。它不能代替预先注册的分析计划、正式统计检验或领域专家判断。</small></section>}
    {notice && <p className="research-tool-notice" role="status">{notice}</p>}
  </div></div>;
}
