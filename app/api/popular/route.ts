import { NextResponse } from 'next/server';
import { getDb, initDatabase, setupFtsTriggers } from '@/lib/db';

export const dynamic = 'force-dynamic';

function ensureDb() {
  const instance = getDb();
  try {
    instance.sqlite.prepare('SELECT COUNT(*) FROM knowledge').get();
  } catch {
    const { createDb } = require('@/lib/db');
    const db = createDb();
    initDatabase(db.sqlite);
    setupFtsTriggers(db.sqlite);
    return db;
  }
  return instance;
}

/**
 * GET /api/popular
 * 
 * Query params:
 *   type=searches  → Top 10 热门搜索词
 *   type=knowledge → Top 10 热门知识（按更新时间排序）
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'searches';
    const { sqlite } = ensureDb();

    if (type === 'searches') {
      // Top 10 热门搜索词
      const rows = sqlite.prepare(`
        SELECT keyword, search_count, last_searched
        FROM search_stats
        ORDER BY search_count DESC, last_searched DESC
        LIMIT 10
      `).all() as any[];

      return NextResponse.json({
        type: 'searches',
        data: rows.map((r) => ({
          keyword: r.keyword,
          search_count: r.search_count,
          last_searched: r.last_searched,
        })),
      });
    }

    if (type === 'knowledge') {
      // Top 10 热门知识（按 updatedAt 排序）
      const rows = sqlite.prepare(`
        SELECT id, title, category, subcategory, updated_at
        FROM knowledge
        ORDER BY updated_at DESC
        LIMIT 10
      `).all() as any[];

      return NextResponse.json({
        type: 'knowledge',
        data: rows.map((r) => ({
          id: r.id,
          title: r.title,
          category: r.category,
          subcategory: r.subcategory,
          updated_at: r.updated_at,
        })),
      });
    }

    // 返回全部（默认）
    const searchRows = sqlite.prepare(`
      SELECT keyword, search_count FROM search_stats
      ORDER BY search_count DESC LIMIT 10
    `).all() as any[];

    const knowledgeRows = sqlite.prepare(`
      SELECT id, title, category FROM knowledge
      ORDER BY updated_at DESC LIMIT 10
    `).all() as any[];

    return NextResponse.json({
      searches: searchRows,
      knowledge: knowledgeRows,
    });
  } catch (error) {
    console.error('[Popular API] Error:', error);
    return NextResponse.json(
      { error: '服务器错误', message: (error as Error).message },
      { status: 500 }
    );
  }
}
