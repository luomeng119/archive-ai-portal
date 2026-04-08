import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { chatSessions, chatMessages } from "@/lib/db/schema";
import { eq, and, asc } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * 获取某对话的消息记录
 * GET /api/chat/sessions/[id]/messages
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth) {
      return NextResponse.json({ error: "未登录", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const { id } = await params;
    const sessionId = parseInt(id);
    if (isNaN(sessionId)) {
      return NextResponse.json({ error: "无效的 session ID", code: "INVALID_ID" }, { status: 400 });
    }

    const { db } = getDb();

    // 验证 session 归属
    const sessions = await db.select().from(chatSessions)
      .where(and(eq(chatSessions.id, sessionId), eq(chatSessions.userId, auth.user.userId)))
      .limit(1);

    if (sessions.length === 0) {
      return NextResponse.json({ error: "对话不存在", code: "NOT_FOUND" }, { status: 404 });
    }

    // 查消息
    const messages = await db.select({
      id: chatMessages.id,
      role: chatMessages.role,
      content: chatMessages.content,
      sources: chatMessages.sources,
      metadata: chatMessages.metadata,
      createdAt: chatMessages.createdAt,
    }).from(chatMessages)
      .where(eq(chatMessages.sessionId, sessionId))
      .orderBy(asc(chatMessages.createdAt));

    return NextResponse.json({
      session: sessions[0],
      messages,
    });
  } catch (error) {
    console.error("[Chat Messages Error]", error);
    return NextResponse.json({ error: "服务器内部错误", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

/**
 * 删除某条对话
 * DELETE /api/chat/sessions/[id]
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth) {
      return NextResponse.json({ error: "未登录", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const { id } = await params;
    const sessionId = parseInt(id);
    if (isNaN(sessionId)) {
      return NextResponse.json({ error: "无效的 session ID", code: "INVALID_ID" }, { status: 400 });
    }

    const { db } = getDb();

    // 验证归属并删除（先删消息再删 session）
    const sessions = await db.select().from(chatSessions)
      .where(and(eq(chatSessions.id, sessionId), eq(chatSessions.userId, auth.user.userId)))
      .limit(1);

    if (sessions.length === 0) {
      return NextResponse.json({ error: "对话不存在", code: "NOT_FOUND" }, { status: 404 });
    }

    await db.delete(chatMessages).where(eq(chatMessages.sessionId, sessionId));
    await db.delete(chatSessions).where(eq(chatSessions.id, sessionId));

    return NextResponse.json({ ok: true, message: "对话已删除" });
  } catch (error) {
    console.error("[Delete Session Error]", error);
    return NextResponse.json({ error: "服务器内部错误", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
