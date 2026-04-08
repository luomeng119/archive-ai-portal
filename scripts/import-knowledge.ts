/**
 * 数据导入工具 — 将 JSON/CSV 格式的知识数据批量导入 SQLite
 *
 * 用法：
 *   npx tsx scripts/import-knowledge.ts --file ./public/data/knowledge-base.json
 *   npx tsx scripts/import-knowledge.ts --file ./data/export.csv --format csv
 *   npx tsx scripts/import-knowledge.ts --dry-run --file ./public/data/knowledge-base.json
 */

import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';

// 解析命令行参数
const args = process.argv.slice(2);
function getArg(name: string): string | undefined {
  const idx = args.indexOf(`--${name}`);
  return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : undefined;
}
function hasFlag(name: string): boolean {
  return args.includes(`--${name}`);
}

const filePath = getArg('file');
const format = (getArg('format') || 'auto') as 'json' | 'csv' | 'auto';
const dryRun = hasFlag('dry-run');
const clearFirst = hasFlag('clear');

if (!filePath) {
  console.error('用法: npx tsx scripts/import-knowledge.ts --file <文件路径> [--format json|csv] [--dry-run] [--clear]');
  process.exit(1);
}

// 数据库路径
const dbPath = path.join(process.cwd(), 'data', 'knowledge.db');
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const sqlite = new Database(dbPath);
sqlite.pragma('journal_mode = WAL');

// 初始化表
initDatabase(sqlite);

// 接口定义
interface KnowledgeRecord {
  id?: string;
  title: string;
  category: string;
  subcategory?: string;
  content: string;
  source_file?: string;
  file_type?: string;
  char_count?: number;
  keywords?: string[];
  created_at?: string;
  metadata?: Record<string, any>;
}

interface ImportResult {
  success: number;
  failed: number;
  errors: string[];
  skipped: number; // 已存在跳过（按标题去重）
}

