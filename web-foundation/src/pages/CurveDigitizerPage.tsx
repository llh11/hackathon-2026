import { useMemo, useState, type MouseEvent } from 'react';
import { ArrowLeft, Download, ImagePlus, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';

type AnchorName = 'xMin' | 'xMax' | 'yMin' | 'yMax';
type Anchor = { x: number; y: number; value: number };
type Sample = { x: number; y: number; px: number; py: number };
const anchorLabels: Record<AnchorName, string> = { xMin: 'X 轴起点', xMax: 'X 轴终点', yMin: 'Y 轴起点', yMax: 'Y 轴终点' };

export function CurveDigitizerPage() {
  const [imageUrl, setImageUrl] = useState('');
  const [anchors, setAnchors] = useState<Partial<Record<AnchorName, Anchor>>>({});
  const [activeAnchor, setActiveAnchor] = useState<AnchorName | null>('xMin');
  const [anchorValues, setAnchorValues] = useState<Record<AnchorName, string>>({ xMin: '0', xMax: '1', yMin: '0', yMax: '1' });
  const [samples, setSamples] = useState<Sample[]>([]);
  const [notice, setNotice] = useState('选择图表文件，然后依次标记坐标轴刻度。图片只在当前浏览器中处理。');
  const calibrated = !!(anchors.xMin && anchors.xMax && anchors.yMin && anchors.yMax);

  const mappedSamples = useMemo(() => {
    if (!calibrated) return [];
    const xmin = anchors.xMin!; const xmax = anchors.xMax!;
    const ymin = anchors.yMin!; const ymax = anchors.yMax!;
    if (xmax.x === xmin.x || ymax.y === ymin.y) return [];
    return samples.map((point) => ({
      ...point,
      x: xmin.value + ((point.px - xmin.x) / (xmax.x - xmin.x)) * (xmax.value - xmin.value),
      y: ymin.value + ((ymin.y - point.py) / (ymin.y - ymax.y)) * (ymax.value - ymin.value),
    })).sort((a, b) => a.x - b.x);
  }, [anchors, calibrated, samples]);
  const peak = mappedSamples.reduce<(typeof mappedSamples)[number] | null>((best, point) => !best || point.y > best.y ? point : best, null);

  const chooseImage = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setNotice('请选择 PNG、JPG、SVG 或其他浏览器可读取的图像文件。'); return; }
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageUrl(URL.createObjectURL(file)); setAnchors({}); setSamples([]); setActiveAnchor('xMin'); setNotice(`已载入 ${file.name}。请依次点击图上的 X、Y 轴刻度位置进行标定。`);
  };

  const handleImageClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!imageUrl) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    const value = activeAnchor ? Number(anchorValues[activeAnchor]) : 0;
    if (activeAnchor) {
      if (!Number.isFinite(value)) { setNotice('请先填写当前刻度对应的数值。'); return; }
      setAnchors((current) => ({ ...current, [activeAnchor]: { x, y, value } }));
      setNotice(`${anchorLabels[activeAnchor]}已标记为 ${value}。继续标记其他刻度，或选择“采集曲线点”。`);
      return;
    }
    if (!calibrated) { setNotice('先完成 X、Y 两轴起点和终点的标定。'); return; }
    setSamples((current) => [...current, { x: 0, y: 0, px: x, py: y }]);
    setNotice(`已采集第 ${samples.length + 1} 个点。点击曲线继续采样。`);
  };

  const exportCsv = () => {
    const rows = ['x,y', ...mappedSamples.map((point) => `${point.x.toPrecision(8)},${point.y.toPrecision(8)}`)];
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = '研序-曲线采点.csv'; link.click(); URL.revokeObjectURL(link.href);
  };

  return <div className="research-tool-page"><div className="research-tool-container">
    <Link to="/showcase/b05-curve-extractor" className="workspace-back"><ArrowLeft size={16} />返回工具说明</Link>
    <header className="research-tool-heading"><span>研序 // 图表数据整理</span><h1>曲线图采点与坐标换算</h1><p>载入图表，标出轴刻度，再沿曲线点击取点。结果在本机计算，可下载为 CSV。</p></header>
    <section className="research-tool-panel">
      <label className="research-tool-upload"><ImagePlus size={17} />选择图表<input type="file" accept="image/*" onChange={(event) => chooseImage(event.target.files?.[0])} /></label>
      <div className="research-tool-calibration"><strong>坐标标定</strong>{(['xMin','xMax','yMin','yMax'] as AnchorName[]).map((name) => <label key={name}><span>{anchorLabels[name]}（数值）</span><input type="number" step="any" value={anchorValues[name]} onChange={(event) => { const value = event.target.value; setAnchorValues((current) => ({ ...current, [name]: value })); setAnchors((current) => current[name] ? { ...current, [name]: { ...current[name]!, value: Number(value) } } : current); }} placeholder="例如 0" /></label>)}</div>
      <div className="research-tool-modes"><span>依次选择需要在图上标记的位置</span>{(['xMin','xMax','yMin','yMax'] as AnchorName[]).map((name) => <button key={name} className={activeAnchor === name ? 'is-active' : ''} onClick={() => setActiveAnchor(name)}>{anchorLabels[name]}{anchors[name] ? ' ✓' : ''}</button>)}<button className={!activeAnchor ? 'is-active' : ''} disabled={!calibrated} onClick={() => setActiveAnchor(null)}>采集曲线点</button><button onClick={() => { setAnchors({}); setSamples([]); setNotice('标定和采点已清除。'); }}><RotateCcw size={14} />重置标记</button></div>
      <p className="research-tool-notice" role="status">{notice}</p>
    </section>
    <section className="research-tool-panel"><div className="research-tool-panel-heading"><h2>图表与采样点</h2><span>{calibrated ? `已采集 ${samples.length} 点` : '等待坐标标定'}</span></div>
      {imageUrl ? <div className="curve-image-stage" onClick={handleImageClick}><img src={imageUrl} alt="待采点科研图表" />{samples.map((point, index) => <span key={index} className="curve-point" style={{ left: `${point.px * 100}%`, top: `${point.py * 100}%` }}>{index + 1}</span>)}{Object.entries(anchors).map(([name, point]) => <span key={name} className="curve-anchor" style={{ left: `${point!.x * 100}%`, top: `${point!.y * 100}%` }} title={`${anchorLabels[name as AnchorName]} ${point!.value}`}>+</span>)}</div> : <div className="research-tool-empty">选择一张坐标清晰的曲线图开始采点</div>}
    </section>
    <section className="research-tool-panel"><div className="research-tool-panel-heading"><h2>换算结果</h2><button className="workspace-action-button" onClick={exportCsv} disabled={!mappedSamples.length}><Download size={15} />下载 CSV</button></div>
      {peak && <p>采样点中的最高值约为 <strong>{peak.y.toPrecision(6)}</strong>（x = {peak.x.toPrecision(6)}）。采点数量 {mappedSamples.length}。</p>}
      <div className="research-tool-table-wrap"><table><thead><tr><th>序号</th><th>X</th><th>Y</th></tr></thead><tbody>{mappedSamples.map((point, index) => <tr key={`${point.px}-${index}`}><td>{index + 1}</td><td>{point.x.toPrecision(6)}</td><td>{point.y.toPrecision(6)}</td></tr>)}</tbody></table></div>
      <small>换算值取决于你选取的轴刻度与采点位置。结果适合数据整理和初步复核，正式分析请回到原图及原始数据确认。</small>
    </section>
  </div></div>;
}
