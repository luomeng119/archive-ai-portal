# Devin Review Guidelines

本文件用于指导 Devin Review 审查 `archive-ai-portal` 的 PR。目标是优先发现真实、可复现的 bug、安全问题和数据正确性风险，不做风格化挑刺或大规模重构建议。

## 项目背景

- 技术栈：Next.js 14 App Router、React 18、TypeScript、Drizzle ORM、better-sqlite3、Vitest。
- 核心功能：档案知识门户、AI 问答、RAG 检索、微信登录/会话、收藏、TTS 与 Live2D 数字人。
- 关键路径：`app/api/**` 服务端 API，`lib/langgraph/**` / `lib/llamaindex/**` 智能体与检索，`lib/db/**` SQLite 数据访问，`components/live2d/**` 前端交互。
- 外部依赖：DeepSeek API、微信 OAuth、TTS 服务、SQLite FTS5。

## 优先审查的问题

### 1. API 输入校验与边界

- `app/api/**/route.ts` 必须校验 JSON body、query 参数和路径参数的类型、必填性、长度和数值范围。
- 对 malformed JSON、空字符串、超长输入、非法分页、非法 ID、非预期数组/对象形状要有明确 400/401/404/429 响应。
- 分页和搜索参数必须限制上限，避免大 offset、大 limit 或过宽 FTS/LIKE 查询拖垮 SQLite。
- 新增或修改 API 时，检查是否保持 response shape 向后兼容，避免前端静默读到 `undefined`。

### 2. 认证、授权与 secrets

- 需要用户身份的接口必须使用 `authenticateRequest` 或等效逻辑，并验证资源归属；不能只靠前端隐藏入口。
- `API_ACCESS_KEY`、JWT、微信 OAuth、DeepSeek key 等 secret 不得写入日志、响应体、前端 bundle、测试快照或仓库文件。
- 对未登录、token 无效、用户被禁用、越权访问他人 session/favorites 的情况，要返回明确且一致的 401/403/404。
- 生产默认值和开发兼容逻辑要重点审查：如果 fallback secret、跳过 API key 校验或 mock 行为可能进入生产，必须标记为高风险。

### 3. LLM、RAG 与流式响应

- DeepSeek、LangGraph、LlamaIndex、TTS 等外部调用必须有超时、重试边界和错误传播；不得把网络/配置错误静默伪装成正常空答案。
- 检查 SSE/streaming 代码是否正确处理 `response.body` 为空、decoder 半包、客户端断开、异常中断和 reader 清理。
- 用户输入进入 prompt、检索 query 或 FTS query 时，检查注入、控制字符、长度上限和成本放大风险。
- 不得泄露 system prompt、API key、内部路径或上游错误堆栈；对用户返回应保留安全错误码。

### 4. SQLite / Drizzle / FTS 数据访问

- 所有动态 SQL 必须使用参数绑定；禁止拼接未转义用户输入。FTS5 查询尤其要检查特殊字符和 `MATCH` 语法错误。
- 多步写入（如创建 chat session 后写入 user/assistant messages）要考虑部分失败后的状态一致性；必要时使用事务。
- 检查 N+1 查询、无上限结果集、缺失索引/FTS 触发器不一致、错误 fallback 掩盖数据损坏等问题。
- 数据导入和爬虫脚本要关注编码、重复导入、断点续跑、文件覆盖、网络失败和来源时间戳是否正确。

### 5. 前端安全与状态处理

- 使用 `react-markdown`、富文本、外部 URL、TTS 音频 URL 或 Live2D 交互参数时，检查 XSS、URL scheme 白名单和不受信任内容转义。
- AI 问答、搜索、知识列表、收藏、登录态页面必须覆盖 loading、empty、error、rate-limited 和未登录状态。
- 事件监听、audio/video、SSE、animation frame、PIXI/Live2D 资源需要在组件卸载时清理，避免泄漏和重复实例。
- 不要把服务端 secret 放入 `NEXT_PUBLIC_` 环境变量或客户端可访问代码。

### 6. 测试与回归证据

- 修改 API 行为、鉴权、输入校验、分页、RAG 检索或流式响应时，应补充或更新 Vitest/Testing Library 测试。
- 测试不得只 mock `fetch` 后断言 mock 本身；关键服务端逻辑应覆盖真实分支或明确说明未覆盖原因。
- 高风险修复至少需要一个能证明 bug 已消除的回归测试、命令输出或可复现验证步骤。

## 审查输出要求

- 只报告有具体失败场景、攻击路径或数据错误路径的 finding；写明受影响文件/行为、触发条件、影响和建议修复方向。
- 将问题按严重程度区分：production security/data loss/auth bypass > user-visible correctness > reliability/performance > maintainability。
- 对不确定问题说明不确定性，不要把猜测当成确定 bug。
- 不要提出与 PR 目标无关的大规模重构、框架迁移、依赖升级或纯风格意见。
- 如果问题是有意的开发模式兼容、测试 mock、静态示例数据或生成资源，先核对上下文再报告，避免误报。

## 通常不需要重点审查

- `public/models/**`、Live2D 二进制/纹理/动作资源、静态 favicon/icon。
- `public/data/*.json` 的示例内容本身，除非 PR 改变了它的 schema 或加载逻辑。
- 文档措辞、emoji、命名偏好、格式化偏好；除非它们影响行为或可维护性。
