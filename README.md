# 研序 · 通用科研工作台

研序是一个独立的科研协作项目，面向个人研究者和团队。它把研究项目、章节分工、协作记录、科研工具和结果整理放在同一工作空间中。项目拥有自己的页面、账号、数据和服务。

## 在线入口

- 宣传页与功能入口：<https://research.teamagents.top/>
- 个人与团队工作区：<https://research.teamagents.top/workspace>
- 文献整理、隐私处理、数值复核和 AI 辅助：<https://research.teamagents.top/demo>
- TokenDance AI 授权与对话：<https://research.teamagents.top/ai>
- 项目源码：<https://github.com/llh11/hackathon-2026>

## 当前功能

- 个人账号、团队和邀请码加入。
- 研究项目、论文模板、章节负责人和审核人。
- 章节编辑锁、版本检查、修订记录、批注、审核状态、工作项和活动记录。
- 浏览器本地文本脱敏，支持常见个人信息和自定义词，处理前可检查文本。
- 通过公开来源查询文献元数据，并核对 DOI 与标题线索。
- 按规则复核常见样本量、比例、均值和范围问题。
- 上传科研图表后标定坐标、沿曲线采点并导出 CSV。
- 对有序数列计算描述性统计、比较候选分界并导出 CSV。
- 运行科研工具后查看结果案例卡、展开来源线索并打印。
- 经用户 OAuth/PKCE 授权后调用 TokenDance AI，模型列表来自实时目录。Key 仅保存在当前标签页内存，模型请求从浏览器直连 TokenDance 并携带应用归因。每次调用按平台价格扣费，并按平台返回提示处理余额和额度问题。

案例卡中的内置数据是功能示例。实际研究结论、引文、统计结果和隐私处理结果都需要使用者回到原文、原始数据与研究方案核对。浏览器本地脱敏不能代替机构审批或专业隐私审查。

## 项目结构

- `web-foundation/`：React 单页应用、宣传页、工具入口和构建配置。
- `research_collab.py`：研序独立的个人/团队空间、论文章节、批注和审核服务。
- `research_b_kit.py`：研序科研工具和 TokenDance 接口。
- `research_app.py`：独立 Flask / WSGI 服务入口，不加载 TeamAgent 应用。
- `research-b.html`、`research-b.js`：研序材料处理工具界面。
- `TEAMAGENT_ALIGNMENT.md`：协作流程的参考关系与独立实现说明。

## 构建前端

```bash
cd web-foundation
npm ci
npm run build
npm run test:privacy
npm run test:tokendance
npm run test:research-api
```

前端静态文件生成在 `web-foundation/dist/`。科研页面中的 B03 脱敏和 A/B 数值比较只在浏览器执行。在线文献服务和协作空间使用研序自己的 API。

## 运行独立 API

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:YANXU_DATA_DIR = "$PWD\.data"
$env:YANXU_WEB_DIST = "$PWD\web-foundation\dist"
gunicorn --bind 127.0.0.1:18270 research_app:app
```

使用已安装的 Python 依赖运行工作区流程检查：

```powershell
python -m unittest discover -s scripts -p "test_*.py" -v
```

宣传页静态文件、API、账号和研究数据部署在研序子域及独立服务环境。TeamAgent 主站、仓库、账号、数据库和运行服务与研序分开。

## 致谢

研序感谢 TeamAgent 在科研协作流程设计方面提供的参考。研序保持独立产品与独立工作区。

## 本机 Qwen3 4B 模型

项目可选连接本机 `llama.cpp` OpenAI 兼容服务。GGUF 模型、研究问题、上下文和模型回复均留在运行该模型的电脑上。网页只允许访问本机回环地址，不会把本地模型数据转发给研序服务器或 TokenDance。

在 PowerShell 中启动本机 Qwen3 4B 服务：

```powershell
.\scripts\start-local-llama.ps1
```

默认使用 `G:\models\qwen3-4b\Qwen3-4B-Instruct-2507-UD-Q2_K_XL.gguf` 和 `G:\tools\llama.cpp\vulkan\llama-server.exe`，仅绑定 `127.0.0.1:9931`，并只允许 `https://research.teamagents.top` 发起浏览器连接。首页工作台和科研材料页都提供「本机模型」连接与问答入口。浏览器首次访问本机服务时，如出现本机网络访问提示，请确认允许该研序页面访问本机模型。TokenDance 是另一个需授权、按平台计费的云端选项。
