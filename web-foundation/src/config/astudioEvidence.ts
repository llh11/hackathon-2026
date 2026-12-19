/**
 * 研序科研工作流与服务接口说明
 */
export interface ResearchChecklistItem {
  id: string;
  label: string;
  status: 'ready' | 'pending-team';
  detail: string;
}

export interface ResearchEvidenceConfig {
  badge: string;
  statusNote: string;
  initRecord: {
    command: string;
    workspace: string;
    loadedPacks: string;
    anchorContract: string;
  };
  workflow: {
    model: string;
    contextWindow: string;
    pipeline: string[];
    jsonPreview: string;
  };
  submissionChecklist: ResearchChecklistItem[];
}

export const RESEARCH_EVIDENCE: ResearchEvidenceConfig = {
  badge: 'RESEARCH WORKSPACE · FEATURE MAP',
  statusNote: '文献来源核对、敏感文本处理、常见数值复核和案例卡生成可在科研实演中直接使用。运行状态与结果以当前服务返回为准。',
  initRecord: {
    command: 'GET /api/research-b/status · POST /api/research-b/astudio/init',
    workspace: '研序独立科研空间：https://research.teamagents.top/research-b · 个人与团队协作：https://research.teamagents.top/workspace',
    loadedPacks: '文献整理与来源核对 / 本地隐私处理 / 规则数值复核 / 案例卡导出',
    anchorContract: '保留文档名称、段落锚点、检查规则与需要人工复核的提示。',
  },
  workflow: {
    model: '浏览器本地工具 · 可选连接本机模型或 TokenDance',
    contextWindow: 'B03 原文和映射留在当前浏览器。本机模型请求发往本机回环地址，TokenDance 需用户主动授权。',
    pipeline: [
      '文献对比：提取来源标识与段落线索，支持 DOI / 标题查询，并将未能核实的条目标注出来。',
      '隐私处理：在浏览器本地替换常见标识与自定义词，映射只保留在当前页面内存。',
      '数值复核：按规则检查样本量、比例、均值与 p 值范围，输出待核对项。',
      '协作写作：分配章节负责人和审核人，保存修订、添加批注并记录审核结论。',
    ],
    jsonPreview: JSON.stringify(
      {
        schema: '研序科研服务状态与功能目录',
        public_sandbox: 'https://research.teamagents.top/research-b',
        source: '研序科研服务',
        capabilities: ['literature-and-citation-check', 'browser-local-privacy-redaction', 'numeric-review', 'team-workspace', 'curve-digitizer', 'threshold-explorer'],
        document_formats: ['pdf', 'docx', 'md', 'txt'],
        collaboration: ['teams', 'paper-sections', 'comments', 'revisions', 'tasks', 'activity-log'],
      },
      null,
      2,
    ),
  },
  submissionChecklist: [
    {
      id: 'chk-backend',
      label: '科研工具与协作服务',
      status: 'ready',
      detail: '文献核验、数值复核和团队协作服务已部署在研序。B03 隐私文本在浏览器本地处理。',
    },
    {
      id: 'chk-card',
      label: '案例卡与打印视图',
      status: 'ready',
      detail: '案例卡支持查看、场景切换与打印。',
    },
    {
      id: 'chk-web',
      label: '研序宣传页与个人/团队工作区',
      status: 'ready',
      detail: '宣传页、工具路由和团队协作使用研序独立项目服务。',
    },
    {
      id: 'chk-video',
      label: '可选 AI 服务连接',
      status: 'pending-team',
      detail: '可以使用本机 llama.cpp 模型。使用 TokenDance 云端模型时，需由用户完成 OAuth 授权。',
    },
  ],
};
