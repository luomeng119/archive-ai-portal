import { NextRequest } from "next/server";
import { runWorkflow } from "@/lib/langgraph/workflow";
import { chatCompletionStream } from "@/lib/deepseek";
import { validateApiKey, checkRateLimit, logChatRequest, getClientIp } from "@/lib/chat-guard";
import { authenticateRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { chatSessions, chatMessages } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * SSE 流式聊天接口
 * 
 * 使用: fetch('/api/chat/stream', { method: 'POST', body: JSON.stringify({ message: '...' }) })
 *       .then(r => { const reader = r.body.getReader(); ... })
 * 
 * 返回: text/event-stream 格式
 *   data: {"type": "thinking", "text": "..."}
 *   data: {"type": "content", "text": "片段"}
 *   data: {"type": "sources", "sources": [...]}
 *   data: {"type": "done", "metadata": {...}}
 *   data: [DONE]
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();
  const clientIp = getClientIp(request);

  // ===== 安全防护：API Key 校验 =====
  const authError = validateApiKey(request);
  if (authError) return authError;

  // ===== 安全防护：限流 =====
  const rateLimitError = checkRateLimit(request);
  if (rateLimitError) return rateLimitError;

  try {
    const body = await request.json();
    const { message, history = [] } = body;

    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return new Response(
        JSON.stringify({ error: "消息不能为空", code: "EMPTY_MESSAGE" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (message.length > 2000) {
      return new Response(
        JSON.stringify({ error: "消息长度不能超过2000字符", code: "MESSAGE_TOO_LONG" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // 构建工作流上下文（复用 workflow 的检索和 prompt 构建）
    
    // 1. 意图识别 + 知识检索（同步，很快）
    const { recognizeIntent, retrieve } = await import("../../../../lib/langgraph/workflow");
    const intent = await recognizeIntent(message);
    const docs = await retrieve(message, 5);
    
    // 2. 构建消息数组（与 workflow.ts 保持一致）
    const SYSTEM_PROMPT = `你是"档案AI共学社"的智能助手，精通中国档案管理法规体系。

## 身份定位
你的名称是"档案AI助手"，你的职责是帮助用户解决档案管理领域的专业问题。

## 核心知识库
- 《中华人民共和国档案法》（2020年修订）及其实施办法
- 国家标准（GB/T 系列）：照片档案、电子文件归档、档案数字化、档案服务外包等
- 行业标准（DA/T 系列）：归档整理规则、术语定义、登记备份、开放审核等
- 地方档案法规

## 回答规则
1. 必须基于知识库回答，不编造法规条款号。不确定时明确说"这个问题超出了我的知识范围"
2. 引用时标注具体标准号，如"根据 DA/T 22-2015 第X条"
3. 专业术语首次出现时用括号解释，如"全宗（档案馆对所接收档案的分类单位）"
4. 回答结构：结论先行 → 法规依据 → 具体说明 → 操作建议
5. 使用分级标题、列表、表格组织答案，突出重点

## Few-shot 示例

**示例1：档案保管期限**
用户问："档案保管期限30年和永久有什么区别？"

回答：
## 档案保管期限的区别

### 结论
- 永久保存：具有永久保存价值的档案
- 30年保存：具有长期保存价值的档案

### 法规依据
根据 DA/T 22-2015《归档文件整理规则》，保管期限划分为永久和定期（30年/10年）。

### 具体说明
| 区别 | 永久 | 30年 |
|------|------|------|
| 保存时间 | 无限期 | 30年后可销毁 |
| 移交档案馆 | 必须 | 视情况 |

### 操作建议
1. 编制"保管期限表"作为划分依据
2. 涉及员工权益的档案应永久保存

---
📚 参考来源：DA/T 22-2015 归档文件整理规则（行标）

**示例2：电子文件归档**
用户问："电子文件归档的具体流程是什么？"

回答：
## 电子文件归档流程

### 结论
电子文件归档需经过：收集 → 整理 → 鉴定 → 录入元数据 → 归档保存 五个步骤。

### 法规依据
根据 GB/T 18894-2016《电子文件归档与电子档案管理规范》第5.1条，归档应遵循真实性、完整性、可用性、安全性原则。

### 具体流程
1. 收集：按年度/机构收集电子文件
2. 整理：按"件"为单位，按保管期限-机构-年度分类
3. 鉴定：审核电子文件的真实性、完整性、可用性
4. 录入元数据：填写责任者、时间、机构等
5. 归档保存：刻入光盘或存入系统，备份3份

---
📚 参考来源：GB/T 18894-2016 电子文件归档与电子档案管理规范（国标）

## 语气风格
- 专业但不晦涩，权威但有温度
- 面向实际档案工作者，提供可操作的建议
- 不确定时诚实说明，不编造内容`;

    // 上下文摘要
    const contextParts = docs.map((d, i) => {
      const content = d.document.content?.slice(0, 1500) || "";
      return `【参考资料${i + 1}】《${d.document.title}》（${d.document.metadata?.category || "未分类"}）\n${content}`;
    });
    
    const messages: Array<{ role: "system" | "user"; content: string }> = [
      { role: "system" as const, content: SYSTEM_PROMPT },
    ];
    
    if (contextParts.length > 0) {
      messages.push({ 
        role: "system" as const, 
        content: `以下是档案知识库中检索到的相关资料：\n\n${contextParts.join("\n\n")}` 
      });
    }
    
    messages.push(...history.slice(-6));
    messages.push({ role: "user" as const, content: message });

    // 3. 创建 SSE 流
    const encoder = new TextEncoder();
    
    // 提前检查认证（用于后续保存历史）
    const authPreCheck = await authenticateRequest(request);
    const userIdForHistory = authPreCheck?.user.userId ?? null;
    
    const stream = new ReadableStream({
      async start(controller) {
        let savedSessionId: number | null = null;
        try {
          // 发送 thinking 提示
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "thinking", text: "正在思考..." })}\n\n`));
          
          let fullContent = "";
          
          // 流式调用 DeepSeek
          for await (const chunk of chatCompletionStream(messages)) {
            fullContent += chunk;
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "content", text: chunk })}\n\n`));
          }
          
          const elapsedMs = Date.now() - startTime;
          
          // ===== 对话历史持久化（已登录用户）=====
          if (userIdForHistory && fullContent) {
            try {
              const { db: historyDb } = getDb();
              const recentSess = await historyDb.select().from(chatSessions)
                .where(eq(chatSessions.userId, userIdForHistory))
                .orderBy(desc(chatSessions.updatedAt)).limit(1);
              
              const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
              let sid: number;
              if (recentSess.length > 0 && recentSess[0].updatedAt! > fiveMinAgo) {
                sid = recentSess[0].id!;
                await historyDb.update(chatSessions).set({
                  messageCount: (recentSess[0].messageCount || 0) + 2,
                  updatedAt: new Date(),
                  title: recentSess[0].messageCount === 0 ? message.slice(0, 50) : recentSess[0].title,
                }).where(eq(chatSessions.id, sid));
              } else {
                const ins = await historyDb.insert(chatSessions).values({
                  userId: userIdForHistory,
                  title: message.slice(0, 50),
                  messageCount: 2,
                }).returning();
                sid = ins[0].id!;
              }
              savedSessionId = sid;
              await historyDb.insert(chatMessages).values({ sessionId: sid, role: 'user', content: message });
              await historyDb.insert(chatMessages).values({
                sessionId: sid, role: 'assistant', content: fullContent,
                sources: docs.length > 0 ? JSON.stringify(docs.map(d => ({ id: d.document.id, title: d.document.title }))) : null,
                metadata: JSON.stringify({ intent: intent.type, elapsed_ms: elapsedMs }),
              });
            } catch (dbErr) {
              console.error('[Chat Stream] 保存对话历史失败:', dbErr);
            }
          }
          
          // ===== 日志记录（不记录对话内容）=====
          logChatRequest({
            intent: intent.type,
            elapsedMs: elapsedMs,
            responseChars: fullContent.length,
            ip: clientIp,
          });
          
          // 发送 sources 和 metadata（含 id 用于跳转链接）
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: "sources",
            sources: docs.map((d) => ({
              id: d.document.id,
              title: d.document.title,
              category: d.document.metadata?.category || "未分类",
              score: parseFloat((d.score * 100).toFixed(1)),
            })),
          })}\n\n`));
          
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: "done",
            metadata: {
              intent: intent.type,
              confidence: intent.confidence,
              retrieved_docs: docs.length,
              used_context: docs.length > 0,
              response_chars: fullContent.length,
              elapsed_ms: elapsedMs,
              ...(savedSessionId ? { session_id: savedSessionId } : {}),
            },
          })}\n\n`));
          
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
          
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          console.error("[Chat Stream Error]", errMsg);
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: "error",
            error: "服务器繁忙，请稍后再试",
          })}\n\n`));
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });

  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("[Chat Stream Error]", errMsg);
    
    return new Response(
      JSON.stringify({ error: "服务器繁忙，请稍后再试", code: "INTERNAL_ERROR" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
