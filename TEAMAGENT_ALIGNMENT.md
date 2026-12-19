# TeamAgent 科研能力对齐说明

## 定位

研序是 TeamAgent 科研工作流的入口与补充工具页。论文项目、团队协作、章节修订、引用审核、实验运行和复现交付继续使用 TeamAgent 已有实现。研序独立页聚焦材料隐私处理与常见数值复核，避免重复建设论文项目管理功能。

## 对应能力

| 使用场景 | TeamAgent 已有模块 | 研序中的入口 |
| --- | --- | --- |
| 论文项目、章节负责人、编辑锁、修订和批注 | `hub/papers/sections.py`、`hub/papers/crud.py` | [TeamAgent 论文工作区](https://www.teamagents.top/app) |
| 文献库、引用键、来源核验和论文质量提示 | `hub/papers/refs.py`、`hub/paper_quality.py` | TeamAgent 论文工作区中的文献与质量功能 |
| AI 写作辅助和多格式导出 | `hub/papers/ai_assist.py`、`hub/papers/export.py` | TeamAgent 论文工作区 |
| 科研工作项、实验运行、复现材料与交付包 | `hub/paper_work.py`、`hub/paper_repro.py`、`hub/paper_package.py`、`hub/runners.py` | TeamAgent 论文工作区 |
| 敏感文本替换与常见数值复核 | 研序扩展模块 `research_b_kit.py` | [研序科研工具](https://research.teamagents.top/research-b) |

TeamAgent 源码仓库为 [llh11/TeamAgent](https://github.com/llh11/TeamAgent)。本项目不复制其账号、计费、权限、论文存储或执行器实现，用户通过 TeamAgent 正式工作区完成这些操作。

## 实际工作流程

1. 在 TeamAgent 中创建团队论文项目，按章节和科研工作项分配工作。
2. 在论文工作区整理文献、核验引用、记录修订与审核意见。
3. 需要实验时，将代码、数据来源、环境、运行命令和结果作为科研工作项留痕。
4. 使用复现与交付功能整理运行产物、校验信息及复核记录。
5. 遇到需要脱敏或检查常见统计值的材料时，使用研序补充工具。自动结果作为线索，结论仍由研究者核对原始资料。

## 线上入口

- 宣传页：<https://research.teamagents.top/>
- 研序科研工具：<https://research.teamagents.top/research-b>
- TeamAgent 论文工作区：<https://www.teamagents.top/app>
- TeamAgent 源码：<https://github.com/llh11/TeamAgent>
