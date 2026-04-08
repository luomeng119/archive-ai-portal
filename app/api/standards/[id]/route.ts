import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, initDatabase, setupFtsTriggers } from '@/lib/db';
import { standards } from '@/lib/db/schema';

export const dynamic = 'force-dynamic';

function ensureDb() {
  const { db, sqlite } = getDb();
  try {
    sqlite.prepare('SELECT COUNT(*) FROM standards').get();
  } catch {
    initDatabase(sqlite);
    setupFtsTriggers(sqlite);
  }
  return { db, sqlite };
}

// GET /api/standards/[id] — 获取单条标准详情
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { db } = ensureDb();

    const item = await db.select().from(standards)
      .where(eq(standards.id, parseInt(id)))
      .get();

    if (!item) {
      return NextResponse.json(
        { error: '未找到该标准规范' },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: item });
  } catch (error) {
    console.error('[API] Standards [id] GET error:', error);
    return NextResponse.json(
      { error: '服务器内部错误', message: (error as Error).message },
      { status: 500 }
    );
  }
}

// PUT /api/standards/[id] — 更新标准规范
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { db } = ensureDb();

    const existing = await db.select().from(standards)
      .where(eq(standards.id, parseInt(id)))
      .get();

    if (!existing) {
      return NextResponse.json(
        { error: '未找到该标准规范' },
        { status: 404 }
      );
    }

    const updateData: any = {};
    const allowedFields = [
      'stdNumber', 'stdName', 'stdType', 'issueDate', 'effectiveDate',
      'department', 'contentSummary', 'fullText', 'isCurrent', 'supersededBy'
    ];
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        if (field === 'issueDate' || field === 'effectiveDate') {
          updateData[field] = body[field] ? new Date(body[field]) : null;
        } else {
          updateData[field] = body[field];
        }
      }
    }

    const result = await db.update(standards)
      .set(updateData)
      .where(eq(standards.id, parseInt(id)))
      .returning()
      .get();

    return NextResponse.json({
      success: true,
      data: result,
      message: '更新成功',
    });
  } catch (error) {
    console.error('[API] Standards [id] PUT error:', error);
    return NextResponse.json(
      { error: '更新失败', message: (error as Error).message },
      { status: 500 }
    );
  }
}

// DELETE /api/standards/[id] — 删除标准规范
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { db } = ensureDb();

    const existing = await db.select().from(standards)
      .where(eq(standards.id, parseInt(id)))
      .get();

    if (!existing) {
      return NextResponse.json(
        { error: '未找到该标准规范' },
        { status: 404 }
      );
    }

    await db.delete(standards).where(eq(standards.id, parseInt(id))).run();

    return NextResponse.json({
      success: true,
      message: '删除成功',
    });
  } catch (error) {
    console.error('[API] Standards [id] DELETE error:', error);
    return NextResponse.json(
      { error: '删除失败', message: (error as Error).message },
      { status: 500 }
    );
  }
}
