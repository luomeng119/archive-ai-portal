/**
 * 法规库与本地知识库比对 + 导入
 */
const D = require('better-sqlite3');
const fs = require('fs');

const db = new D('/home/lm-3/lm-project/archive-ai-portal/data/knowledge.db');
const laws = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-laws.json', 'utf-8'));

// 本地 knowledge 表中 category 为法规相关的
const localCategories = ['法规', '标准', '解读', '其他', '业务场景', '企业档管', '电子档案'];
const localKnowledge = db.prepare('SELECT id, title, category FROM knowledge').all();

console.log(`本地知识表: ${localKnowledge.length} 条`);
console.log(`官方法规: ${laws.length} 条\n`);

// 按标题模糊匹配
const localTitles = new Map();
for (const k of localKnowledge) {
  localTitles.set(k.title.trim(), k);
}

const both = [];
const onlyOfficial = [];

for (const law of laws) {
  const title = law.title.trim();
  if (localTitles.has(title)) {
    both.push({ law, local: localTitles.get(title) });
  } else {
    onlyOfficial.push(law);
  }
}

console.log(`━━━ 比对结果 ━━━`);
console.log(`✅ 双方都有: ${both.length} 条`);
console.log(`🆕 官方有本地无: ${onlyOfficial.length} 条`);

console.log(`\n━━━ ✅ 已有法规 ━━━`);
for (const item of both) {
  console.log(`  [${item.law.law_type}] ${item.law.title} (本地id=${item.local.id}, 分类=${item.local.category})`);
}

console.log(`\n━━━ 🆕 需要导入 ━━━`);
for (const law of onlyOfficial) {
  console.log(`  [${law.law_type}] ${law.title}`);
}

// 导入新增法规到 knowledge 表
console.log(`\n━━━ 导入 ━━━`);
const insertStmt = db.prepare(`
  INSERT INTO knowledge (title, category, content, source, created_at)
  VALUES (?, ?, ?, ?, datetime('now'))
`);

let insertCount = 0;
const insertMany = db.transaction((items) => {
  for (const law of items) {
    // 构造简单内容
    let content = `# ${law.title}\n\n来源：国家档案局官方网站\n分类：${law.law_type}`;
    if (law.effective_date) content += `\n实施日期：${law.effective_date}`;
    if (law.publish_date) content += `\n发布日期：${law.publish_date}`;
    if (law.url) content += `\n原文链接：${law.url}`;
    
    insertStmt.run(
      law.title,
      law.law_type,
      content,
      law.url || 'saac.gov.cn'
    );
    insertCount++;
  }
});

insertMany(onlyOfficial);
console.log(`  ✅ 新增 ${insertCount} 条`);

// 验证
const totalCount = db.prepare('SELECT count(*) as cnt FROM knowledge').get().cnt;
const catStats = db.prepare('SELECT category, count(*) as cnt FROM knowledge GROUP BY category ORDER BY cnt DESC').all();
console.log(`\n━━━ 验证 ━━━`);
console.log(`  知识总数: ${totalCount}`);
for (const c of catStats) {
  console.log(`    ${c.category}: ${c.cnt}条`);
}

db.close();
console.log('\n✅ 法规导入完成！');
