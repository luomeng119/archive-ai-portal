/**
 * 全量下载官网PDF附件
 * 67个直接链接 + 78个详情页检测附件
 */
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const BASE = 'https://www.saac.gov.cn';
const DOWNLOAD_DIR = '/home/lm-3/lm-project/archive-ai-portal/docs/16、标准规范、法规区/官方下载';
fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });

function download(url, filepath) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    const file = fs.createWriteStream(filepath);
    mod.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close();
        fs.unlinkSync(filepath);
        return download(res.headers.location, filepath).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        file.close();
        fs.unlinkSync(filepath);
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      res.pipe(file);
      file.on('finish', () => { file.close(); resolve(fs.statSync(filepath).size); });
    }).on('error', (e) => { file.close(); try { fs.unlinkSync(filepath); } catch(x){} reject(e); });
  });
}

function fetchPage(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    mod.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return fetchPage(res.headers.location).then(resolve).catch(reject);
      }
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve(data));
      res.on('error', reject);
    }).on('error', reject);
  });
}

function extractAttachments(html) {
  const attachments = [];
  // 匹配 /files/xxx.pdf 或 /files/xxx.docx
  const fileRegex = /href="([^"]*\/files\/[^"]+\.(pdf|docx?))"/gi;
  let m;
  while ((m = fileRegex.exec(html)) !== null) {
    let url = m[1];
    if (!url.startsWith('http')) url = BASE + url;
    attachments.push({ url, ext: m[2].toLowerCase() });
  }
  return attachments;
}

function sanitizeFilename(name) {
  return name.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').substring(0, 80);
}

async function main() {
  const directFiles = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/downloadable-files.json', 'utf-8'));
  const standards = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-standards.json', 'utf-8'));
  const laws = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-laws.json', 'utf-8'));

  let downloaded = 0, failed = 0, skipped = 0;
  const results = [];

  // === Phase 1: 下载67个直接PDF ===
  console.log('━━━ Phase 1: 直接PDF下载 (67个) ━━━');
  for (const f of directFiles) {
    const ext = path.extname(f.url).split('?')[0] || '.pdf';
    const filename = sanitizeFilename(f.title) + ext;
    const filepath = path.join(DOWNLOAD_DIR, filename);

    // 跳过已存在的
    if (fs.existsSync(filepath) && fs.statSync(filepath).size > 1000) {
      console.log(`  ⊙ 已存在: ${filename}`);
      skipped++;
      downloaded++;
      results.push({ title: f.title, file: filename, size: fs.statSync(filepath).size, source: 'direct' });
      continue;
    }

    try {
      console.log(`  ↓ ${f.title.substring(0,40)}...`);
      const size = await download(f.url, filepath);
      console.log(`    ✅ ${size} bytes`);
      downloaded++;
      results.push({ title: f.title, file: filename, size, source: 'direct' });
    } catch (e) {
      console.log(`    ❌ ${e.message}`);
      failed++;
      results.push({ title: f.title, file: filename, error: e.message, source: 'direct' });
    }
    await new Promise(r => setTimeout(r, 500));
  }

  // === Phase 2: 访问78个详情页找附件 ===
  console.log('\n━━━ Phase 2: 详情页附件检测 (78个) ━━━');
  const detailPages = [
    ...standards.filter(s => s.url.includes('.shtml') && !s.url.includes('/files/')).map(s => ({ title: s.full_title, url: s.url })),
    ...laws.filter(l => l.url.includes('.shtml') && !l.url.includes('/files/')).map(l => ({ title: l.title, url: l.url }))
  ];

  for (const page of detailPages) {
    try {
      const html = await fetchPage(page.url);
      const attachments = extractAttachments(html);
      if (attachments.length > 0) {
        for (const att of attachments) {
          const ext = att.ext || '.pdf';
          const filename = sanitizeFilename(page.title) + ext;
          const filepath = path.join(DOWNLOAD_DIR, filename);

          if (fs.existsSync(filepath) && fs.statSync(filepath).size > 1000) {
            console.log(`  ⊙ 已存在: ${filename}`);
            skipped++;
            downloaded++;
            results.push({ title: page.title, file: filename, size: fs.statSync(filepath).size, source: 'detail' });
            continue;
          }

          console.log(`  ↓ [附件] ${page.title.substring(0,40)}...`);
          try {
            const size = await download(att.url, filepath);
            console.log(`    ✅ ${size} bytes`);
            downloaded++;
            results.push({ title: page.title, file: filename, size, source: 'detail' });
          } catch (e) {
            console.log(`    ❌ ${e.message}`);
            failed++;
          }
        }
      } else {
        console.log(`  ⚠️ 无附件: ${page.title.substring(0,40)}`);
        results.push({ title: page.title, file: null, source: 'detail', noAttachment: true });
      }
    } catch (e) {
      console.log(`  ❌ 页面失败: ${page.title.substring(0,40)} - ${e.message}`);
      results.push({ title: page.title, file: null, source: 'detail', error: e.message });
    }
    await new Promise(r => setTimeout(r, 800));
  }

  // === 汇总 ===
  console.log('\n━━━ 下载汇总 ━━━');
  console.log(`  下载成功: ${downloaded}`);
  console.log(`  跳过已存在: ${skipped}`);
  console.log(`  失败: ${failed}`);
  console.log(`  下载目录: ${DOWNLOAD_DIR}`);

  const actualFiles = fs.readdirSync(DOWNLOAD_DIR).filter(f => /\.(pdf|docx?)$/i.test(f));
  console.log(`  实际文件数: ${actualFiles.length}`);

  // 保存结果
  fs.writeFileSync('/home/lm-3/lm-project/archive-ai-portal/data/download-results.json', JSON.stringify(results, null, 2));
  console.log(`  结果已保存: download-results.json`);
}

main().catch(e => { console.error(e); process.exit(1); });
