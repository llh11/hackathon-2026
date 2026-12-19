import type { ArchLayerDetail, CaseBundleData, ResearchScene } from '@/types/site';

export const ARCHITECTURE_LAYERS: ArchLayerDetail[] = [
  {
    id: 'layer-edge', code: 'LAYER 01 // LOCAL PRIVACY', title: '浏览器本地文本脱敏',
    subtitle: '常见信息与自定义词替换 · 发送前可预览', tone: 'emerald',
    summary: '隐私处理工具在当前浏览器中识别常见标识和自定义词，并用占位符替换。文本与映射不会上传，规则可能漏掉部分内容，使用者应检查结果。',
    specs: [
      { label: '处理位置', value: '当前浏览器' },
      { label: '替换方式', value: '常见规则 + 自定义词' },
      { label: '结果检查', value: '本页预览' },
    ],
    guarantees: [
      '映射表只保存在当前页面内存，用于检查和还原。',
      '常见规则不能识别所有个人或机构信息。',
      '此工具只在本页处理和展示结果，不会向服务器提交文本。',
    ],
    relatedSlug: 'b03-edge-cloud-privacy',
  },
  {
    id: 'layer-cloud', code: 'LAYER 02 // RESEARCH TOOLS', title: '文献查询、规则复核与 AI 辅助',
    subtitle: '公开来源查询 · 按规则核算 · 提供回查线索', tone: 'cyan',
    summary: '研序提供文献来源查询、统计规则计算与 AI 辅助入口。查询结果会展示来源线索，检查结果会说明触发的规则。研究者仍需回到原文和原始数据确认。',
    specs: [
      { label: '文献查询', value: '题名与 DOI 线索' },
      { label: '数值检查', value: '样本量 / 比例 / 均值' },
      { label: 'AI 服务', value: 'TokenDance 用户授权' },
    ],
    guarantees: [
      '未能核实的文献条目会显示查询状态。',
      '统计工具提供计算依据与复核提示。',
      'AI 输出需研究者依据原始材料核实。',
    ],
    relatedSlug: 'b04-forensic-audit',
  },
  {
    id: 'layer-team', code: 'LAYER 03 // TEAM WORKSPACE', title: '个人与团队协作空间',
    subtitle: '章节分工 · 编辑锁 · 版本记录 · 人工审核', tone: 'indigo',
    summary: '研序提供独立的个人与团队空间。成员可共享邀请码、创建研究项目、分配章节负责人和审核人，并通过限时编辑锁、修订记录、批注和审核状态协同写作。',
    specs: [
      { label: '团队成员', value: '邀请码加入' },
      { label: '写作协作', value: '章节分工与版本检查' },
      { label: '过程记录', value: '批注、审核与活动' },
    ],
    guarantees: [
      '研序账号、团队和论文数据保存在独立工作区。',
      '章节编辑使用限时锁和版本号检查。',
      '审核结论、批注和项目变更保留在活动记录中。',
    ],
    relatedSlug: 'b01-research-workflow',
  },
  {
    id: 'layer-output', code: 'LAYER 04 // RESULTS & EXPORTS', title: '案例卡、数据导出与 AI 辅助',
    subtitle: '结果查看 · CSV 下载 · 打印 · TokenDance 授权', tone: 'amber',
    summary: '工具结果可整理到案例卡，支持筛选、证据查看和打印。曲线采点和数列探索提供 CSV 导出。AI 功能需要用户完成 TokenDance 授权，并根据平台余额与额度返回状态。',
    specs: [
      { label: '案例卡', value: '查看、筛选与打印' },
      { label: '数据文件', value: 'CSV 下载' },
      { label: 'AI 服务', value: 'TokenDance 授权' },
    ],
    guarantees: [
      '案例卡支持浏览器查看和打印。',
      '科研图表采点和数列统计结果可下载为 CSV。',
      'AI 功能需要用户授权，不能替代研究者判断。',
    ],
    relatedSlug: 'b02-literature-matrix',
  },
];

const SAMPLE_NOTICE = '此卡为内置示例，用于说明结果版式。请运行工具查看当前结果，正式使用时核对原始材料。';

