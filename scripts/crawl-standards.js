/**
 * 国家档案局标准库全量抓取脚本
 * 抓取国家标准 + 行业标准全部页面
 * 输出 JSON 文件供后续比对
 */
const https = require('https');
const http = require('http');
const fs = require('fs');

const BASE = 'https://www.saac.gov.cn';

// 标准库分页配置
const PAGES = {
  '国家标准': {
    path: '/daj/gjbz/dabz_list',
    totalPages: 2,
    type: '国标'
  },
  '行业标准': {
    path: '/daj/hybz/dabz_list',
    totalPages: 6,
    type: '行标'
  }
};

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

function extractStandards(html, category, stdType) {
  const results = [];
  // 匹配：<span>日期</span><span>日期</span><span>· </span><a href="..." title='...'  >标题</a>
  const itemRegex = /<li>[^<]*<span[^>]*>(\d{4}[-\/]\d{2}[-\/]\d{2})<\/span>\s*<span[^>]*>(\d{4}[-\/]\d{2}[-\/]\d{2})<\/span>[^<]*<span>[^<]*<\/span>\s*<a\s+href="([^"]+)"[^>]*title='([^']+)'[^>]*>([^<]+)<\/a>/g;
  let match;
  while ((match = itemRegex.exec(html)) !== null) {
    let title = match[4].trim();
    let stdNumber = '';
    let stdName = title;
    // 尝试提取标准编号（如 GB/T 42727-2023、DA/T 106—2025）
    const stdNumMatch = title.match(/^((?:GB|GB\/T|GB\/Z|DA\/T|DA)\s*[\d.]+[-—]\d{4})\s*(.*)/);
    if (stdNumMatch) {
      stdNumber = stdNumMatch[1];
      stdName = stdNumMatch[2].trim();
    }
    results.push({
      std_number: stdNumber,
      std_name: stdName,
      full_title: title,
      effective_date: match[1].replace(/\//g, '-'),
      approve_date: match[2].replace(/\//g, '-'),
      url: match[3].startsWith('http') ? match[3] : BASE + match[3],
      category: category,
      std_type: stdType,
      source: 'saac.gov.cn'
    });
  }
  return results;
}

async function main() {
  const allStandards = [];
  const summary = {};

  for (const [cat, config] of Object.entries(PAGES)) {
    console.log(`\n━━━ 抓取: ${cat} (共${config.totalPages}页) ━━━`);
    let catTotal = 0;

    for (let page = 1; page <= config.totalPages; page++) {
      const suffix = page === 1 ? '.shtml' : `_${page}.shtml`;
      const url = BASE + config.path + suffix;
      console.log(`  第${page}/${config.totalPages}页: ${url}`);

      try {
        const html = await fetch(url);
        const items = extractStandards(html, cat, config.type);
        console.log(`    → 提取 ${items.length} 条`);
        catTotal += items.length;
        allStandards.push(...items);

        // 验证分页：检查是否有"下一页"
        if (page < config.totalPages) {
          const hasNext = html.includes(`dabz_list_${page + 1}.shtml`);
          if (!hasNext) {
            console.log(`    ⚠️ 未找到下一页链接！可能实际页数 != ${config.totalPages}`);
          }
        }
      } catch (e) {
        console.log(`    ❌ 失败: ${e.message}`);
      }

      // 控制频率
      await new Promise(r => setTimeout(r, 1000));
    }

    summary[cat] = catTotal;
    console.log(`  ${cat} 合计: ${catTotal} 条`);
  }

  // 去重（按 std_number）
  const unique = [];
  const seen = new Set();
  for (const s of allStandards) {
    const key = s.std_number || s.full_title;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(s);
    }
  }

  // 输出
  const outPath = '/home/lm-3/lm-project/archive-ai-portal/data/official-standards.json';
  fs.writeFileSync(outPath, JSON.stringify(unique, null, 2), 'utf-8');

  console.log('\n━━━ 抓取完成 ━━━');
  console.log(`总条目: ${allStandards.length}`);
  console.log(`去重后: ${unique.length}`);
  console.log(`分类统计:`, summary);
  console.log(`输出: ${outPath}`);

  // 打印清单
  console.log('\n━━━ 完整清单 ━━━');
  for (const s of unique) {
    const num = s.std_number ? `[${s.std_number}]` : '[无编号]';
    console.log(`  ${s.std_type} | ${num} ${s.std_name} | ${s.effective_date}`);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
