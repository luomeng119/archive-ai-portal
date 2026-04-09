/**
 * 法规库全量抓取 v2 - 修复分页检测
 * 用 curl 抓取 HTML，用 DOM 解析提取
 */
const https = require('https');
const http = require('http');
const fs = require('fs');
const BASE = 'https://www.saac.gov.cn';

const CATEGORIES = [
  { name: '法律', path: '/daj/falv/dazc_list', type: '法律', maxPages: 1 },
  { name: '行政法规', path: '/daj/xzfg/dazc_list', type: '行政法规', maxPages: 1 },
  { name: '部门规章', path: '/daj/bmgz/dazc_list', type: '部门规章', maxPages: 1 },
  { name: '规范性文件', path: '/daj/gfxwj/dazc_list', type: '规范性文件', maxPages: 10 },
  { name: '地方性法规', path: '/daj/dfxfg/notime_lmlist', type: '地方性法规', maxPages: 10 },
];

function fetch(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    mod.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } }, res => {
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

function extractLaws(html, category, lawType) {
  const results = [];
  // 匹配列表项
  const itemRegex = /<li>[^<]*<span[^>]*>(\d{4}[-\/]\d{2}[-\/]\d{2}|\s*·?\s*)<\/span>\s*<span[^>]*>(\d{4}[-\/]\d{2}[-\/]\d{2}|\s*·?\s*)<\/span>[^<]*<span>[^<]*<\/span>\s*<a\s+href="([^"]+)"[^>]*title='([^']+)'[^>]*>([^<]+)<\/a>/g;
  let match;
  while ((match = itemRegex.exec(html)) !== null) {
    let effDate = match[1].trim().replace(/\//g, '-');
    let pubDate = match[2].trim().replace(/\//g, '-');
    // 跳过无效日期
    if (!effDate.match(/^\d{4}/)) effDate = '';
    if (!pubDate.match(/^\d{4}/)) pubDate = '';
    results.push({
      title: match[4].trim(),
      effective_date: effDate,
      publish_date: pubDate,
      url: match[3].startsWith('http') ? match[3] : BASE + match[3],
      category, law_type: lawType, source: 'saac.gov.cn'
    });
  }
  return results;
}

// 检测分页：查找 "尾页" 链接或 "1/N" 文本
function detectPages(html) {
  // 匹配 "1/N" 格式
  const m1 = html.match(/\b1\/(\d+)\b/);
  if (m1) return parseInt(m1[1]);
  // 匹配尾页链接中的最大数字
  const m2 = html.match(/尾页[^"]*"([^"]+)"/);
  if (m2) {
    const numMatch = m2[1].match(/_(\d+)\.shtml/);
    if (numMatch) return parseInt(numMatch[1]);
  }
  return 1;
}

async function main() {
  const allLaws = [];
  const summary = {};

  for (const cat of CATEGORIES) {
    console.log(`\n━━━ ${cat.name} ━━━`);
    const firstHtml = await fetch(BASE + cat.path + '.shtml');
    const totalPages = detectPages(firstHtml);
    const actualPages = Math.min(totalPages, cat.maxPages);
    console.log(`  分页: ${totalPages} (限制: ${cat.maxPages}, 实抓: ${actualPages})`);
    let catTotal = 0;

    for (let page = 1; page <= actualPages; page++) {
      const suffix = page === 1 ? '.shtml' : `_${page}.shtml`;
      const url = BASE + cat.path + suffix;
      try {
        const html = await fetch(url);
        const items = extractLaws(html, cat.name, cat.type);
        console.log(`  第${page}页: ${items.length} 条`);
        catTotal += items.length;
        allLaws.push(...items);
      } catch (e) {
        console.log(`  第${page}页失败: ${e.message}`);
      }
      await new Promise(r => setTimeout(r, 800));
    }

    summary[cat.name] = catTotal;
    console.log(`  合计: ${catTotal} 条`);
  }

  const outPath = '/home/lm-3/lm-project/archive-ai-portal/data/official-laws.json';
  fs.writeFileSync(outPath, JSON.stringify(allLaws, null, 2), 'utf-8');

  console.log('\n━━━ 完成 ━━━');
  console.log(`总计: ${allLaws.length} 条`);
  for (const [k, v] of Object.entries(summary)) {
    console.log(`  ${k}: ${v}`);
  }
  console.log(`输出: ${outPath}`);

  // 完整清单
  console.log('\n━━━ 完整清单 ━━━');
  let prevCat = '';
  for (const l of allLaws) {
    if (l.category !== prevCat) { console.log(`\n【${l.category}】`); prevCat = l.category; }
    const date = l.effective_date ? l.effective_date : '无日期';
    console.log(`  ${date} | ${l.title}`);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
