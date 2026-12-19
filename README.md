# 研序 · 通用科研工作台

研序为 TeamAgent 科研流程提供清晰入口，并补充研究材料隐私处理和常见数据复核工具。

## 在线入口

- 宣传页：<https://research.teamagents.top/>
- 科研材料工具：<https://research.teamagents.top/research-b>
- TeamAgent 论文工作区：<https://www.teamagents.top/app>
- TeamAgent 源码：<https://github.com/llh11/TeamAgent>

## 项目如何工作

论文项目、章节分工与修订、文献库和引用核验、AI 写作辅助、实验工作项、复现材料和交付记录由 TeamAgent 已有科研功能负责。研序宣传页链接到这些真实工作区。

研序自己的科研工具侧重三类辅助工作：

- 在浏览器中替换常见敏感标识与用户自定义名称，便于处理研究文本。
- 按公开文献元数据接口整理标题或 DOI 等来源线索。
- 对样本量、比例、均值等常见数值进行规则复核。

AI 输出和规则检查都只是辅助线索。引用、研究结论和正式数据应由研究者回到原始文献、数据和研究方案确认。

## 项目结构

- `web-foundation/`：React 宣传页、深空风格界面和构建配置。
- `research_b_kit.py`：研序科研工具的后端扩展模块。
- `research-b.html`、`research-b.js`：研序工具页面。
- `TEAMAGENT_ALIGNMENT.md`：与 TeamAgent 现有科研能力的对应关系及工作流程。
- `research-workspace-source.zip`：不含依赖目录和服务器密钥的完整源码包。

## 构建宣传页

```bash
cd web-foundation
npm ci
npm run build
```

线上静态宣传页使用 HTTPS，科研工具 API 运行在隔离的 18270 服务。TeamAgent 项目代码与权限仍由 TeamAgent 主仓库及其正式工作区管理。
