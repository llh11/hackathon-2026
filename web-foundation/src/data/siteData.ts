import type { SiteConfig } from '@/types/site';

/**
 * 研序科研协作工作台全站内容配置
 */
export const siteData: SiteConfig = {
  brand: {
    name: '研序',
    shortCode: '研',
    tagline: '通用科研工作台',
    wordmark: 'RESEARCH WORKSPACE',
    copyright: '© 2026 研序 · 通用科研工作台',
  },

  hero: {
    eyebrow: 'RESEARCH WORKSPACE · PERSONAL & TEAM',
    cipherTag: 'RESEARCH AI // A CLEARER WAY TO WORK',
    titleLines: [
      'Research AI Workspace',
      '清晰可信的科研工作台',
    ],
    description:
      '把论文分工、文献核验、隐私处理、数据复核和运行记录放进一个工作流，支持个人与团队持续协作。',
    redlines: [
      { label: '引用来源可核对', status: 'info' },
      { label: '敏感文本先做处理', status: 'info' },
      { label: '统计结果由规则复核', status: 'info' },
      { label: '协作过程可追溯', status: 'info' },
    ],
    primaryCta: '进入科研工作台',
    secondaryCta: '了解工作流程',
    metaStrip: [
      { label: '文献工具', value: '来源核对与段落索引' },
      { label: '隐私工具', value: '本地脱敏与映射还原' },
      { label: '协作空间', value: '个人项目与团队论文' },
    ],
    stageSlides: [
      { id: 'stage-cloud', tabLabel: '01 文献整理', slotTitle: '文献信息与来源线索', slotHint: '整理摘要和引用线索，并保留回到原文核对的位置。', progress: 100, nodes: [{ label: '引用线索', value: 'DOI / 标题查询' }, { label: '来源记录', value: '可回看原文' }] },
      { id: 'stage-edge', tabLabel: '02 隐私保护', slotTitle: '先处理敏感研究材料', slotHint: '在浏览器本地替换常见标识和自定义名称，再处理文本。', progress: 100, nodes: [{ label: '处理位置', value: '浏览器本地' }, { label: '还原方式', value: '本地映射表' }] },
      { id: 'stage-team', tabLabel: '03 数据核查', slotTitle: '复算常见统计信息', slotHint: '核对样本量、比例、均值等常见数据，提示需要人工复核之处。', progress: 100, nodes: [{ label: '核查方式', value: '规则计算' }, { label: '结果用途', value: '辅助复核' }] },
    ],
  },

  scrubStatement: [
    '工作再多变，工具不用变。',
    '从文献整理、写作协作到结果复核，',
    '让每一步都能回到来源与原始记录，',
    '让章节分工、批注和版本留在同一项目，',
    '让团队成员看得清当前进度，',
    '让研究工作有据可查、便于继续。',
  ],

  overview: {
    eyebrow: '02 · 科研工作流与数据处理',
    title: '从个人研究到团队协作，一处记录',
    lead: '查看隐私处理、科研工具、团队写作与结果交付的工作流程。交互图表用于解释能力关系，实际结果以工具运行和工作区保存记录为准。',
    dimensions: [
      {
        id: 'dim-edge',
        index: '01',
        title: '研究材料隐私处理（浏览器本地脱敏）',
        subtitle: '查看脱敏前后文本与命中项，再决定是否继续处理',
        summary:
          '隐私工具在浏览器中识别常见个人信息和自定义词，并用占位符替换。文本和映射只保留在当前页面，本工具不会上传内容。规则可能漏掉部分敏感信息，使用者应检查结果。',
        previewBars: [
          { label: '姓名、电话与邮箱识别' },
          { label: '自定义词替换' },
          { label: '脱敏文本预览' },
          { label: '映射表本地保留' },
          { label: '规则范围内人工复核' },
        ],
        dials: [
          { label: '处理位置', value: '浏览器', subtext: '文本替换在本地执行', tone: 'emerald' },
          { label: '处理前检查', value: '可预览', subtext: '由使用者确认结果', tone: 'cyan' },
          { label: '识别规则', value: '可配置', subtext: '支持添加自定义词', tone: 'amber' },
        ],
        telemetryChips: [
          { label: 'PRIVACY', value: 'Browser local' },
          { label: 'REVIEW', value: 'Before submit' },
          { label: 'CUSTOM', value: 'User terms' },
        ],
      },
      {
        id: 'dim-cloud',
        index: '02',
        title: '文献整理与数值规则复核',
        subtitle: '按来源查询文献元数据 · 规则计算并展示复核依据',
        summary:
          '文献工具按题名、DOI 等线索查询公开元数据，数值复核根据输入执行明确的规则计算。工具会展示来源或触发的规则，供研究者回到原文和数据核对。',
        previewBars: [
          { label: '标题与 DOI 查询' },
          { label: '来源链接展示' },
          { label: '均值与样本量规则' },
          { label: '比例与范围检查' },
          { label: '结果依据可查看' },
        ],
        dials: [
          { label: '文献来源', value: '可查看', subtext: '提供外部来源线索', tone: 'cyan' },
          { label: '计算方式', value: '规则', subtext: '展示触发的检查项', tone: 'emerald' },
          { label: '结果用途', value: '辅助', subtext: '由研究者复核', tone: 'amber' },
        ],
        telemetryChips: [
          { label: 'SOURCES', value: 'Public metadata' },
          { label: 'CHECKS', value: 'Rule based' },
          { label: 'REVIEW', value: 'Human verified' },
        ],
      },
      {
        id: 'dim-team',
        index: '03',
        title: '团队协同工作流（分工、审核与留痕）',
        subtitle: '个人研究者 / 项目负责人 / 研究成员 / 审核成员',
        summary:
          '论文章节负责人、审核人、限时编辑锁与修订记录在研序个人和团队工作区中管理。',
        previewBars: [
          { label: '个人项目与团队项目' },
          { label: '章节负责人和审核人' },
          { label: '工作项与截止时间' },
          { label: '修订、批注和活动记录' },
          { label: '编辑锁与版本冲突检查' },
        ],
        dials: [
          { label: '团队空间', value: '可创建', subtext: '可用邀请码邀请成员', tone: 'indigo' },
          { label: '论文协作', value: '按章节', subtext: '分配负责人和审核人', tone: 'emerald' },
          { label: '协作记录', value: '可查看', subtext: '修订、批注、任务与活动', tone: 'cyan' },
        ],
        telemetryChips: [
          { label: 'WORKSPACE', value: 'PERSONAL + TEAM' },
          { label: 'PAPER', value: 'Sections + Tasks' },
          { label: 'HISTORY', value: 'Revisions + Comments' },
        ],
      },
      {
        id: 'dim-output',
        index: '04',
        title: '案例卡、数据导出与付费 AI 辅助',
        subtitle: '深空星轨展示 × 学术期刊白底三线表印刷',
        summary:
          '把工具结果整理为案例卡，支持屏幕查看和打印；曲线采点与数列探索结果可导出 CSV。AI 请求由用户授权的 TokenDance Key 发起，余额不足等情况会按服务返回提示处理。',
        previewBars: [
          { label: '案例卡查看和筛选' },
          { label: '证据锚点展开' },
          { label: '打印样式' },
          { label: '科研工具 CSV 导出' },
          { label: '按需 AI 辅助入口' },
        ],
        dials: [
          { label: '案例卡', value: '可打印', subtext: '适配 A4 输出', tone: 'emerald' },
          { label: '数据结果', value: 'CSV', subtext: '曲线与数列工具', tone: 'cyan' },
          { label: 'AI 接入', value: 'TokenDance', subtext: '需用户授权 Key', tone: 'amber' },
        ],
        telemetryChips: [
          { label: 'CASE_CARD', value: 'Print ready' },
          { label: 'DATA_EXPORT', value: 'CSV' },
          { label: 'AI_PROVIDER', value: 'TokenDance' },
        ],
      },
    ],
  },

  showcase: {
    eyebrow: '03 · 研究工具与工作流',
    title: '按研究任务选择合适的工具',
    lead: '按研究日常的实际步骤整理工具，查看文献、隐私、统计和实验数据相关能力，并从工具说明进入对应工作区。',
    categories: ['全部', '文献整理', '隐私处理', '数据复核', '实验记录'],
    items: [
      {
        slug: 'b04-forensic-audit',
        index: 'B04',
        title: 'B04 · 论文统计数值复核',
        category: '数据复核',
        span: 'wide',
        year: '数据复核',
        role: '数值规则 / 中性复核提示',
        summary:
          '按常见报告规则核对样本量、百分比、均值与 p 值范围，并把需要进一步确认的数值差异单独列出。',
        architectureNote:
          '数值规则直接计算并显示检查依据；系统提示用于复核，不对研究者或研究结论作指控。',
        tags: ['GRIM 检验', 'p 值范围核对', '中性结果说明'],
        metrics: [
          { label: '处理方式', value: '规则检查' },
          { label: '输出内容', value: '差异与复核提示' },
          { label: '结论确认', value: '研究者复核' },
        ],
        highlights: [
          '自动核对报告均值、样本量 N 与整数总和之间的数学一致性',
          '逐项显示输入、检查结果和可能需要回查的内容',
          '显示输入数值、适用规则和需要进一步确认的内容',
        ],
      },
      {
        slug: 'b03-edge-cloud-privacy',
        index: 'B03',
        title: 'B03 · 本地敏感文本处理',
        category: '隐私处理',
        span: 'normal',
        year: '隐私处理',
        role: '浏览器本地替换 / 映射还原',
        summary:
          '在浏览器中将姓名、电话、邮箱、机构名称及自定义词替换为标记，可查看映射并在本地还原。',
        architectureNote:
          '映射表只留在当前页面内存。B03 不会向 AI 或研序服务发送文本；AI 助手在另一处单独运行，并由使用者选择本机模型或授权的云端模型。',
        tags: ['本地处理', '自定义词', '映射可还原'],
        metrics: [
          { label: '处理位置', value: '浏览器内' },
          { label: '规则设置', value: '含自定义词' },
          { label: '查看结果', value: '当前页预览' },
        ],
        highlights: [
          '可添加姓名、机构名称或项目代号等自定义词',
          '映射表保留在当前页面，用于查看和还原替换文本',
          '常见规则可能无法识别所有敏感信息，使用者需逐项检查',
        ],
      },
      {
        slug: 'b01-research-workflow',
        index: 'B01',
        title: 'B01 · 个人与团队科研项目记录',
        category: '实验记录',
        span: 'normal',
        year: '科研记录',
        role: '论文目录 / 任务 / 修订历史',
        summary:
          '创建个人或团队研究项目，按论文、开题报告、文献综述或实验报告组织章节、工作项和协作记录。',
        architectureNote:
          '团队成员可分配章节负责人和审核人，使用短时编辑锁，查看版本、添加批注并记录审核结论。',
        tags: ['个人空间', '章节协作', '版本历史', '工作项'],
        metrics: [
          { label: '工作区', value: '个人 / 团队' },
          { label: '项目组织', value: '论文 / 章节' },
          { label: '协作记录', value: '批注 / 修订 / 任务' },
        ],
        highlights: [
          '按章节模板创建论文、开题报告、综述和实验报告',
          '团队以邀请码加入空间并参与论文分工与审核',
          '查看任务进度、批注和每次保存的修订记录',
        ],
      },
      {
        slug: 'b02-literature-matrix',
        index: 'B02',
        title: 'B02 · 文献整理与来源核对',
        category: '文献整理',
        span: 'normal',
        year: '文献整理',
        role: '题名与 DOI 查询 / 公开元数据',
        summary:
          '从输入内容中整理文献线索，按题名或 DOI 查询公开元数据，并生成便于回查的对照结果。',
        architectureNote:
          '文献查询结果用于辅助定位来源。请打开原文确认题名、作者、年份和研究内容，不能只依据自动匹配结果引用。',
        tags: ['文献题名', 'DOI 查询', '来源链接', '原文复核'],
        metrics: [
          { label: '查询信息', value: '题名 / DOI' },
          { label: '输出信息', value: '公开元数据' },
          { label: '引用确认', value: '回查原文' },
        ],
        highlights: [
          '查看输入的文献线索与查询到的元数据',
          '按查询结果展示 DOI 与公开文献元数据，方便人工核对',
          '可将当前工具结果整理到案例卡中查看和打印',
        ],
      },
      {
        slug: 'b05-curve-extractor',
        index: 'B05',
        title: 'B05 · 科研图表曲线采点与坐标换算',
        category: '实验记录',
        span: 'normal',
        year: '实验数据',
        role: '本地载图 / 坐标标定 / CSV 导出',
        summary:
          '在浏览器中载入曲线图，标定坐标轴刻度后沿曲线采集数据点，换算坐标并导出 CSV。',
        architectureNote:
          '图像和采点在浏览器内处理，无需上传研究图表；换算结果可下载并回到原图复核。',
        tags: ['图像本地处理', '手动采点', '坐标换算', 'CSV 导出'],
        metrics: [
          { label: '图片处理', value: '当前浏览器' },
          { label: '采点方式', value: '鼠标点击' },
          { label: '导出结果', value: 'CSV 文件' },
        ],
        highlights: [
          '图像仅在当前浏览器打开，不会上传到工作区服务器',
          '标定横纵坐标后沿曲线逐点采样并换算',
          '下载 CSV，在原图及原始数据中确认采样结果',
        ],
      },
      {
        slug: 'b06-ignobel-lab',
        index: 'B06',
        title: 'B06 · 有序观察数列变化点探索',
        category: '实验记录',
        span: 'normal',
        year: '科普示例',
        role: '描述性统计 / 候选分界比较',
        summary:
          '比较一组有序观察值在不同分界位置的前后均值差异，展示探索性变化点候选与描述性统计。',
        architectureNote:
          '分析结果用于探索和数据整理，并提供统计 CSV 导出；正式推断需结合实验设计与适用模型。',
        tags: ['描述性统计', '候选分界比较', 'CSV 导出', '探索性分析'],
        metrics: [
          { label: '输入要求', value: '至少 6 个数值' },
          { label: '分析内容', value: '描述统计与候选分界' },
          { label: '导出结果', value: '统计摘要 CSV' },
        ],
        highlights: [
          '输入有序观察值，计算均值、中位数和样本标准差',
          '展示前后均值差异最大的候选分界位置',
          '导出统计摘要 CSV，并结合研究设计进行复核',
        ],
      },
    ],
    flowingCapabilities: [
      {
        index: '01',
        title: '科研工具与协作四层架构',
        description: '查看隐私处理、文献核对、团队协作与结果导出的关系',
        tags: ['交互式架构图', '4 个功能层', '工作流说明'],
        targetPath: '/architecture',
      },
      {
        index: '02',
        title: '离线双模《一页案例卡》',
        description: '查看案例卡、筛选结果、展开来源线索并打印',
        tags: ['案例卡', '结果筛选', '打印样式'],
        targetPath: '/card',
      },
      {
        index: '03',
        title: '科研工具分类检索',
        description: '按文献整理、隐私处理、数据复核和实验记录分类查看工具',
        tags: ['6 类工具', '按研究任务分类', '使用说明'],
        targetPath: '/showcase',
      },
      {
        index: '04',
        title: 'React Bits 交互原语实验室',
        description: '查看 1700px 12 列网格标尺、切换主题皮肤并体验 CipherReveal 与 InstrumentDial',
        tags: ['1700px', 'Tokens', 'Sandboxes'],
        targetPath: '/lab',
      },
    ],
  },

  closing: {
    eyebrow: '04 · 项目信息与快捷入口',
    title: '让研究工作有据可查，让协作进度一目了然。',
    subtitle:
      '研序把研究项目、章节写作、团队工作项和科研工具放在一个独立工作空间中。',
    teamMembers: [
      { name: '个人研究者', role: '管理个人项目', scope: '建立项目 / 记录材料 / 导出结果' },
      { name: '项目负责人', role: '组织团队协作', scope: '创建团队 / 分配章节与任务' },
      { name: '研究成员', role: '推进章节工作', scope: '编辑内容 / 留下批注与修订' },
      { name: '审核成员', role: '复核阶段成果', scope: '查看变更 / 提交审核意见' },
    ],
    channels: [
      {
        id: 'ch-repo',
        label: '项目仓库代号',
        value: 'https://github.com/llh11/hackathon-2026',
        hint: '点击复制项目仓库地址',
        actionLabel: '复制地址',
      },
      {
        id: 'ch-mcp',
        label: '协作设计致谢',
        value: 'TeamAgent 协作工程实践',
        hint: '点击复制致谢项目名称',
        actionLabel: '复制名称',
      },
      {
        id: 'ch-card',
        label: '离线案例卡核心库',
        value: '案例卡 · 结果筛选 · 三线表打印',
        hint: '点击复制案例卡功能说明',
        actionLabel: '复制说明',
      },
      {
        id: 'ch-edge',
        label: '研究工作区',
        value: '个人项目 · 团队协作 · 论文记录',
        hint: '点击复制工作区功能说明',
        actionLabel: '复制说明',
      },
    ],
  },
};
