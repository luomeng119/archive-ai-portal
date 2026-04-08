import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { favorites } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * 取消收藏
 * DELETE /api/favorites/[knowledgeId]
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ knowledgeId: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth) {
      return NextResponse.json({ error: "未登录", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const { knowledgeId } = await params;
    const kid = parseInt(knowledgeId);
    if (isNaN(kid)) {
      return NextResponse.json({ error: "无效的 knowledge_id", code: "INVALID_ID" }, { status: 400 });
    }

    const { db } = getDb();
    const result = await db.delete(favorites)
      .where(and(eq(favorites.userId, auth.user.userId), eq(favorites.knowledgeId, kid)));

    // Drizzle returns RunResult with changes count
    // If no rows deleted, the favorite didn't exist
    return NextResponse.json({ ok: true, message: "已取消收藏" });
  } catch (error) {
    console.error("[Delete Favorite Error]", error);
    return NextResponse.json({ error: "服务器内部错误", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
