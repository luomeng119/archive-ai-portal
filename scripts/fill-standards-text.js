#!/usr/bin/env node
/**
 * 用PyMuPDF批量提取PDF正文，填充standards表full_text
 */
const { execSync } = require('child_process');
const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = '/home/lm-3/lm-project/archive-ai-portal/data/knowledge.db';
const DOCS_DIR = '/home/lm-3/lm-project/archive-ai-portal/docs/16、标准规范、法规区';

const db = new Database(DB_PATH);

// 获取空正文的standards
const stds = db.prepare("SELECT id, std_number, std_name FROM standards WHERE length(full_text) < 100").all();
console.log('待填充standards:', stds.length);

// 获取本地所有PDF（排除官方下载）
let allFiles;
try {
  allFiles = execSync(`find "${DOCS_DIR}" -type f \\( -name "*.pdf" -o -name "*.docx" \\) ! -path "*/官方下载/*"`, { shell: '/bin/bash' }).toString().trim().split('\n').filter(Boolean);
} catch(e) {
  // fallback
  allFiles = execSync(`find "${DOCS_DIR}" -name "*.pdf" ! -path "*/官方下载/*"`, { shell: '/bin/bash' }).toString().trim().split('\n').filter(Boolean);
}
console.log('本地PDF:', allFiles.length);

function normalizeStdNum(n) {
  return n.replace(/\s/g, '').replace(/／/g, '/').replace(/[—–-]/g, '-').toUpperCase();
}

function normalizeFilename(f) {
  return path.basename(f).replace(/\s/g, '').replace(/Ｔ/g, 'T').replace(/[／]/g, '/');
}

// 建立文件名索引
const fileIndex = new Map();
for (const f of allFiles) {
  const norm = normalizeFilename(f);
  fileIndex.set(norm, f);
  // 也存去掉版本号的形式
  const noDash = norm.replace(/-\d{4}$/, '');
  if (!fileIndex.has(noDash)) fileIndex.set(noDash, f);
}

let updated = 0, notFound = 0;

for (const std of stds) {
  const norm = normalizeStdNum(std.std_number);
  const variants = [
    norm,
    norm.replace(/\//g, 'T'),  // DA/T → DAT
    norm.replace(/\//g, ''),    // DA/T → DAT  
    norm.replace(/-/g, ''),     // 去掉年份
  ];
  
  let matchedFile = null;
  for (const v of variants) {
    for (const [fkey, fpath] of fileIndex) {
      if (fkey.includes(v)) {
        matchedFile = fpath;
        break;
      }
    }
    if (matchedFile) break;
  }
  
  if (!matchedFile) {
    notFound++;
    if (notFound <= 5) console.log('  ❌ 未匹配 #' + std.id + ' ' + std.std_number);
    continue;
  }
  
  // 用Python提取PDF正文
  try {
    const result = execSync(`python3 -c "
import fitz
doc = fitz.open('${matchedFile.replace(/'/g, "\\'")}')
text = ''
for p in doc:
    text += p.get_text()
doc.close()
print(text[:180000])
"`, { encoding: 'utf-8', maxBuffer: 50 * 1024 * 1024, timeout: 30000 });
    
    const text = result.trim();
    if (text.length > 100) {
      db.prepare("UPDATE standards SET full_text = ?, content_summary = ? WHERE id = ?")
        .run(text, text.substring(0, 500), std.id);
      updated++;
      if (updated <= 30) {
        console.log('  ✅ #' + std.id + ' ' + std.std_number + ' → ' + text.length + '字 (' + path.basename(matchedFile).substring(0, 30) + ')');
      }
    }
  } catch (e) {
    console.log('  ⚠️ 提取失败 #' + std.id + ' ' + std.std_number + ': ' + e.message.substring(0, 60));
  }
}

console.log('\n=== 结果 ===');
console.log('填充成功:', updated);
console.log('未匹配文件:', notFound);

// 重新统计
const remaining = db.prepare("SELECT count(*) as c FROM standards WHERE length(full_text) < 100").get().c;
console.log('standards仍缺正文:', remaining);

db.close();
