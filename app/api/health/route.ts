import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { db, sqlite } = getDb();

    // 检查数据库连接
    const tableCount = sqlite.prepare(
      "SELECT COUNT(*) as cnt FROM sqlite_master WHERE type='table' AND name='knowledge'"
    ).get() as any;

    const knowledgeCount = tableCount?.cnt
      ? sqlite.prepare('SELECT COUNT(*) as cnt FROM knowledge').get() as any
      : { cnt: 0 };

    return NextResponse.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: {
        connected: true,
        knowledge_count: knowledgeCount?.cnt || 0,
      },
      version: '2.0.0',
    });
  } catch (error) {
    return NextResponse.json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: (error as Error).message,
    }, { status: 503 });
  }
}
