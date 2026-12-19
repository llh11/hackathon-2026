import type { DemoTabId } from '@/types/site';

export interface PluginSimpleGuide {
  plainTitle: string;
  whatItDoes: string;
  targetTab: DemoTabId;
  tryLabel: string;
  steps: {
    step: string;
    title: string;
    desc: string;
  }[];
}

export const PLUGIN_GUIDES: Record<string, PluginSimpleGuide> = {
  'b04-forensic-audit': {
    plainTitle: '论文统计数据复核',
    whatItDoes: '按常见规则检查样本量、百分比、均值与 p 值范围，并说明需要复核的内容。',
    targetTab: 'audit',
    tryLabel: '去「03 论文数值排雷」试一试',
    steps: [
      { step: '01 准备输入', title: '输入论文中的统计信息', desc: '可以用示例先了解结果格式，再替换为待复核的数值。' },
      { step: '02 查看检查项', title: '阅读计算结果与触发规则', desc: '工具会指出需要核对的数字关系，检查结果不是对研究质量的判断。' },
      { step: '03 回查原文', title: '确认数据和研究方案', desc: '使用案例卡查看结果，并回到原文、原始数据和分析计划核对。' },
    ],
  },
  'b03-edge-cloud-privacy': {
    plainTitle: '浏览器本地敏感文本处理',
    whatItDoes: '在当前浏览器中把常见个人信息和自定义词替换成占位符，并在本页检查或还原。此工具不会上传文本。',
    targetTab: 'private',
    tryLabel: '去「02 隐私脱敏防泄露」试一试',
    steps: [
      { step: '01 输入文本', title: '粘贴待处理的研究材料', desc: '输入文本会在当前页面中按常见规则和自定义词进行替换。' },
      { step: '02 检查结果', title: '确认哪些内容被替换', desc: '请检查未被规则识别的敏感信息，确认后再继续使用。' },
      { step: '03 需要时还原', title: '在当前页面还原占位符', desc: '映射表仅保存在当前页面内存。刷新或离开页面后需要重新处理原文。' },
    ],
  },
  'b02-literature-matrix': {
    plainTitle: '文献整理与来源线索核对',
    whatItDoes: '整理输入文本中的文献线索，查询 DOI 或标题对应的公开元数据，并提示无法核实的条目。',
    targetTab: 'compare',
    tryLabel: '去「01 文献来源核对」试一试',
    steps: [
      { step: '01 导入文本', title: '放入要对比的两段或两篇科研文献', desc: '也可以什么都不填，直接用系统内置的文献样例体验一次。' },
      { step: '02 核对来源', title: '检查 DOI、题名和公开来源信息', desc: '查询不到或信息不一致时，请打开原文进一步核实。' },
      { step: '03 整理结果', title: '查看来源摘要和文献对照结果', desc: '导出或复制前请确认元数据与原文一致，工具不会替你判断文献是否适用。' },
    ],
  },
  'b01-research-workflow': {
    plainTitle: '个人与团队科研项目空间',
    whatItDoes: '在独立的研序工作区创建研究项目，组织论文章节、负责人、审核、工作项和修订记录。',
    targetTab: 'services',
    tryLabel: '打开个人与团队工作区',
    steps: [
      { step: '01 创建空间', title: '注册个人账号或创建团队', desc: '成员可以使用团队邀请码加入同一协作空间。' },
      { step: '02 建立研究项目', title: '选择论文模板并组织章节', desc: '为章节设置负责人和审核人，创建团队工作项。' },
      { step: '03 留下过程记录', title: '保存修订、批注和审核状态', desc: '查看项目活动，编辑时使用章节锁和版本检查。' },
    ],
  },
  'b05-curve-extractor': {
    plainTitle: '图表曲线关键点提取工具',
    whatItDoes: '在浏览器中打开图像，标定横纵坐标轴后沿曲线采点，换算数值并导出 CSV。',
    targetTab: 'audit',
    tryLabel: '打开曲线图采点工具',
    steps: [
      { step: '01 载入图像', title: '从设备选择图表图片', desc: '图像只在当前浏览器中打开，不会上传到研序服务器。' },
      { step: '02 标定与采样', title: '标记两轴端点，再沿曲线点击采样', desc: '工具按刻度将像素位置换算成数据坐标，并显示最高采样值。' },
      { step: '03 导出复核', title: '下载 CSV 并回到原图确认', desc: '采样结果供整理和初步复核，正式分析仍应核对原始数据。' },
    ],
  },
  'b06-ignobel-lab': {
    plainTitle: '趣味科普与临界点统计实验',
    whatItDoes: '对一组有顺序的观察值计算基本统计量，并寻找前后均值差异最大的候选分界位置。',
    targetTab: 'services',
    tryLabel: '打开数列变化点工具',
    steps: [
      { step: '01 输入数据', title: '按记录顺序输入数列', desc: '至少输入 6 个数值，使用逗号或空格分隔。' },
      { step: '02 查看候选分界', title: '比较各位置前后均值差异', desc: '工具展示差异最大的探索性候选位置和样本统计量。' },
      { step: '03 导出数据', title: '下载 CSV 并结合研究设计复核', desc: '结果未校正多重比较和自相关，不能代替正式统计推断。' },
    ],
  },
};

export function getPluginGuide(slug: string): PluginSimpleGuide {
  return (
    PLUGIN_GUIDES[slug] ?? {
      plainTitle: '模块化科研辅助工具',
      whatItDoes: '开箱即用的科研核验能力，点击即可在上方工作台直接试玩。',
      targetTab: 'compare',
      tryLabel: '去工作台试一试',
      steps: [
      { step: '01 准备', title: '查看工具说明和适用范围', desc: '先了解需要准备的材料以及工具当前能完成的工作。' },
      { step: '02 运行', title: '在对应工作区输入自己的内容', desc: '示例内容可用于了解界面，不代表真实研究结果。' },
      { step: '03 查看', title: '复核结果后下载或打印', desc: '回到原文、原始数据和研究方案确认结果。' },
      ],
    }
  );
}

/** Direct destinations for tools that have their own full workspace route. */
export function getPluginWorkspacePath(slug: string): string | null {
  switch (slug) {
    case 'b01-research-workflow': return '/workspace';
    case 'b05-curve-extractor': return '/tools/curve-digitizer';
    case 'b06-ignobel-lab': return '/tools/threshold-lab';
    default: return null;
  }
}
