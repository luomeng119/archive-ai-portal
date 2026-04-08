import { NextRequest, NextResponse } from 'next/server';
import { eq, desc, count, sql, inArray } from 'drizzle-orm';
import { getDb, initDatabase, setupFtsTriggers } from '@/lib/db';
import { knowledge, type Knowledge } from '@/lib/db/schema';

// 强制动态渲染
export const dynamic = 'force-dynamic';

// 初始化数据库（首次请求时）
function ensureDb() {
  const { db, sqlite } = getDb();
  try {
    sqlite.prepare('SELECT COUNT(*) FROM knowledge').get();
  } catch {
    initDatabase(sqlite);
    setupFtsTriggers(sqlite);
  }
  return { db, sqlite };
}

interface KnowledgeListItem extends Omit<Knowledge, 'content'> {
  content_preview?: string;
}

// GET /api/knowledge — 知识库列表（支持分页/搜索/分类筛选/统计）
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const { db, sqlite } = ensureDb();

    // 统计接口
    if (action === 'stats') {
      const [totalResult, categoryResults] = await Promise.all([
        db.select({ count: count() }).from(knowledge).get(),
        db.select({
          category: knowledge.category,
          count: count(),
        }).from(knowledge).groupBy(knowledge.category).all(),
      ]);

      return NextResponse.json({
        total_records: totalResult?.count || 0,
        categories: Object.fromEntries(
          categoryResults.map((r) => [r.category, r.count])
        ),
      });
    }

    // 列表接口
    const category = searchParams.get('category') || '';
    const search = (searchParams.get('search') || '').trim();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20')));
    const sortBy = searchParams.get('sort') || 'updated_at';
    const sortOrder = searchParams.get('order') || 'desc';

    let results: Knowledge[];
    let total: number;

    // 搜索模式：使用 FTS5 原生查询（更高效）
    if (search) {
      const ftsQuery = `
        SELECT k.id FROM knowledge_fts fts
        JOIN knowledge k ON k.id = fts.rowid
        WHERE fts MATCH ?
        ${category && category !== '全部' ? 'AND k.category = ?' : ''}
        ORDER BY bm25(fts)
        LIMIT 200
      `;
      const params: any[] = [search + '*'];
      if (category && category !== '全部') params.push(category);

      try {
        const ftsRows = sqlite.prepare(ftsQuery).all(...params) as any[];
        const ftsIds = ftsRows.map((r) => r.id);

        if (ftsIds.length === 0) {
          return NextResponse.json({
            data: [],
            pagination: { page, limit, total: 0, total_pages: 0 },
          });
        }

        // 用 Drizzle inArray 过滤
        total = (await db.select({ count: count() })
          .from(knowledge)
          .where(inArray(knowledge.id, ftsIds))
          .get())?.count || 0;

        const orderCol = sortBy === 'title' ? knowledge.title :
                         sortBy === 'created_at' ? knowledge.createdAt :
                         knowledge.updatedAt;
        results = await db.select().from(knowledge)
          .where(inArray(knowledge.id, ftsIds))
          .orderBy(sortOrder === 'asc' ? orderCol : desc(orderCol as any))
          .limit(limit)
          .offset((page - 1) * limit)
          .all();
      } catch (ftsError) {
        console.error('[API] FTS5 error, falling back to LIKE:', ftsError);
        // 回退到 LIKE 搜索
        const likeFilter = sql`${knowledge.title} LIKE ${'%' + search + '%'} OR ${knowledge.content} LIKE ${'%' + search + '%'}`;
        const whereClause = category && category !== '全部'
          ? sql`${eq(knowledge.category, category)} AND (${likeFilter})`
          : likeFilter;

        const [{ count: totalCount }] = await db.select({ count: count() })
          .from(knowledge).where(whereClause as any).all();
        total = totalCount;

        const orderCol = sortBy === 'title' ? knowledge.title :
                         sortBy === 'created_at' ? knowledge.createdAt :
                         knowledge.updatedAt;
        results = await db.select().from(knowledge)
          .where(whereClause as any)
          .orderBy(sortOrder === 'asc' ? orderCol : desc(orderCol as any))
          .limit(limit)
          .offset((page - 1) * limit)
          .all();
      }
    } else {
      // 非搜索模式：普通分页查询
      let whereClause: any;
      if (category && category !== '全部') {
        whereClause = eq(knowledge.category, category);
      }

      const countResult = whereClause
        ? await db.select({ total: count() }).from(knowledge).where(whereClause).get()
        : await db.select({ total: count() }).from(knowledge).get();
      total = countResult?.total || 0;

      const orderCol = sortBy === 'title' ? knowledge.title :
                       sortBy === 'created_at' ? knowledge.createdAt :
                       knowledge.updatedAt;
      const query = db.select().from(knowledge).$dynamic();

      if (whereClause) {
        (query as any).where(whereClause);
      }
      results = await (query as any)
        .orderBy(sortOrder === 'asc' ? orderCol : desc(orderCol as any))
        .limit(limit)
        .offset((page - 1) * limit)
        .all();
    }

    // 返回列表时去掉完整内容，只保留摘要
    const listItems = results.map((r) => ({
      ...r,
      content_preview: r.content.slice(0, 300).replace(/\n/g, ' ') + (r.content.length > 300 ? '...' : ''),
      content: undefined as unknown as string,
    }));

    return NextResponse.json({
      data: listItems,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('[API] Knowledge GET error:', error);
    return NextResponse.json(
      { error: '服务器内部错误', message: (error as Error).message },
      { status: 500 }
    );
  }
}

// POST /api/knowledge — 新增知识条目
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { db } = ensureDb();

    const { title, content, category, subcategory, tags, source, sourceUrl, fileType, charCount } = body;

    if (!title || !content || !category) {
      return NextResponse.json(
        { error: '缺少必填字段：title, content, category' },
        { status: 400 }
      );
    }

    const result = await db.insert(knowledge).values({
      title,
      content,
      category,
      subcategory: subcategory || null,
      tags: tags ? JSON.stringify(tags) : null,
      source: source || null,
      sourceUrl: sourceUrl || null,
      fileType: fileType || null,
      charCount: charCount || null,
    }).returning().get();

    // FTS 触发器会自动同步

    return NextResponse.json({
      success: true,
      data: result,
      message: '创建成功',
    }, { status: 201 });
  } catch (error) {
    console.error('[API] Knowledge POST error:', error);
    return NextResponse.json(
      { error: '创建失败', message: (error as Error).message },
      { status: 500 }
    );
  }
}
