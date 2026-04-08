import { NextRequest, NextResponse } from "next/server";
import { runWorkflow } from "@/lib/langgraph/workflow";
import { validateApiKey, checkRateLimit, logChatRequest, getClientIp } from "@/lib/chat-guard";
import { authenticateRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { chatSessions, chatMessages } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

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
      return NextResponse.json(
        { error: "消息不能为空", code: "EMPTY_MESSAGE" },
        { status: 400 }
      );
    }

    if (message.length > 2000) {
      return NextResponse.json(
        { error: "消息长度不能超过2000字符", code: "MESSAGE_TOO_LONG" },
        { status: 400 }
      );
    }

    // 调用智能体工作流
    const { response, sources, metadata } = await runWorkflow(message, history);

    const totalElapsed = Date.now() - startTime;

    // ===== 对话历史持久化（已登录用户）=====
    let savedSessionId: number | null = null;
    const auth = await authenticateRequest(request);
    if (auth) {
      try {
        const { db } = getDb();
        // 创建或复用最近的活跃 session（5分钟内的）
        const recentSessions = await db.select().from(chatSessions)
          .where(eq(chatSessions.userId, auth.user.userId))
          .orderBy(desc(chatSessions.updatedAt))
          .limit(1);

        const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
        let sessionId: number;

        if (recentSessions.length > 0 && recentSessions[0].updatedAt! > fiveMinAgo) {
          // 复用现有 session
          sessionId = recentSessions[0].id!;
          const newCount = (recentSessions[0].messageCount || 0) + 2;
          await db.update(chatSessions).set({
            messageCount: newCount,
            updatedAt: new Date(),
            title: recentSessions[0].messageCount === 0 ? message.slice(0, 50) : recentSessions[0].title,
          }).where(eq(chatSessions.id, sessionId));
        } else {
          // 创建新 session
          const inserted = await db.insert(chatSessions).values({
            userId: auth.user.userId,
            title: message.slice(0, 50),
            messageCount: 2,
          }).returning();
          sessionId = inserted[0].id!;
        }
        savedSessionId = sessionId;

        // 保存用户消息
        await db.insert(chatMessages).values({
          sessionId,
          role: 'user',
          content: message,
        });
        // 保存 AI 回复
        await db.insert(chatMessages).values({
          sessionId,
          role: 'assistant',
          content: response,
          sources: sources ? JSON.stringify(sources) : null,
          metadata: metadata ? JSON.stringify(metadata) : null,
        });
      } catch (dbErr) {
        console.error('[Chat] 保存对话历史失败（不影响主流程）:', dbErr);
      }
    }

    // ===== 日志记录（不记录对话内容）=====
    logChatRequest({
      intent: metadata?.intent,
      elapsedMs: totalElapsed,
      responseChars: response?.length || 0,
      ip: clientIp,
    });

    return NextResponse.json({
      response,
      sources,
      metadata: {
        ...metadata,
        total_elapsed_ms: totalElapsed,
        ...(savedSessionId ? { session_id: savedSessionId } : {}),
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const elapsed = Date.now() - startTime;
    console.error("[Chat API Error]", {
      error: error instanceof Error ? error.message : String(error),
      elapsed_ms: elapsed,
    });

    // 区分不同错误类型
    const errMsg = error instanceof Error ? error.message : String(error);

    if (errMsg.includes("API Key") || errMsg.includes("DEEPSEEK")) {
      return NextResponse.json(
        { error: "AI 服务暂时不可用，请稍后再试", code: "AI_CONFIG_ERROR" },
        { status: 503 }
      );
    }

    if (errMsg.includes("timeout") || errMsg.includes("Timeout")) {
      return NextResponse.json(
        { error: "AI 回答超时，请稍后重试", code: "TIMEOUT" },
        { status: 504 }
      );
    }

    return NextResponse.json(
      { error: "服务器繁忙，请稍后再试", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
