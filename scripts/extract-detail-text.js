/**
 * Step 3: 从78个详情页提取正文HTML文字（无PDF附件的）
 */
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const standards = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-standards.json', 'utf-8'));
const laws = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-laws.json', 'utf-8'));

const OUTPUT_DIR = '/home/lm-3/lm-project/archive-ai-portal/data/extracted-text';
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

function fetch(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    mod.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return fetch(res.headers.location).then(resolve).catch(reject);
      }
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve(data));
      res.on('error', reject);
    }).on('error', reject);
  });
}

function sanitizeFilename(name) {
  return name.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').substring(0, 80);
}

function extractContent(html) {
  // saac.gov.cn 页面结构：正文在特定div中
  // 尝试多种选择器
  const patterns = [
    /<div[^>]*class="[^"]*page-content[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/i,
    /<div[^>]*class="[^"]*content[^"]*"[^>]*>([\s\S]*?)<\/div>\s*(?:<\/div>){1,3}/i,
    /<div[^>]*id="[^"]*content[^"]*"[^>]*>([\s\S]*?)<\/div>/i,
    /<div[^>]*class="[^"]*article[^"]*"[^>]*>([\s\S]*?)<\/div>\s*(?:<\/div>){1,3}/i,
    /<div[^>]*class="[^"]*text[^"]*"[^>]*>([\s\S]*?)<\/div>/i,
  ];
  
  for (const p of patterns) {
    const m = html.match(p);
    if (m && m[1].length > 200) return m[1];
  }
  
  // Fallback: 取body中去除导航/头部/footer后的内容
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) {
    let body = bodyMatch[1];
    // 去掉header/footer/nav/script/style
    body = body.replace(/<(header|footer|nav|script|style)[^>]*>[\s\S]*?<\/\1>/gi, '');
    body = body.replace(/<div[^>]*class="[^"]*(?:header|footer|nav|breadcrumb|share)[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '');
    if (body.length > 200) return body;
  }
  
  return null;
}

function htmlToText(html) {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#\d+;/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n/g, '\n\n')
    .trim();
}

async function main() {
  // 收集无附件的详情页
  const detailPages = [
    ...standards.filter(s => s.url && s.url.includes('.shtml') && !s.url.includes('/files/')).map(s => ({ title: s.full_title, url: s.url, source: '标准' })),
    ...laws.filter(l => l.url && l.url.includes('.shtml') && !l.url.includes('/files/')).map(l => ({ title: l.title, url: l.url, source: '法规' }))
  ];

  console.log(`待提取详情页: ${detailPages.length}`);
  let success = 0, failed = 0, empty = 0;
  const results = [];

  for (const page of detailPages) {
    const filename = sanitizeFilename(page.title) + '.txt';
    const filepath = path.join(OUTPUT_DIR, filename);

    if (fs.existsSync(filepath) && fs.statSync(filepath).size > 200) {
      console.log(`  ⊙ ${page.title.substring(0,50)}`);
      success++;
      continue;
    }

    try {
      const html = await fetch(page.url);
      const content = extractContent(html);
      const text = htmlToText(content);

      if (text.length > 100) {
        fs.writeFileSync(filepath, text);
        console.log(`  ✅ ${page.title.substring(0,40)}... ${text.length}字`);
        success++;
        results.push({ title: page.title, file: filename, chars: text.length });
      } else {
        console.log(`  ⚠️ 正文为空(${text.length}字): ${page.title.substring(0,50)}`);
        empty++;
      }
    } catch (e) {
      console.log(`  ❌ ${page.title.substring(0,40)}: ${e.message.substring(0,60)}`);
      failed++;
    }
    await new Promise(r => setTimeout(r, 600));
  }

  console.log(`\n━━━ 正文提取汇总 ━━━`);
  console.log(`  成功: ${success}, 空: ${empty}, 失败: ${failed}`);
  console.log(`  输出目录: ${OUTPUT_DIR}`);
  
  const txtFiles = fs.readdirSync(OUTPUT_DIR).filter(f => f.endsWith('.txt'));
  console.log(`  文本文件数: ${txtFiles.length}`);
}

main().catch(e => { console.error(e); process.exit(1); });