function initDatabase(sqlite: Database.Database) {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS knowledge (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      title       TEXT NOT NULL,
      content     TEXT NOT NULL,
      category    TEXT NOT NULL,
      subcategory TEXT,
      tags        TEXT,
      source      TEXT,
      source_url  TEXT,
      file_type   TEXT,
      char_count  INTEGER,
      created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  sqlite.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(
      title, content, category, tags,
      content='knowledge', content_rowid='id'
    )
  `);
  sqlite.exec(`
    CREATE INDEX IF NOT EXISTS idx_knowledge_category ON knowledge(category);
    CREATE TRIGGER IF NOT EXISTS knowledge_ai AFTER INSERT ON knowledge BEGIN
      INSERT INTO knowledge_fts(rowid, title, content, category, tags)
      VALUES (new.id, new.title, new.content, new.category, new.tags);
    END;
  `);
}

// 检测文件格式
function detectFormat(filePath: string): 'json' | 'csv' {
  if (format !== 'auto') return format;
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.json') return 'json';
  if (ext === '.csv') return 'csv';
  throw new Error(`无法检测文件格式: ${filePath}，请用 --format 指定`);
}

// 解析 JSON 文件
function parseJsonFile(filePath: string): KnowledgeRecord[] {
  const raw = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(raw);

  // 支持两种格式：{ records: [...] } 或直接 [...]
  const records = Array.isArray(data) ? data : (data.records || []);
  console.log(`[Import] JSON 文件解析完成，共 ${records.length} 条记录`);
  return records;
}

// 解析 CSV 文件（简单实现，首行为表头）
function parseCsvFile(filePath: string): KnowledgeRecord[] {
  const raw = fs.readFileSync(filePath, 'utf-8');
  const lines = raw.split('\n').filter((l) => l.trim());
  if (lines.length < 2) throw new Error('CSV 文件为空或只有表头');

  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const records: KnowledgeRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const obj: Record<string, any> = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] || '';
    });

    records.push({
      title: obj.title || obj['标题'] || '',
      content: obj.content || obj['内容'] || obj['正文'] || '',
      category: obj.category || obj['分类'] || '未分类',
      subcategory: obj.subcategory || obj['子分类'],
      keywords: obj.keywords ? (typeof obj.keywords === 'string' ? JSON.parse(obj.keywords) : obj.keywords) : undefined,
      file_type: obj.file_type || obj['文件类型'],
      char_count: obj.char_count ? parseInt(obj.char_count) : undefined,
    });
  }

  console.log(`[Import] CSV 文件解析完成，共 ${records.length} 条记录`);
  return records;
}

// 简单 CSV 行解析（处理引号）
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (const char of line) {
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

// 导入数据到 SQLite
function importRecords(records: KnowledgeRecord[], dryRun: boolean, clearFirst: boolean): ImportResult {
  const result: ImportResult = { success: 0, failed: 0, errors: [], skipped: 0 };

  // 可选：清空现有数据
  if (clearFirst && !dryRun) {
    console.log('[Import] 清空现有数据...');
    sqlite.exec('DELETE FROM knowledge');
    sqlite.exec('INSERT INTO knowledge_fts(knowledge_fts) VALUES(\'rebuild\')');
  }

  // 获取现有标题用于去重
  const existingTitles = new Set(
    (sqlite.prepare('SELECT title FROM knowledge').all() as any[]).map((r) => r.title)
  );

  // 准备插入语句（使用事务提升性能）
  const insertStmt = sqlite.prepare(`
    INSERT INTO knowledge (title, content, category, subcategory, tags, source, file_type, char_count, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMany = sqlite.transaction((items: KnowledgeRecord[]) => {
    for (const record of items) {
      try {
        // 标题去重
        if (existingTitles.has(record.title)) {
          result.skipped++;
          continue;
        }

        insertStmt.run(
          record.title,
          record.content,
          record.category,
          record.subcategory || null,
          record.keywords ? JSON.stringify(record.keywords) : null,
          record.source_file || null,
          record.file_type || null,
          record.char_count || null,
          record.created_at || new Date().toISOString(),
          new Date().toISOString()
        );
        result.success++;
      } catch (err: any) {
        result.failed++;
        const errMsg = `插入失败 [${record.title}]: ${err.message}`;
        result.errors.push(errMsg);
        if (result.errors.length <= 5) {
          console.error(`  ❌ ${errMsg}`);
        }
      }
    }
  });

  if (dryRun) {
    console.log('\n[Import] === DRY RUN MODE（不会写入数据库）===');
    for (const r of records) {
      console.log(`  ✅ ${r.title.slice(0, 60)}... [${r.category}]`);
      result.success++;
    }
  } else {
    insertMany(records);
  }

  return result;
}

// 验证导入结果
function verifyImport(): void {
  const count = (sqlite.prepare('SELECT COUNT(*) as cnt FROM knowledge').get() as any).cnt;
  const ftsCount = (sqlite.prepare('SELECT COUNT(*) as cnt FROM knowledge_fts').get() as any).cnt;
  const categories = sqlite.prepare(
    'SELECT category, COUNT(*) as cnt FROM knowledge GROUP BY category ORDER BY cnt DESC LIMIT 10'
  ).all() as any[];

  console.log('\n=== 导入验证 ===');
  console.log(`知识条目总数: ${count}`);
  console.log(`FTS 索引总数: ${ftsCount}`);
  console.log('\n分类统计 (Top 10):');
  for (const cat of categories) {
    console.log(`  ${cat.category}: ${cat.cnt} 条`);
  }

  // FTS 搜索测试
  try {
    const testResult = sqlite.prepare(
      "SELECT k.title FROM knowledge_fts fts JOIN knowledge k ON k.id=fts.rowid WHERE fts MATCH '档案' LIMIT 3"
    ).all() as any[];
    console.log(`\nFTS 搜索测试 ('档案'): ${testResult.length} 条结果`);
    if (testResult.length > 0) {
      console.log(`  示例: ${testResult[0].title.slice(0, 50)}...`);
    }
  } catch (e: any) {
    console.log(`\nFTS 搜索测试失败: ${e.message}`);
  }
}

// ===== 主流程 =====
console.log(`\n📦 archive-ai-portal 知识库导入工具`);
console.log(`文件: ${filePath}`);
console.log(`模式: ${dryRun ? 'DRY RUN（预览）' : '正式导入'}`);

try {
  const fileFormat = detectFormat(filePath);
  console.log(`格式: ${fileFormat.toUpperCase()}`);

  let records: KnowledgeRecord[];

  if (fileFormat === 'json') {
    records = parseJsonFile(filePath);
  } else {
    records = parseCsvFile(filePath);
  }

  // 过滤无效记录
  const validRecords = records.filter((r) => r.title && r.content && r.category);
  if (validRecords.length !== records.length) {
    console.warn(`⚠️ 过滤掉 ${records.length - validRecords.length} 条无效记录（缺少必填字段）`);
  }

  console.log(`有效记录: ${validRecords.length} 条\n`);

  const result = importRecords(validRecords, dryRun, clearFirst);

  console.log('\n=== 导入结果 ===');
  console.log(`✅ 成功: ${result.success}`);
  console.log(`⏭️ 跳过(重复): ${result.skipped}`);
  console.log(`❌ 失败: ${result.failed}`);
  if (result.errors.length > 5) {
    console.log(`  ... 还有 ${result.errors.length - 5} 个错误未显示`);
  }

  if (!dryRun) {
    verifyImport();
  }

  sqlite.close();
  console.log('\n✅ 导入完成！');
  process.exit(result.failed > 0 ? 1 : 0);
} catch (error: any) {
  console.error('\n❌ 导入失败:', error.message);
  console.error(error.stack);
  sqlite.close();
  process.exit(1);
}
