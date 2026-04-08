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

// POST /api/standards/compare — 对比两条标准规范
// Body: { id1: number, id2: number }
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { id1, id2 } = body;

    if (!id1 || !id2) {
      return NextResponse.json(
        { error: '缺少参数：id1 和 id2' },
        { status: 400 }
      );
    }

    if (id1 === id2) {
      return NextResponse.json(
        { error: '请选择两条不同的标准规范进行对比' },
        { status: 400 }
      );
    }

    const { db } = ensureDb();

    const [std1, std2] = await Promise.all([
      db.select().from(standards).where(eq(standards.id, parseInt(String(id1)))).get(),
      db.select().from(standards).where(eq(standards.id, parseInt(String(id2)))).get(),
    ]);

    if (!std1 || !std2) {
      return NextResponse.json(
        { error: '未找到对应的标准规范' },
        { status: 404 }
      );
    }

    // 对比维度
    const comparison = {
      stdNumber: { label: '标准号', left: std1.stdNumber, right: std2.stdNumber, diff: std1.stdNumber !== std2.stdNumber },
      stdName: { label: '标准名称', left: std1.stdName, right: std2.stdName, diff: std1.stdName !== std2.stdName },
      stdType: { label: '类型', left: std1.stdType, right: std2.stdType, diff: std1.stdType !== std2.stdType },
      issueDate: { label: '发布日期', left: std1.issueDate, right: std2.issueDate, diff: std1.issueDate !== std2.issueDate },
      effectiveDate: { label: '生效日期', left: std1.effectiveDate, right: std2.effectiveDate, diff: std1.effectiveDate !== std2.effectiveDate },
      department: { label: '发布部门', left: std1.department, right: std2.department, diff: std1.department !== std2.department },
      isCurrent: { label: '现行状态', left: std1.isCurrent ? '现行' : '已废止', right: std2.isCurrent ? '现行' : '已废止', diff: std1.isCurrent !== std2.isCurrent },
      supersededBy: { label: '替代标准', left: std1.supersededBy || '—', right: std2.supersededBy || '—', diff: std1.supersededBy !== std2.supersededBy },
    };

    return NextResponse.json({
      left: std1,
      right: std2,
      comparison,
    });
  } catch (error) {
    console.error('[API] Standards compare POST error:', error);
    return NextResponse.json(
      { error: '服务器内部错误', message: (error as Error).message },
      { status: 500 }
    );
  }
}
