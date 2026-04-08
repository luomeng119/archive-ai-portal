import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { favorites, knowledge, users as usersTable } from "@/lib/db/schema";
import { eq, and, desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * 收藏一条知识
 * POST /api/favorites
 * Body: { knowledge_id: number, note?: string }
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth) {
      return NextResponse.json({ error: "未登录", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const body = await request.json();
    const { knowledge_id, note } = body;

    if (!knowledge_id || typeof knowledge_id !== 'number') {
      return NextResponse.json({ error: "缺少 knowledge_id", code: "MISSING_ID" }, { status: 400 });
    }

    const { db } = getDb();

    // 验证知识条目存在
    const knowledgeItems = await db.select({ id: knowledge.id }).from(knowledge)
      .where(eq(knowledge.id, knowledge_id)).limit(1);
    if (knowledgeItems.length === 0) {
      return NextResponse.json({ error: "知识条目不存在", code: "NOT_FOUND" }, { status: 404 });
    }

    // 检查是否已收藏
    const existing = await db.select().from(favorites)
      .where(and(eq(favorites.userId, auth.user.userId), eq(favorites.knowledgeId, knowledge_id)))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json({ error: "已收藏", code: "ALREADY_FAVORITED", favorite: existing[0] }, { status: 409 });
    }

    // 创建收藏
    const inserted = await db.insert(favorites).values({
      userId: auth.user.userId,
      knowledgeId: knowledge_id,
      note: note || null,
    }).returning();

    return NextResponse.json({ favorite: inserted[0], message: "收藏成功" }, { status: 201 });
  } catch (error) {
    console.error("[Favorites POST Error]", error);
    // UNIQUE 约束冲突
    if (error instanceof Error && error.message.includes('UNIQUE')) {
      return NextResponse.json({ error: "已收藏", code: "ALREADY_FAVORITED" }, { status: 409 });
    }
    return NextResponse.json({ error: "服务器内部错误", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

/**
 * 获取用户的收藏列表（分页，关联 knowledge 详情）
 * GET /api/favorites?page=1&pageSize=20
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth) {
      return NextResponse.json({ error: "未登录", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const pageSize = Math.min(50, Math.max(1, parseInt(searchParams.get('pageSize') || '20')));
    const offset = (page - 1) * pageSize;

    const { db } = getDb();

    // 查总数
    const allFavs = await db.select({ id: favorites.id }).from(favorites)
      .where(eq(favorites.userId, auth.user.userId));
    const total = allFavs.length;

    // 分页查询 + 关联 knowledge
    const favList = await db.select({
      id: favorites.id,
      note: favorites.note,
      createdAt: favorites.createdAt,
      knowledgeId: favorites.knowledgeId,
      knowledgeTitle: knowledge.title,
      knowledgeCategory: knowledge.category,
      knowledgeTags: knowledge.tags,
    }).from(favorites)
      .innerJoin(knowledge, eq(favorites.knowledgeId, knowledge.id))
      .where(eq(favorites.userId, auth.user.userId))
      .orderBy(desc(favorites.createdAt))
      .offset(offset)
      .limit(pageSize);

    return NextResponse.json({
      favorites: favList.map(f => ({
        id: f.id,
        knowledge_id: f.knowledgeId,
        knowledge_title: f.knowledgeTitle,
        knowledge_category: f.knowledgeCategory,
        knowledge_tags: f.knowledgeTags,
        note: f.note,
        created_at: f.createdAt,
      })),
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    console.error("[Favorites GET Error]", error);
    return NextResponse.json({ error: "服务器内部错误", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
