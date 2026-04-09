#!/usr/bin/env node
/**
 * 用DeepSeek API为缺失正文的标准生成结构化摘要
 * 说明：这些标准的PDF无法免费获取，用AI根据标准号+名称+公开信息生成要点概要
 * 存入content_summary字段，full_text标记为AI生成摘要
 */
const https = require('https');
const Database = require('better-sqlite3');

const DB_PATH = '/home/lm-3/lm-project/archive-ai-portal/data/knowledge.db';
const API_KEY = 'sk-8a7cf95b84ad455482aeecd55e4bccaa';
const db = new Database(DB_PATH);

const stds = db.prepare("SELECT id, std_number, std_name FROM standards WHERE length(full_text) < 100 ORDER BY std_number").all();
console.log('待生成摘要:', stds.length);

function callDeepSeek(prompt) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: '你是档案标准领域专家。请根据标准号和名称，生成该标准的结构化摘要。摘要应包含：1.适用范围 2.核心术语(5-10个) 3.主要内容概述(500-800字) 4.关键要求/原则。只输出摘要内容，不要加标题。注意：这是基于标准公开信息的摘要概述，非标准原文。' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.3,
      max_tokens: 2000
    });
    
    const req = https.request({
      hostname: 'api.deepseek.com',
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`
      }
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          const r = JSON.parse(data);
          resolve(r.choices?.[0]?.message?.content || '');
        } catch(e) { reject(e); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function main() {
  let updated = 0;
  
  for (const std of stds) {
    const prompt = `请为以下国家标准生成结构化摘要：\n\n标准号：${std.std_number}\n标准名称：${std.std_name}\n\n请生成该标准的要点概要，包含适用范围、核心术语定义、主要内容和关键要求。`;
    
    process.stdout.write(`  → ${std.std_number} ${std.std_name.substring(0, 25)}...`);
    
    try {
      const summary = await callDeepSeek(prompt);
      const disclaimer = '\n\n---\n[注：以上内容为AI基于标准公开信息生成的摘要概述，非标准原文。仅供了解标准主要内容参考，正式使用请以官方发布的标准原文为准。]';
      const fullContent = summary + disclaimer;
      
      db.prepare("UPDATE standards SET content_summary = ?, full_text = ? WHERE id = ?")
        .run(fullContent.substring(0, 500), fullContent, std.id);
      updated++;
      console.log(` ✅ ${fullContent.length}字`);
    } catch(e) {
      console.log(` ❌ ${e.message.substring(0, 60)}`);
    }
    
    // 控制频率
    await new Promise(r => setTimeout(r, 1500));
  }
  
  console.log(`\n=== 结果 ===`);
  console.log(`AI摘要生成: ${updated}/${stds.length}`);
  
  const remaining = db.prepare("SELECT count(*) as c FROM standards WHERE length(full_text) < 100").get().c;
  console.log(`standards仍缺正文: ${remaining}`);
  
  // 重建FTS
  db.exec('DROP TABLE IF EXISTS knowledge_fts');
  db.exec('CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(title, category, content, content="knowledge", tokenize="unicode61")');
  db.exec("INSERT INTO knowledge_fts(rowid,title,category,content) SELECT id,title,category,content FROM knowledge");
  db.exec('DROP TRIGGER IF EXISTS knowledge_ai');
  db.exec('DROP TRIGGER IF EXISTS knowledge_au');
  db.exec('DROP TRIGGER IF EXISTS knowledge_ad');
  db.exec(`CREATE TRIGGER knowledge_ai AFTER INSERT ON knowledge BEGIN INSERT INTO knowledge_fts(rowid,title,content,category) VALUES(new.id,new.title,new.content,new.category); END`);
  db.exec(`CREATE TRIGGER knowledge_au AFTER UPDATE ON knowledge BEGIN INSERT INTO knowledge_fts(knowledge_fts,rowid,title,content,category) VALUES("delete",old.id,old.title,old.content,old.category); INSERT INTO knowledge_fts(rowid,title,content,category) VALUES(new.id,new.title,new.content,new.category); END`);
  db.exec(`CREATE TRIGGER knowledge_ad AFTER DELETE ON knowledge BEGIN INSERT INTO knowledge_fts(knowledge_fts,rowid,title,content,category) VALUES("delete",old.id,old.title,old.content,old.category); END`);
  console.log('FTS重建完成');
  
  db.close();
}

main().catch(e => { console.error(e); process.exit(1); });
