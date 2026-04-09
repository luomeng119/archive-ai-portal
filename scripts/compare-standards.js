const D = require('better-sqlite3');
const fs = require('fs');

const db = new D('/home/lm-3/lm-project/archive-ai-portal/data/knowledge.db');
const official = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-standards.json', 'utf-8'));

// 本地 standards 表
const localStandards = db.prepare('SELECT id, std_number, std_name, std_type FROM standards').all();

console.log('=== 本地标准表:', localStandards.length, '条 ===');
console.log('=== 官方抓取:', official.length, '条 ===\n');

// 按编号匹配
const localNums = new Map();
for (const s of localStandards) {
  const num = (s.std_number || '').replace(/\s+/g, '').replace(/—/g, '-');
  localNums.set(num, s);
}

const officialNums = new Map();
for (const s of official) {
  const num = (s.std_number || '').replace(/\s+/g, '').replace(/—/g, '-');
  officialNums.set(num, s);
}

// 分类
const both = [];      // 都有
const onlyLocal = []; // 仅本地
const onlyOfficial = []; // 仅官方

for (const [num, s] of officialNums) {
  if (localNums.has(num)) {
    both.push({ num, local: localNums.get(num), official: s });
  } else {
    onlyOfficial.push(s);
  }
}

for (const [num, s] of localNums) {
  if (!officialNums.has(num)) {
    onlyLocal.push(s);
  }
}

console.log(`✅ 双方都有: ${both.length} 条`);
console.log(`🆕 官方有本地无(需新增): ${onlyOfficial.length} 条`);
console.log(`❓ 本地有官方无: ${onlyLocal.length} 条`);

console.log('\n━━━ 🆕 需要新增的官方标准 ━━━');
for (const s of onlyOfficial) {
  console.log(`  [${s.std_number || '无编号'}] ${s.std_name} | ${s.effective_date} | ${s.std_type}`);
}

console.log('\n━━━ ❓ 本地有但官方标准库未列出的 ━━━');
for (const s of onlyLocal) {
  console.log(`  #${s.id} [${s.std_number}] ${s.std_name} | ${s.std_type}`);
}

console.log('\n━━━ ✅ 双方都有（核对） ━━━');
for (const item of both) {
  const l = item.local;
  const o = item.official;
  const nameMatch = l.std_name === o.std_name ? '✅' : '⚠️';
  console.log(`  ${nameMatch} [${item.num}] 本地:"${l.std_name}" | 官方:"${o.std_name}"`);
}

db.close();
