/**
 * Phase 2修复：访问详情页提取附件并下载
 * 修复：正确拼接 /files/xxx.pdf 的完整URL
 */
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const BASE = 'https://www.saac.gov.cn';
const DOWNLOAD_DIR = '/home/lm-3/lm-project/archive-ai-portal/docs/16、标准规范、法规区/官方下载';

function download(url, filepath) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    const file = fs.createWriteStream(filepath);
    mod.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close(); fs.unlinkSync(filepath);
        return download(res.headers.location, filepath).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        file.close(); fs.unlinkSync(filepath);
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
  // 修复：确保 /files/xxx.pdf 拼接完整域名
  const fileRegex = /href="((?:\/files\/|https?:\/\/[^"]*\/files\/)[^"]+\.(pdf|docx?))"/gi;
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
  const standards = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-standards.json', 'utf-8'));
  const laws = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-laws.json', 'utf-8'));
  const prevResults = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/download-results.json', 'utf-8'));

  // 收集详情页：排除已成功的
  const successTitles = new Set(prevResults.filter(r => r.size && r.size > 0).map(r => r.title));
  const detailPages = [
    ...standards.filter(s => s.url.includes('.shtml') && !s.url.includes('/files/')).map(s => ({ title: s.full_title, url: s.url })),
    ...laws.filter(l => l.url.includes('.shtml') && !l.url.includes('/files/')).map(l => ({ title: l.title, url: l.url }))
  ].filter(p => !successTitles.has(p.title));

  console.log(`待处理详情页: ${detailPages.length} 个`);

  let downloaded = 0, failed = 0, noAttachment = 0;
  const results = [];

  for (const page of detailPages) {
    try {
      const html = await fetchPage(page.url);
      const attachments = extractAttachments(html);

      if (attachments.length === 0) {
        console.log(`  ⚠️ 无附件: ${page.title.substring(0,50)}`);
        noAttachment++;
        continue;
      }

      for (const att of attachments) {
        const ext = att.ext || '.pdf';
        const filename = sanitizeFilename(page.title) + ext;
        const filepath = path.join(DOWNLOAD_DIR, filename);

        if (fs.existsSync(filepath) && fs.statSync(filepath).size > 1000) {
          console.log(`  ⊙ 已存在: ${filename.substring(0,50)}`);
          downloaded++;
          continue;
        }

        console.log(`  ↓ ${page.title.substring(0,40)}...`);
        console.log(`    URL: ${att.url.substring(0,80)}`);
        try {
          const size = await download(att.url, filepath);
          console.log(`    ✅ ${size} bytes`);
          downloaded++;
          results.push({ title: page.title, file: filename, size });
        } catch (e) {
          console.log(`    ❌ ${e.message}`);
          failed++;
        }
      }
    } catch (e) {
      console.log(`  ❌ 页面失败: ${page.title.substring(0,40)} - ${e.message}`);
      failed++;
    }
    await new Promise(r => setTimeout(r, 800));
  }

  console.log(`\n━━━ Phase 2 修复结果 ━━━`);
  console.log(`  下载成功: ${downloaded}`);
  console.log(`  无附件: ${noAttachment}`);
  console.log(`  失败: ${failed}`);

  const actualFiles = fs.readdirSync(DOWNLOAD_DIR).filter(f => /\.(pdf|docx?)$/i.test(f));
  console.log(`\n  官方下载目录总文件数: ${actualFiles.length}`);
  console.log(`  总大小: ${(actualFiles.reduce((s,f) => s + fs.statSync(path.join(DOWNLOAD_DIR,f)).size, 0) / 1024 / 1024).toFixed(1)} MB`);
}

main().catch(e => { console.error(e); process.exit(1); });
