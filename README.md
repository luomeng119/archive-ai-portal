# 档案AI知识门户

> 基于Next.js + LangGraph + LlamaIndex 的档案行业知识查询平台

## 🚀 快速开始

### 开发环境

```bash
# Docker开发环境
docker run -d --name archive-ai-dev \
  -v $(pwd):/app \
  -p 3000:3000 \
  node:20-slim

docker exec archive-ai-dev bash -c "cd /app && npm install && npm run dev"
```

访问 http://localhost:30309

### 生产部署

```bash
# 构建Docker镜像
docker build -t archive-ai-portal .

# 运行容器
docker run -d -p 30309:3000 --name archive-ai \
  -e DEEPSEEK_API_KEY=your_api_key \
  archive-ai-portal
```

或使用 docker-compose:

```bash
DEEPSEEK_API_KEY=your_key docker-compose up -d
```

## 🏗️ 技术架构

```
Next.js App Router (全栈)
├── 前端：React + Tailwind CSS
├── API Routes
│   ├── /api/chat → LangGraph工作流
│   └── /api/search → LlamaIndex RAG
└── 智能体层
    ├── LangGraph → 对话流程编排
    ├── LlamaIndex → 知识检索增强
    └── DeepSeek → AI推理
```

## 📁 项目结构

```
archive-ai-portal/
├── app/
│   ├── page.tsx           # 首页
│   ├── ai/page.tsx        # AI问答
│   ├── search/page.tsx    # 搜索页
│   ├── knowledge/page.tsx # 知识分类
│   └── api/               # API路由
├── components/
│   ├── layout/            # 布局组件
│   ├── search/             # 搜索组件
│   └── digital-human/      # 数字人组件
├── lib/
│   ├── langgraph/         # LangGraph工作流
│   ├── llamaindex/        # RAG管道
│   └── deepseek.ts        # DeepSeek封装
└── docs/                  # 设计文档
```

## 🔧 环境变量

| 变量 | 说明 | 必需 |
|------|------|------|
| `DEEPSEEK_API_KEY` | DeepSeek API密钥 | 可选（默认模拟模式）|
| `DEEPSEEK_API_URL` | DeepSeek API地址 | 可选 |

## 📚 功能

- [x] 首页 - Hero + 功能介绍
- [x] AI问答 - 智能对话
- [x] 知识搜索 - 档案知识检索
- [x] 知识分类 - 分类浏览
- [x] 关于页面 - 项目介绍
- [x] 联系我们页面
- [x] 隐私政策页面
- [x] 数字人悬浮 - 2.5D交互入口
- [x] RAG增强 - 知识库检索（20条知识）
- [x] 意图识别 - search/qa/chat分类
- [x] API重试机制 - fetchWithRetry
- [x] 错误处理 - 404/error/global-error
- [x] 加载状态 - Skeleton骨架屏
- [x] Vitest测试框架

## 📊 项目进度

| 阶段 | 状态 | 完成度 |
|------|------|--------|
| 阶段1-5 | ✅ 完成 | 100% |
| 阶段6 执行开发 | ✅ 完成 | ~99% |
| 阶段7 测试驱动 | ⏳ 待开始 | 0% |
| 阶段8 交付验证 | ⏳ 待开始 | 0% |
| 阶段9 代码审查 | ⏳ 待开始 | 0% |
| 阶段10 完成交付 | ⏳ 待开始 | 0% |

## 📋 Dev Workflow

使用 dev-workflow v2.0.0-final (10阶段):

1. 技术调研 (deep-search-v14)
2. 架构设计 (architecture-designer)
3. 需求分析 (brainstorming)
4. UI/UX设计 (ui-ux-pro-max)
5. 任务分解 (writing-plans)
6. 执行开发 (subagent-driven)
7. 测试驱动 (tdd-workflow)
8. 交付验证 (verification-loop)
9. 代码审查 (code-review)
10. 完成交付 (git-worktrees)

---

*Built with Next.js + LangGraph + LlamaIndex*
