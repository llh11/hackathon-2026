import type { HomeSectionMeta, RouteMeta } from '@/types/site';

export const APP_ROUTES: RouteMeta[] = [
  {
    path: '/',
    title: '首页',
    code: '01',
    description: '项目介绍、可运行的科研工作台、功能架构、案例卡、六个科研工具与项目协作入口',
    showInNav: true,
  },
  {
    path: '/demo',
    title: '实演 DEMO',
    code: '02',
    description: '文献核对、隐私处理、数值复核、服务状态和工作台嵌入入口',
    showInNav: true,
  },
  {
    path: '/research-b',
    title: '科研工作台兼容入口',
    code: '02-A',
    description: '旧科研入口兼容地址，显示研序统一实演工作台',
    showInNav: false,
  },
  {
    path: '/architecture',
    title: '功能架构',
    code: '03',
    description: '隐私处理、科研工具、团队协作与结果导出的四层交互图解',
    showInNav: true,
  },
  {
    path: '/card',
    title: '一页案例卡',
    code: '04',
    description: '在线案例卡：示例与实运行结果切换、状态筛选、证据展开和打印',
    showInNav: true,
  },
  {
    path: '/showcase',
    title: '插件库',
    code: '05',
    description: '科研工具与工作流说明，可按文献、隐私、数据复核和实验记录分类查看',
    showInNav: true,
  },
  {
    path: '/showcase/:slug',
    title: '插件详情页',
    code: '05-D',
    description: '单个科研工具的功能说明、使用步骤、适用范围与对应工作区',
    showInNav: false,
  },
  {
    path: '/lab',
    title: '实验室',
    code: '06',
    description: '路由拓扑、界面设计令牌、网格标尺与交互组件沙盒',
    showInNav: true,
  },
  {
    path: '/ai',
    title: 'TokenDance AI 助手',
    code: '09',
    description: '通过 PKCE 授权后使用实时模型目录中的科研助手，费用按 TokenDance 平台价格扣除',
    showInNav: true,
  },
  {
    path: '/tools/curve-digitizer',
    title: '曲线图采点',
    code: '07',
    description: '本地载入科研图像，标定坐标、采集曲线点并导出 CSV',
    showInNav: false,
  },
  {
    path: '/tools/threshold-lab',
    title: '数列变化点探索',
    code: '08',
    description: '分析有序数列的分段均值差异并导出描述性统计结果',
    showInNav: false,
  },
];

export const HOME_SECTIONS: HomeSectionMeta[] = [
  { id: 'hero', code: '00', label: '00 首页' },
  { id: 'demo', code: '01', label: '01 实演 DEMO' },
  { id: 'overview', code: '02', label: '02 科研架构' },
  { id: 'case-card', code: '03', label: '03 一页案例卡' },
  { id: 'showcase', code: '04', label: '04 插件库' },
  { id: 'contact', code: '05', label: '05 项目信息' },
];
