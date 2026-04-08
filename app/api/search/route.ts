import { NextRequest, NextResponse } from 'next/server';
import { getDb, initDatabase, setupFtsTriggers } from '@/lib/db';

// 强制动态渲染
export const dynamic = 'force-dynamic';

interface SearchResult {
  id: number;
  title: string;
  category: string;
  snippet: string;
  score: number;
}

// GET /api/search — FTS5 混合检索（标题加权 + 分类过滤）
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get('q') || '').trim();
    const category = (searchParams.get('category') || '').trim();

    if (!query) {
      return NextResponse.json({
        results: [],
        total: 0,
        query: '',
        category: category || '全部',
      });
    }

    // 初始化数据库
    let dbInstance: ReturnType<typeof getDb>;
    try {
      dbInstance = getDb();
      // 检查表是否存在
      dbInstance.sqlite.prepare('SELECT COUNT(*) FROM knowledge').get();
    } catch {
      const { createDb } = require('@/lib/db');
      dbInstance = createDb();
      initDatabase(dbInstance.sqlite);
      setupFtsTriggers(dbInstance.sqlite);
    }
    const { sqlite } = dbInstance;

    // 记录搜索词统计
    try {
      const existingStat = sqlite.prepare(
        'SELECT * FROM search_stats WHERE keyword = ?'
      ).get(query) as any;

      if (existingStat) {
        sqlite.prepare(
          'UPDATE search_stats SET search_count = search_count + 1, last_searched = CURRENT_TIMESTAMP WHERE id = ?'
        ).run(existingStat.id);
      } else {
        sqlite.prepare(
          'INSERT INTO search_stats (keyword, search_count) VALUES (?, 1)'
        ).run(query);
      }
    } catch {
      // 统计失败不影响主流程
    }

    // FTS5 混合检索：使用子查询（避免 better-sqlite3 的 FTS5 alias 问题）
    let results: SearchResult[] = [];

    try {
      // 构建 FTS5 子查询
      let ftsSubSql = `SELECT rowid FROM knowledge_fts WHERE knowledge_fts MATCH ?`;
      const ftsParams: any[] = [query + '*'];

      // 主查询：BM25 排序 + 标题加权
      let mainSql = `
        SELECT k.id, k.title, k.category,
               substr(k.content, 1, 300) as snippet,
               CASE WHEN k.title LIKE ? THEN 1 ELSE 0 END as title_boost
        FROM knowledge k
        WHERE k.id IN (${ftsSubSql})
      `;
      const mainParams: any[] = [...ftsParams, `%${query}%`];

      // 分类过滤
      if (category && category !== '全部') {
        mainSql += ` AND k.category = ?`;
        mainParams.push(category);
      }

      // 排序：标题匹配优先，然后按 ID 排序（FTS5 默认按相关性排序）
      mainSql += ` ORDER BY title_boost DESC, k.id LIMIT 50`;

      const rows = sqlite.prepare(mainSql).all(...mainParams) as any[];

      results = rows.map((row, index) => ({
        id: row.id,
        title: row.title,
        category: row.category,
        snippet: highlightKeywords(row.snippet || '', query),
        score: calculateScore(row.title_boost, index),
      }));
    } catch (ftsError) {
      console.error('[Search] FTS5 error, falling back to LIKE:', ftsError);

      // FTS5 回退到 LIKE 搜索
      let likeSql = `
        SELECT id, title, category, substr(content, 1, 300) as snippet
        FROM knowledge WHERE title LIKE ? OR content LIKE ?
      `;
      const likeParams: any[] = [`%${query}%`, `%${query}%`];

      if (category && category !== '全部') {
        likeSql += ` AND category = ?`;
        likeParams.push(category);
      }

      likeSql += ` ORDER BY CASE WHEN title LIKE ? THEN 0 ELSE 1 END, id DESC LIMIT 50`;
      likeParams.push(`%${query}%`);

      const likeRows = sqlite.prepare(likeSql).all(...likeParams) as any[];
      results = likeRows.map((row, index) => ({
        id: row.id,
        title: row.title,
        category: row.category,
        snippet: highlightKeywords(row.snippet || '', query),
        score: row.title?.includes(query) ? 100 - index : 50 - index,
      }));
    }

    return NextResponse.json({
      results,
      total: results.length,
      query,
      category: category || '全部',
    });
  } catch (error) {
    console.error('[Search API] Error:', error);
    return NextResponse.json(
      { error: '服务器错误', message: (error as Error).message },
      { status: 500 }
    );
  }
}

// 关键词高亮（用 <mark> 标签包裹）
function highlightKeywords(text: string, query: string): string {
  if (!text || !query) return text || '';
  try {
    const words = query.trim().split(/\s+/).filter(w => w.length > 0);
    let result = text;
    for (const word of words) {
      // 转义正则特殊字符
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      result = result.replace(new RegExp(escaped, 'gi'), (match) => `<mark>${match}</mark>`);
    }
    return result;
  } catch {
    return text;
  }
}

// 计算综合得分
function calculateScore(titleBoost: number, index: number): number {
  const baseScore = 70; // 基础分
  const boostBonus = titleBoost * 30; // 标题匹配加 30 分
  const rankPenalty = index * 0.5;     // 排名越靠前分数越高
  return Math.round(baseScore + boostBonus - rankPenalty);
}
