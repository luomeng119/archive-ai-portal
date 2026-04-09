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
  source?: 'knowledge' | 'standards';
}

// GET /api/search — FTS5 混合检索（knowledge + standards 双表搜索）
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get('q') || searchParams.get('keyword') || '').trim();
    const category = (searchParams.get('category') || '').trim();
    const source = (searchParams.get('source') || '').trim(); // knowledge / standards / all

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
      const existingStat = sqlite.prepare('SELECT * FROM search_stats WHERE keyword = ?').get(query) as any;
      if (existingStat) {
        sqlite.prepare('UPDATE search_stats SET search_count = search_count + 1, last_searched = CURRENT_TIMESTAMP WHERE id = ?').run(existingStat.id);
      } else {
        sqlite.prepare('INSERT INTO search_stats (keyword, search_count) VALUES (?, 1)').run(query);
      }
    } catch { /* ignore */ }

    let results: SearchResult[] = [];

    // 搜索 knowledge 表
    if (!source || source === 'all' || source === 'knowledge') {
      results.push(...searchKnowledge(sqlite, query, category));
    }

    // 搜索 standards 表
    if (!source || source === 'all' || source === 'standards') {
      results.push(...searchStandards(sqlite, query, category));
    }

    // 合并去重（standards和knowledge可能有相同内容）
    const seen = new Set<string>();
    const unique = results.filter(r => {
      const key = `${r.source}_${r.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // 按score降序排序
    unique.sort((a, b) => b.score - a.score);

    // 限制50条
    return NextResponse.json({
      results: unique.slice(0, 50),
      total: unique.length,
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

// 搜索 knowledge 表（FTS5）
function searchKnowledge(sqlite: any, query: string, category: string): SearchResult[] {
  const results: SearchResult[] = [];
  try {
    let ftsSubSql = `SELECT rowid FROM knowledge_fts WHERE knowledge_fts MATCH ?`;
    const ftsParams: any[] = [query + '*'];

    let mainSql = `
      SELECT k.id, k.title, k.category,
             substr(k.content, 1, 300) as snippet,
             CASE WHEN k.title LIKE ? THEN 1 ELSE 0 END as title_boost
      FROM knowledge k
      WHERE k.id IN (${ftsSubSql})
    `;
    const mainParams: any[] = [...ftsParams, `%${query}%`];

    if (category && category !== '全部') {
      mainSql += ` AND k.category = ?`;
      mainParams.push(category);
    }

    mainSql += ` ORDER BY title_boost DESC, k.id LIMIT 50`;
    const rows = sqlite.prepare(mainSql).all(...mainParams) as any[];

    rows.forEach((row, index) => {
      results.push({
        id: row.id,
        title: row.title,
        category: row.category,
        snippet: highlightKeywords(row.snippet || '', query),
        score: calculateScore(row.title_boost, index),
        source: 'knowledge',
      });
    });
  } catch (e) {
    console.error('[Search] Knowledge FTS5 error, fallback to LIKE:', e);
    try {
      let likeSql = `SELECT id, title, category, substr(content, 1, 300) as snippet FROM knowledge WHERE title LIKE ? OR content LIKE ?`;
      const likeParams: any[] = [`%${query}%`, `%${query}%`];
      if (category && category !== '全部') {
        likeSql += ` AND category = ?`;
        likeParams.push(category);
      }
      likeSql += ` ORDER BY CASE WHEN title LIKE ? THEN 0 ELSE 1 END, id DESC LIMIT 50`;
      likeParams.push(`%${query}%`);
      const likeRows = sqlite.prepare(likeSql).all(...likeParams) as any[];
      likeRows.forEach((row, index) => {
        results.push({
          id: row.id, title: row.title, category: row.category,
          snippet: highlightKeywords(row.snippet || '', query),
          score: row.title?.includes(query) ? 100 - index : 50 - index,
          source: 'knowledge',
        });
      });
    } catch { /* ignore */ }
  }
  return results;
}

// 搜索 standards 表（LIKE全文搜索）
function searchStandards(sqlite: any, query: string, category: string): SearchResult[] {
  const results: SearchResult[] = [];
  try {
    let sql = `
      SELECT id, std_number, std_name, std_type,
             substr(content_summary, 1, 300) as snippet,
             CASE WHEN std_number LIKE ? OR std_name LIKE ? THEN 1 ELSE 0 END as title_boost
      FROM standards
      WHERE (std_number LIKE ? OR std_name LIKE ? OR full_text LIKE ?)
    `;
    const params: any[] = [`%${query}%`, `%${query}%`, `%${query}%`, `%${query}%`, `%${query}%`];

    // standards的category映射
    if (category && category !== '全部') {
      if (category === '标准') {
        // 不加额外过滤
      } else if (category === '国标') {
        sql += ` AND std_type = ?`;
        params.push('国家标准');
      } else if (category === '行标') {
        sql += ` AND std_type = ?`;
        params.push('行业标准');
      } else {
        sql += ` AND std_type LIKE ?`;
        params.push(`%${category}%`);
      }
    }

    sql += ` ORDER BY title_boost DESC, id LIMIT 50`;
    const rows = sqlite.prepare(sql).all(...params) as any[];

    rows.forEach((row, index) => {
      results.push({
        id: row.id,
        title: `${row.std_number} ${row.std_name}`,
        category: row.std_type || '标准',
        snippet: highlightKeywords(row.snippet || '', query),
        score: calculateScore(row.title_boost, index + 100), // +100偏移避免与knowledge分数混淆
        source: 'standards',
      });
    });
  } catch (e) {
    console.error('[Search] Standards search error:', e);
  }
  return results;
}

// 关键词高亮
function highlightKeywords(text: string, query: string): string {
  if (!text || !query) return text || '';
  try {
    const words = query.trim().split(/\s+/).filter(w => w.length > 0);
    let result = text;
    for (const word of words) {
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
  const baseScore = 70;
  const boostBonus = titleBoost * 30;
  const rankPenalty = index * 0.5;
  return Math.round(baseScore + boostBonus - rankPenalty);
}
