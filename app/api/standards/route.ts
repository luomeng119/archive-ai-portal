import { NextRequest, NextResponse } from 'next/server';
import { eq, desc, count, like, or, sql } from 'drizzle-orm';
import { getDb, initDatabase, setupFtsTriggers } from '@/lib/db';
import { standards, type Standard } from '@/lib/db/schema';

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

// GET /api/standards — 标准规范列表
// Query params: type (国标/行标/地标/部令), q (搜索), page, size
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const { db } = ensureDb();

    const type = searchParams.get('type') || '';
    const q = (searchParams.get('q') || '').trim();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const size = Math.min(100, Math.max(1, parseInt(searchParams.get('size') || '20')));

    let whereClause: any;
    const conditions: any[] = [];

    // 按类型筛选
    if (type && type !== '全部') {
      conditions.push(eq(standards.stdType, type));
    }

    // 搜索（编号、名称、部门、全文）
    if (q) {
      conditions.push(
        or(
          like(standards.stdNumber, `%${q}%`),
          like(standards.stdName, `%${q}%`),
          like(standards.department, `%${q}%`),
          like(standards.fullText, `%${q}%`),
          like(standards.contentSummary, `%${q}%`)
        )
      );
    }

    if (conditions.length > 0) {
      whereClause = sql.join(conditions, sql` AND `);
    }

    // 总数
    const totalResult = whereClause
      ? await db.select({ count: count() }).from(standards).where(whereClause).get()
      : await db.select({ count: count() }).from(standards).get();
    const total = totalResult?.count || 0;

    // 列表
    const results = await (async () => {
      const query = db.select().from(standards).$dynamic();
      if (whereClause) (query as any).where(whereClause);
      return await query
        .orderBy(desc(standards.createdAt))
        .limit(size)
        .offset((page - 1) * size)
        .all();
    })();

    return NextResponse.json({
      data: results,
      pagination: {
        page,
        size,
        total,
        total_pages: Math.ceil(total / size),
      },
    });
  } catch (error) {
    console.error('[API] Standards GET error:', error);
    return NextResponse.json(
      { error: '服务器内部错误', message: (error as Error).message },
      { status: 500 }
    );
  }
}

// POST /api/standards — 新增标准规范
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { db } = ensureDb();

    const {
      stdNumber, stdName, stdType, issueDate, effectiveDate,
      department, contentSummary, fullText, isCurrent, supersededBy
    } = body;

    if (!stdNumber || !stdName || !stdType) {
      return NextResponse.json(
        { error: '缺少必填字段：stdNumber, stdName, stdType' },
        { status: 400 }
      );
    }

    const result = await db.insert(standards).values({
      stdNumber,
      stdName,
      stdType,
      issueDate: issueDate ? new Date(issueDate) : null,
      effectiveDate: effectiveDate ? new Date(effectiveDate) : null,
      department: department || null,
      contentSummary: contentSummary || null,
      fullText: fullText || null,
      isCurrent: isCurrent !== undefined ? isCurrent : true,
      supersededBy: supersededBy || null,
    }).returning().get();

    return NextResponse.json({
      success: true,
      data: result,
      message: '创建成功',
    }, { status: 201 });
  } catch (error) {
    console.error('[API] Standards POST error:', error);
    return NextResponse.json(
      { error: '创建失败', message: (error as Error).message },
      { status: 500 }
    );
  }
}
