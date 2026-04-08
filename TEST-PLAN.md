# 测试计划 - 档案AI知识门户

## 测试范围

### 1. Playwright CLI 测试
使用 Playwright 原生CLI进行自动化测试。

### 2. Agent Browser 测试
使用 OpenClaw 内置浏览器进行端到端验证。

---

## 测试用例

### TC-01: 首页加载
| 项目 | 内容 |
|------|------|
| **URL** | http://localhost:3030 |
| **预期** | 页面正常加载，显示首页内容 |
| **验证点** | - HTTP 200<br>- 页面标题存在<br>- 主要元素渲染 |

### TC-02: AI问答页加载
| 项目 | 内容 |
|------|------|
| **URL** | http://localhost:3030/ai |
| **预期** | 问答页面正常加载 |
| **验证点** | - HTTP 200<br>- 输入框存在<br>- 欢迎消息显示 |

### TC-03: 知识搜索页加载
| 项目 | 内容 |
|------|------|
| **URL** | http://localhost:3030/search |
| **预期** | 搜索页面正常加载 |
| **验证点** | - HTTP 200<br>- 搜索框存在 |

### TC-04: 知识分类页加载
| 项目 | 内容 |
|------|------|
| **URL** | http://localhost:3030/knowledge |
| **预期** | 分类页面正常加载 |
| **验证点** | - HTTP 200<br>- 分类列表显示 |

### TC-05: Chat API 对话功能
| 项目 | 内容 |
|------|------|
| **端点** | POST /api/chat |
| **请求** | `{"message":"档案法是什么"}` |
| **预期** | 返回AI回答 |
| **验证点** | - HTTP 200<br>- response字段存在<br>- 回答长度 > 0 |

### TC-06: Search API 检索功能
| 项目 | 内容 |
|------|------|
| **端点** | GET /api/search?q=档案 |
| **预期** | 返回搜索结果 |
| **验证点** | - HTTP 200<br>- results或total字段存在 |

---

## 测试执行结果

### Playwright CLI 测试
```bash
playwright screenshot --full-page http://localhost:3030 /tmp/test-home.png ✅
playwright screenshot --full-page http://localhost:3030/ai /tmp/test-ai.png ✅
playwright screenshot --full-page http://localhost:3030/search /tmp/test-search.png ✅
playwright screenshot --full-page http://localhost:3030/knowledge /tmp/test-knowledge.png ✅
```

### Agent Browser 测试

| TC | 页面 | 状态 | 截图 |
|----|------|------|------|
| TC-01 | 首页 / | ✅ PASS | ✅ |
| TC-02 | AI问答 /ai | ✅ PASS | ✅ |
| TC-03 | 搜索页 /search | ✅ PASS | ✅ |
| TC-04 | 知识分类 /knowledge | ✅ PASS | ✅ |

### API 测试

| TC | 端点 | 状态 | 响应 |
|----|------|------|------|
| TC-05 | POST /api/chat | ✅ PASS | 836字回答 |
| TC-06 | GET /api/search | ✅ PASS | 正常响应 |

---

## 执行记录

| 时间 | 测试工具 | 结果 |
|------|----------|------|
| 2026-03-27 23:26 | curl | ✅ 所有页面200 |
| 2026-03-27 23:27 | curl API | ✅ Chat API正常 |
| 2026-03-27 23:28 | Playwright CLI | ✅ 4页截图成功 |
| 2026-03-27 23:29 | Agent Browser | ✅ 4页端到端通过 |
| 2026-03-27 23:30 | Bug Fix | ✅ 知识分类页已修复（使用真实统计） |

---

## 测试总结

### ✅ 所有测试通过

| 测试类型 | 覆盖范围 | 状态 |
|----------|----------|------|
| Playwright CLI | 4页截图 | ✅ PASS |
| Agent Browser | 4页端到端 | ✅ PASS |
| API测试 | Chat + Search | ✅ PASS |

### 🐛 Bug修复

| Bug | 修复 |
|-----|------|
| 知识分类页使用硬编码数据 | 已更新为真实统计（14/5/5/2/2）|
