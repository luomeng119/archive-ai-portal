import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { chatSessions } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * 获取用户的对话列表（分页）
 * GET /api/chat/sessions?page=1&pageSize=20
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth) {
      return NextResponse.json(
        { error: "未登录", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const pageSize = Math.min(50, Math.max(1, parseInt(searchParams.get('pageSize') || '20')));
    const offset = (page - 1) * pageSize;

    const { db } = getDb();
    
    // 查总数
    const countResult = await db.select({ count: chatSessions.id })
      .from(chatSessions)
      .where(eq(chatSessions.userId, auth.user.userId));
    
    const total = countResult.length;

    // 查分页数据
    const sessions = await db.select({
      id: chatSessions.id,
      title: chatSessions.title,
      messageCount: chatSessions.messageCount,
      createdAt: chatSessions.createdAt,
      updatedAt: chatSessions.updatedAt,
    }).from(chatSessions)
      .where(eq(chatSessions.userId, auth.user.userId))
      .orderBy(desc(chatSessions.updatedAt))
      .offset(offset)
      .limit(pageSize);

    return NextResponse.json({
      sessions,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error("[Chat Sessions Error]", error);
    return NextResponse.json(
      { error: "服务器内部错误", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