function sampleBundle(scene: ResearchScene | 'overview'): CaseBundleData {
  const configs = {
    overview: {
      title: '研序 · 通用科研工作台案例卡',
      columns: ['功能', '输入', '输出', '复核方式'],
      rows: [
        ['文献整理', '题名或 DOI', '公开来源线索', '回到原文确认'],
        ['隐私处理', '研究文本', '替换后的文本', '发送前人工检查'],
        ['数值复核', '统计信息', '规则检查提示', '复核原始数据'],
        ['团队协作', '项目与章节', '任务和修订记录', '成员确认审核'],
      ],
    },
    compare: {
      title: 'B02 · 文献整理与来源核对',
      columns: ['示例编号', '文献线索', '查询信息', '下一步'],
      rows: [
        ['D01', '题名或 DOI', '公开元数据', '打开来源核对'],
        ['D02', '题名或 DOI', '查询状态', '检查原文信息'],
      ],
    },
    private: {
      title: 'B03 · 隐私文本处理',
      columns: ['示例步骤', '处理前', '处理后', '使用提醒'],
      rows: [
        ['文本替换', '原始研究文本', '占位符文本', '检查未识别内容'],
        ['映射还原', '占位符文本', '当前页面内还原', '映射仅保存在内存'],
      ],
    },
    audit: {
      title: 'B04 · 论文数值复核',
      columns: ['示例检查项', '输入信息', '规则提示', '复核方式'],
      rows: [
        ['样本量', '总量与分组数', '检查是否一致', '回查表格'],
        ['百分比', '报告比例', '检查总和与范围', '核对统计口径'],
        ['均值与 p 值', '报告数值', '检查适用范围', '结合研究设计判断'],
      ],
    },
  }[scene];

  const rowsWithIds = configs.rows.map((row, index) => ({ row, id: `sample-${scene}-${index + 1}` }));
  const kpis = scene === 'overview'
    ? [
        { label: '个人空间', value: '可创建', subtext: '管理自己的研究项目', tone: 'cyan' as const },
        { label: '团队空间', value: '可创建', subtext: '使用邀请码邀请成员', tone: 'emerald' as const },
        { label: '研究工具', value: '6 类', subtext: '文献、隐私、数据与协作', tone: 'amber' as const },
        { label: '内置数据', value: '示例', subtext: '不代表研究结论或实测指标', tone: 'indigo' as const },
      ]
    : [
        { label: '卡片内容', value: '示例', subtext: '用于查看结果版式', tone: 'cyan' as const },
        { label: '自动结果', value: '未运行', subtext: '运行对应工具查看', tone: 'emerald' as const },
        { label: '来源核对', value: '请复核', subtext: '回到原文和数据', tone: 'amber' as const },
        { label: '研究判断', value: '由研究者', subtext: '结合研究方案确认', tone: 'indigo' as const },
      ];

  return {
    title: configs.title,
    subtitle: SAMPLE_NOTICE,
    meta: {
      project: '研序科研工作台',
      track: '内置示例数据 · 非真实研究结果',
      generated_at: '示例卡片 · 运行工具后可查看当前结果',
    },
    badges: [
      { label: '内置示例', status: 'info' },
      { label: '非真实研究结果', status: 'info' },
      { label: '请核对原始材料', status: 'info' },
      { label: '运行后查看当前结果', status: 'info' },
    ],
    kpis,
    matrix: { columns: configs.columns, rows: configs.rows },
    findings: rowsWithIds.map(({ row, id }) => ({
      id,
      title: row[0],
      status: 'info',
      category: '示例',
      metric: '示例说明',
      summary: `${row[1]} → ${row[2]}。${SAMPLE_NOTICE}`,
      anchor_id: id,
    })),
    audit_trace: rowsWithIds.map(({ row, id }) => ({
      id,
      anchor: id,
      source: '研序功能说明示例',
      quote: row.join(' ｜ '),
      status: 'info',
      note: SAMPLE_NOTICE,
    })),
    outline_markdown: SAMPLE_NOTICE,
  };
}

export const DEMO_CASE_BUNDLE = sampleBundle('overview');
export const SCENE_CASE_BUNDLES: Record<ResearchScene, CaseBundleData> = {
  compare: sampleBundle('compare'),
  private: sampleBundle('private'),
  audit: sampleBundle('audit'),
};
