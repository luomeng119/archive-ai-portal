#!/usr/bin/env node
/**
 * 用编号数字匹配本地PDF，提取正文填充standards表
 * 核心思路：用 "编号-年份" 的纯数字模式匹配，避免特殊字符问题
 */
const { execSync } = require('child_process');
const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = '/home/lm-3/lm-project/archive-ai-portal/data/knowledge.db';
const DOCS_DIR = '/home/lm-3/lm-project/archive-ai-portal/docs/16、标准规范、法规区';

const db = new Database(DB_PATH);
const stds = db.prepare("SELECT id, std_number, std_name FROM standards WHERE length(full_text) < 100").all();
console.log('待填充standards:', stds.length);

// 获取本地所有PDF
const allFiles = execSync(
  `find "${DOCS_DIR}" -name "*.pdf" ! -path "*/官方下载/*"`,
  { shell: '/bin/bash', encoding: 'utf-8' }
).trim().split('\n').filter(Boolean);
console.log('本地PDF:', allFiles.length);

// 从文件名提取 "编号-年份" key
function fileKey(fpath) {
  const name = path.basename(fpath);
  // 匹配如 "DAT 1-2000", "DA/T 1-2000", "GB/T 11821-2002", "GB 11821-2002"
  const m = name.match(/(\d+(?:\.\d+)?)-(\d{4})/);
  if (!m) return null;
  return { num: m[1], year: m[2], key: m[1] + '-' + m[2], fpath };
}

// 从std_number提取key
function stdKey(std_number) {
  const m = std_number.match(/(\d+(?:\.\d+)?)-(\d{4})/);
  if (!m) return null;
  return { num: m[1], year: m[2], key: m[1] + '-' + m[2] };
}

// 建文件索引：key → fpath
const fileMap = new Map();
for (const f of allFiles) {
  const k = fileKey(f);
  if (k) {
    if (!fileMap.has(k.key)) fileMap.set(k.key, f);
  }
}

// 对于standards表中的标准，提取前缀（GB/DA等）来进一步筛选
function stdPrefix(std_number) {
  const m = std_number.match(/^((?:GB|GB\/T|GB\/Z|DA\/T|DA|JGJ|建标)\s*[\d])/i);
  return m ? m[1].replace(/\s/g, '').toUpperCase() : '';
}

// 文件名前缀
function filePrefix(fpath) {
  const name = path.basename(fpath).toUpperCase();
  if (name.includes('DAT') || name.includes('DA') && name.includes('T')) return 'DAT';
  if (name.includes('GB')) return 'GB';
  if (name.includes('JGJ')) return 'JGJ';
  return '';
}

let updated = 0, notFound = 0, extracted = 0;
const errors = [];

for (const std of stds) {
  const sk = stdKey(std.std_number);
  if (!sk) {
    notFound++;
    continue;
  }
  
  const fpath = fileMap.get(sk.key);
  if (!fpath) {
    notFound++;
    if (notFound <= 8) console.log('  ❌ 无文件 #' + std.id + ' ' + std.std_number + ' (key:' + sk.key + ')');
    continue;
  }
  
  // 提取正文（批量用Python）
  try {
    const result = execSync(
      `python3 -c "import fitz;doc=fitz.open('${fpath.replace(/'/g, "\\'")}');t=''.join(p.get_text() for p in doc);doc.close();print(t[:200000])"`,
      { encoding: 'utf-8', maxBuffer: 100 * 1024 * 1024, timeout: 30000 }
    );
    const text = result.trim();
    if (text.length > 100) {
      db.prepare("UPDATE standards SET full_text = ?, content_summary = ? WHERE id = ?")
        .run(text, text.substring(0, 500), std.id);
      updated++;
      extracted++;
      if (updated <= 25) {
        console.log('  ✅ #' + std.id + ' ' + std.std_number + ' → ' + text.length + '字');
      }
    }
  } catch (e) {
    errors.push(std.std_number + ': ' + e.message.substring(0, 50));
  }
}

// 重建FTS
console.log('\n重建FTS索引...');
try {
  db.exec('DROP TABLE IF EXISTS knowledge_fts');
  db.exec('CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(title, category, content, content="knowledge", tokenize="unicode61")');
  db.exec("INSERT INTO knowledge_fts(rowid,title,category,content) SELECT id,title,category,content FROM knowledge");
  db.exec('DROP TRIGGER IF EXISTS knowledge_ai');
  db.exec('DROP TRIGGER IF EXISTS knowledge_au');
  db.exec('DROP TRIGGER IF EXISTS knowledge_ad');
  db.exec(`CREATE TRIGGER knowledge_ai AFTER INSERT ON knowledge BEGIN INSERT INTO knowledge_fts(rowid,title,content,category) VALUES(new.id,new.title,new.content,new.category); END`);
  db.exec(`CREATE TRIGGER knowledge_au AFTER UPDATE ON knowledge BEGIN INSERT INTO knowledge_fts(knowledge_fts,rowid,title,content,category) VALUES('delete',old.id,old.title,old.content,old.category); INSERT INTO knowledge_fts(rowid,title,content,category) VALUES(new.id,new.title,new.content,new.category); END`);
  db.exec(`CREATE TRIGGER knowledge_ad AFTER DELETE ON knowledge BEGIN INSERT INTO knowledge_fts(knowledge_fts,rowid,title,content,category) VALUES('delete',old.id,old.title,old.content,old.category); END`);
  console.log('FTS5重建完成');
} catch(e) {
  console.log('FTS重建失败:', e.message);
}

console.log('\n=== 结果 ===');
console.log('填充成功:', updated);
console.log('未找到文件:', notFound);
if (errors.length) console.log('提取错误:', errors.length);

const remaining = db.prepare("SELECT count(*) as c FROM standards WHERE length(full_text) < 100").get().c;
const kEmpty = db.prepare("SELECT count(*) as c FROM knowledge WHERE length(content) < 100").get().c;
const kTotal = db.prepare("SELECT count(*) as c FROM knowledge").get().c;
const sTotal = db.prepare("SELECT count(*) as c FROM standards").get().c;
console.log('standards: ' + (sTotal - remaining) + '/' + sTotal + ' 有正文');
console.log('knowledge: ' + (kTotal - kEmpty) + '/' + kTotal + ' 有正文');

db.close();
