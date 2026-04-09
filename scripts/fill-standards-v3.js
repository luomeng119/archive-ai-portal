#!/usr/bin/env node
/**
 * 从官方下载目录提取PDF正文，填充standards表
 * 处理用 — (em dash) 分隔编号的情况
 */
const { execSync } = require('child_process');
const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = '/home/lm-3/lm-project/archive-ai-portal/data/knowledge.db';
const DL_DIR = '/home/lm-3/lm-project/archive-ai-portal/docs/16、标准规范、法规区/官方下载';

const db = new Database(DB_PATH);
const stds = db.prepare("SELECT id, std_number, std_name FROM standards WHERE length(full_text) < 100").all();
console.log('待填充:', stds.length);

const allFiles = execSync(`find "${DL_DIR}" -name "*.pdf"`, { shell: '/bin/bash', encoding: 'utf-8' })
  .trim().split('\n').filter(Boolean);
console.log('官方下载PDF:', allFiles.length);

// 标准化key：把所有分隔符统一为 -
function normalizeKey(text) {
  return text.replace(/\s/g, '').replace(/[—–\-／\/]/g, '-').toUpperCase();
}

// 从std_number提取编号数字
function stdNumKey(std_number) {
  const norm = normalizeKey(std_number);
  const m = norm.match(/((?:GB|GBT|GBZ|DAT|DA)\-?\d+(?:\.\d+)?-\d{4})/);
  return m ? m[1] : null;
}

let updated = 0;

for (const std of stds) {
  const targetKey = stdNumKey(std.std_number);
  if (!targetKey) {
    console.log('  ⚠️ 无法解析 #' + std.id + ' ' + std.std_number);
    continue;
  }
  
  // 在文件名中搜索匹配
  let matched = null;
  for (const f of allFiles) {
    const fnorm = normalizeKey(path.basename(f));
    if (fnorm.includes(targetKey)) {
      matched = f;
      break;
    }
  }
  
  if (!matched) {
    continue;
  }
  
  try {
    const result = execSync(
      `python3 -c "import fitz;doc=fitz.open('${matched.replace(/'/g, "\\'")}');t=''.join(p.get_text() for p in doc);doc.close();print(t[:200000])"`,
      { encoding: 'utf-8', maxBuffer: 100 * 1024 * 1024, timeout: 30000 }
    );
    const text = result.trim();
    if (text.length > 100) {
      db.prepare("UPDATE standards SET full_text = ?, content_summary = ? WHERE id = ?")
        .run(text, text.substring(0, 500), std.id);
      updated++;
      console.log('  ✅ #' + std.id + ' ' + std.std_number + ' → ' + text.length + '字');
    }
  } catch (e) {
    console.log('  ❌ #' + std.id + ' ' + e.message.substring(0, 60));
  }
}

// 也处理本地有但未匹配的（如 GB/T 34840.1 等）
const stillEmpty = db.prepare("SELECT id, std_number, std_name FROM standards WHERE length(full_text) < 100").all();
const localFiles = execSync(
  `find '/home/lm-3/lm-project/archive-ai-portal/docs/16、标准规范、法规区' -name "*.pdf" ! -path "*/官方下载/*"`,
  { shell: '/bin/bash', encoding: 'utf-8' }
).trim().split('\n').filter(Boolean);

for (const std of stillEmpty) {
  const targetKey = stdNumKey(std.std_number);
  if (!targetKey) continue;
  
  for (const f of localFiles) {
    const fnorm = normalizeKey(path.basename(f));
    if (fnorm.includes(targetKey)) {
      try {
        const result = execSync(
          `python3 -c "import fitz;doc=fitz.open('${f.replace(/'/g, "\\'")}');t=''.join(p.get_text() for p in doc);doc.close();print(t[:200000])"`,
          { encoding: 'utf-8', maxBuffer: 100 * 1024 * 1024, timeout: 30000 }
        );
        const text = result.trim();
        if (text.length > 100) {
          db.prepare("UPDATE standards SET full_text = ?, content_summary = ? WHERE id = ?")
            .run(text, text.substring(0, 500), std.id);
          updated++;
          console.log('  ✅(本地) #' + std.id + ' ' + std.std_number + ' → ' + text.length + '字');
        }
      } catch (e) {}
      break;
    }
  }
}

// 重建FTS
console.log('\n重建FTS...');
db.exec('DROP TABLE IF EXISTS knowledge_fts');
db.exec('CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(title, category, content, content="knowledge", tokenize="unicode61")');
db.exec("INSERT INTO knowledge_fts(rowid,title,category,content) SELECT id,title,category,content FROM knowledge");
db.exec('DROP TRIGGER IF EXISTS knowledge_ai');
db.exec('DROP TRIGGER IF EXISTS knowledge_au');
db.exec('DROP TRIGGER IF EXISTS knowledge_ad');
db.exec(`CREATE TRIGGER knowledge_ai AFTER INSERT ON knowledge BEGIN INSERT INTO knowledge_fts(rowid,title,content,category) VALUES(new.id,new.title,new.content,new.category); END`);
db.exec(`CREATE TRIGGER knowledge_au AFTER UPDATE ON knowledge BEGIN INSERT INTO knowledge_fts(knowledge_fts,rowid,title,content,category) VALUES('delete',old.id,old.title,old.content,old.category); INSERT INTO knowledge_fts(rowid,title,content,category) VALUES(new.id,new.title,new.content,new.category); END`);
db.exec(`CREATE TRIGGER knowledge_ad AFTER DELETE ON knowledge BEGIN INSERT INTO knowledge_fts(knowledge_fts,rowid,title,content,category) VALUES('delete',old.id,old.title,old.content,old.category); END`);
console.log('FTS完成');

const remaining = db.prepare("SELECT count(*) as c FROM standards WHERE length(full_text) < 100").get().c;
const kEmpty = db.prepare("SELECT count(*) as c FROM knowledge WHERE length(content) < 100").get().c;
console.log('\n=== 最终结果 ===');
console.log('本次填充:', updated);
console.log('standards有正文: ' + (144 - remaining) + '/144');
console.log('knowledge有正文: ' + (880 - kEmpty) + '/880');
console.log('standards仍缺:', remaining);
console.log('knowledge仍缺:', kEmpty);

if (remaining > 0) {
  const list = db.prepare("SELECT std_number, std_name FROM standards WHERE length(full_text) < 100").all();
  console.log('\nstandards缺失列表:');
  list.forEach(s => console.log('  ' + s.std_number + ' ' + s.std_name.substring(0, 40)));
}

db.close();
