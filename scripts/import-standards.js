/**
 * 修正本地编号冲突 + 导入官方标准库
 */
const D = require('better-sqlite3');
const fs = require('fs');

const db = new D('/home/lm-3/lm-project/archive-ai-portal/data/knowledge.db');
const official = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-standards.json', 'utf-8'));

// === Step 1: 修正编号冲突 ===
// 编号匹配但名称不一致的，以官方为准
const conflicts = {
  'DA/T69-2018': { oldName: '纸质档案捐赠、交换与征调工作规范', newName: '纸质归档文件装订规范' },
  'DA/T63-2017': { oldName: '档案开放利用审核规则', newName: '录音录像类电子档案元数据方案' },
  'DA/T62-2017': { oldName: '档案登记备份工作规范', newName: '录音录像档案数字化规范' },
  'DA/T45-2021': { oldName: '档案馆应急预案编制规范', newName: '档案馆高压细水雾灭火系统技术规范' },
  'DA/T25-2022': { oldName: '档案修补技术规范', newName: '档案修裱技术规范' },
  'DA/T13-2022': { oldName: '档案分类标引规则', newName: '档号编制规则' },
};

console.log('━━━ Step 1: 修正编号冲突 ━━━');
const updateStmt = db.prepare('UPDATE standards SET std_name = ?, content_summary = ? WHERE std_number = ?');
let fixCount = 0;
for (const [num, info] of Object.entries(conflicts)) {
  const normalizedNum = num.replace(/\//g, '');
  const result = updateStmt.run(info.newName, '', normalizedNum);
  if (result.changes > 0) {
    console.log(`  ✅ 修正 [${num}] "${info.oldName}" → "${info.newName}"`);
    fixCount++;
  } else {
    // 尝试原始编号格式
    const result2 = updateStmt.run(info.newName, '', num);
    if (result2.changes > 0) {
      console.log(`  ✅ 修正 [${num}] "${info.oldName}" → "${info.newName}"`);
      fixCount++;
    } else {
      console.log(`  ⚠️ 未找到 [${num}]`);
    }
  }
}
console.log(`  修正: ${fixCount} 条\n`);

// === Step 2: 查找需要新增的标准 ===
const localAll = db.prepare('SELECT std_number FROM standards').all();
const localNumSet = new Set();
for (const s of localAll) {
  localNumSet.add((s.std_number || '').replace(/\s+/g, '').replace(/—/g, '-'));
}

// 也把那4个"本地有官方无"的GB/DA标加入（不删除，保留）
// GB/T 39336-2020, GB/T 33854-2017, DA/T 67-2019(本地版本), DA/T 71-2019(本地版本)
// 这些保留在本地，不删除

const toInsert = [];
for (const s of official) {
  const num = (s.std_number || '').replace(/\s+/g, '').replace(/—/g, '-');
  if (!localNumSet.has(num)) {
    toInsert.push(s);
  }
}

console.log(`━━━ Step 2: 导入新标准 ━━━`);
console.log(`  需新增: ${toInsert.length} 条\n`);

const insertStmt = db.prepare(`
  INSERT INTO standards (std_number, std_name, std_type, effective_date, content_summary, full_text, is_current, created_at)
  VALUES (?, ?, ?, ?, ?, ?, 1, datetime('now'))
`);

let insertCount = 0;
const insertMany = db.transaction((items) => {
  for (const s of items) {
    insertStmt.run(
      s.std_number || '',
      s.std_name || s.full_title,
      s.std_type,
      s.effective_date,
      '',  // content_summary 后续抓取正文时填充
      '',  // full_text 后续抓取正文时填充
    );
    insertCount++;
  }
});

insertMany(toInsert);

console.log(`  ✅ 新增: ${insertCount} 条`);

// === Step 3: 验证 ===
console.log('\n━━━ Step 3: 验证 ━━━');
const totalCount = db.prepare('SELECT count(*) as cnt FROM standards').get().cnt;
const typeStats = db.prepare('SELECT std_type, count(*) as cnt FROM standards GROUP BY std_type').all();
console.log(`  标准总数: ${totalCount}`);
for (const t of typeStats) {
  console.log(`    ${t.std_type}: ${t.std_type} ${t.cnt}条`);
}

// 抽样验证
console.log('\n  抽样新增标准:');
const samples = db.prepare("SELECT std_number, std_name, std_type FROM standards WHERE std_number LIKE 'DA/T 10%' OR std_number LIKE 'GB/T 4%' ORDER BY std_number DESC LIMIT 10").all();
for (const s of samples) {
  console.log(`    [${s.std_number}] ${s.std_name}`);
}

// 重建 FTS 索引
console.log('\n━━━ Step 4: 重建搜索索引 ━━━');
try {
  db.exec('DROP INDEX IF EXISTS idx_standards_fts');
} catch(e) {}
try {
  db.exec('DROP TABLE IF EXISTS standards_fts');
} catch(e) {}
try {
  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS standards_fts USING fts5(
      std_number, std_name, std_type, content_summary,
      content='standards', tokenize='unicode61'
    )
  `);
  db.exec(`
    INSERT INTO standards_fts(rowid, std_number, std_name, std_type, content_summary)
    SELECT id, std_number, std_name, std_type, content_summary FROM standards
  `);
  console.log('  ✅ FTS5 索引重建完成');
} catch(e) {
  console.log('  ⚠️ FTS5 重建:', e.message);
}

db.close();
console.log('\n✅ 全部完成！');
