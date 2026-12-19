import type { ComponentType } from 'react';
import type { DemoPresetSlot } from '@/types/site';

/**
 * 后期真实 DEMO 无缝融合插槽配置：
 * - 预设指向研序自身的科研工具、案例卡与本地联调入口，所有工作留在本项目内。
 */
export interface DemoMountConfig {
  defaultUrl: string;
  defaultTitle: string;
  presetSlots: DemoPresetSlot[];
  integrationSteps: {
    step: string;
    title: string;
    detail: string;
    code: string;
  }[];
}

export const DEMO_MOUNT_CONFIG: DemoMountConfig = {
  defaultUrl: '',
  defaultTitle: '研序科研工作台',
  presetSlots: [
    {
      id: 'slot-team-sandbox',
      label: '研序科研材料工具',
      url: '/research-b',
      badge: 'YANXU WORKSPACE',
      description: '文献整理、隐私处理、数值核查和 TokenDance AI 辅助工具',
    },
    {
      id: 'slot-card',
      label: '本地离线案例卡 (/card)',
      url: '/card',
      badge: 'BUILT-IN OFFLINE',
      description: '查看案例卡的内容筛选、证据展开和打印效果',
    },
    {
      id: 'slot-backend',
      label: '研序研究协作空间',
      url: '/workspace',
      badge: 'LOCAL DEV',
      description: '挂载本地科研底座 FastAPI / web_shell 服务端口',
    },
  ],
  integrationSteps: [
    {
      step: '01',
      title: '打开研序科研工具',
      detail: '在研序内打开文献整理、隐私处理、数值核查和 AI 助手。',
      code: "url: '/research-b'",
    },
    {
      step: '02',
      title: '从科研工作台运行工具',
      detail: '查看当前服务返回状态，使用科研工具后将对应结果整理到案例卡。',
      code: 'POST /api/research-b/plugins/upload',
    },
    {
      step: '03',
      title: '现场路演一键全屏',
      detail: '点击「全屏演播室」放大工作区（Esc 退出），或打开 /card 查看案例卡和打印样式。',
      code: 'Shift + D（影时间主题） · 1 / 2 / 3（切演练模式）',
    },
  ],
};

/**
 * 可选的 React 组件直插槽位：
 * 后期如需把另一个 React Demo 组件直接融合进舞台，在此导出该组件即可替代 iframe。
 */
export const CustomMountedDemo: ComponentType | null = null;
