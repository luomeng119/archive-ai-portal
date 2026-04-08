import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { knowledge, type Knowledge, type NewKnowledge } from '@/lib/db/schema';

// 强制动态渲染
export const dynamic = 'force-dynamic';

function ensureDb() {
  const { db, sqlite } = getDb();
  try {
    sqlite.prepare('SELECT COUNT(*) FROM knowledge').get();
  } catch {
    const { initDatabase, setupFtsTriggers } = require('@/lib/db');
    initDatabase(sqlite);
    setupFtsTriggers(sqlite);
  }
  return { db, sqlite };
}

// GET /api/knowledge/[id] — 获取知识条目详情
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { db } = ensureDb();

    const item = await db.select().from(knowledge).where(eq(knowledge.id, parseInt(id))).get();

    if (!item) {
      return NextResponse.json(
        { error: '未找到该条目' },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: item });
  } catch (error) {
    console.error('[API] Knowledge GET by ID error:', error);
    return NextResponse.json(
      { error: '服务器内部错误', message: (error as Error).message },
      { status: 500 }
    );
  }
}

// PUT /api/knowledge/[id] — 更新知识条目
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { db } = ensureDb();

    // 检查是否存在
    const existing = await db.select().from(knowledge).where(eq(knowledge.id, parseInt(id))).get();
    if (!existing) {
      return NextResponse.json(
        { error: '未找到该条目' },
        { status: 404 }
      );
    }

    // 构建更新数据（只更新提供的字段）
    const updateData: Partial<NewKnowledge> = {};
    const allowedFields = ['title', 'content', 'category', 'subcategory', 'tags', 'source', 'sourceUrl', 'fileType', 'charCount'] as const;
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        if (field === 'tags' && Array.isArray(body[field])) {
          (updateData as any)[field] = JSON.stringify(body[field]);
        } else {
          (updateData as any)[field] = body[field];
        }
      }
    }

    const result = await db.update(knowledge)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(knowledge.id, parseInt(id)))
      .returning()
      .get();

    return NextResponse.json({
      success: true,
      data: result,
      message: '更新成功',
    });
  } catch (error) {
    console.error('[API] Knowledge PUT error:', error);
    return NextResponse.json(
      { error: '更新失败', message: (error as Error).message },
      { status: 500 }
    );
  }
}

// DELETE /api/knowledge/[id] — 删除知识条目
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { db } = ensureDb();

    // 检查是否存在
    const existing = await db.select().from(knowledge).where(eq(knowledge.id, parseInt(id))).get();
    if (!existing) {
      return NextResponse.json(
        { error: '未找到该条目' },
        { status: 404 }
      );
    }

    await db.delete(knowledge).where(eq(knowledge.id, parseInt(id))).run();
    // FTS 触发器会自动清理

    return NextResponse.json({
      success: true,
      message: '删除成功',
    });
  } catch (error) {
    console.error('[API] Knowledge DELETE error:', error);
    return NextResponse.json(
      { error: '删除失败', message: (error as Error).message },
      { status: 500 }
    );
  }
}
