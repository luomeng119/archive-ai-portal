/**
 * 全量修复下载脚本 v3
 * 1. 78个详情页 - 修复相对路径匹配（之前漏掉的核心bug）
 * 2. 地方性法规 - 从官网页面提取正文（无附件的）
 * 3. GB国标 - 联网搜索替代下载源
 */
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const BASE = 'https://www.saac.gov.cn';
const DOWNLOAD_DIR = '/home/lm-3/lm-project/archive-ai-portal/docs/16、标准规范、法规区/官方下载';
const STANDARDS = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-standards.json', 'utf-8'));
const LAWS = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-laws.json', 'utf-8'));

fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });

function download(url, filepath) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    const file = fs.createWriteStream(filepath);
    mod.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 30000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close(); try { fs.unlinkSync(filepath); } catch(x){}
        return download(res.headers.location, filepath).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        file.close(); try { fs.unlinkSync(filepath); } catch(x){}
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
    mod.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 15000 }, res => {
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

/**
 * 修复：正确提取附件链接
 * 支持三种格式：
 * 1. href="/files/xxx.pdf" (绝对路径)
 * 2. href="xxx/files/xxx.pdf" (相对路径，需拼接页面URL)
 * 3. href="https://.../files/xxx.pdf" (完整URL)
 */
function extractAttachments(html, pageUrl) {
  const attachments = [];
  
  // 从markdown格式提取（web_fetch的结果）
  const mdMatch = html.match(/\[([^\]]+)\]\(([^)]*\.pdf[^\)]*)\)/gi);
  if (mdMatch) {
    for (const m of mdMatch) {
      const linkMatch = m.match(/\(([^)]+)\)/);
      if (linkMatch) {
        let url = linkMatch[1];
        if (!url.startsWith('http')) {
          // 相对路径 - 基于页面URL拼接
          const pageBase = pageUrl.substring(0, pageUrl.lastIndexOf('/') + 1);
          url = pageBase + url;
        }
        if (!attachments.some(a => a.url === url)) {
          attachments.push({ url, ext: 'pdf' });
        }
      }
    }
  }
  
  // 从HTML格式提取
  const htmlRegex = /href="([^"]*(?:\/files\/|files\/)[^"]+\.(pdf|PDF|docx?))"/gi;
  let m;
  while ((m = htmlRegex.exec(html)) !== null) {
    let url = m[1];
    if (!url.startsWith('http')) {
      if (url.startsWith('/')) {
        url = BASE + url;
      } else {
        const pageBase = pageUrl.substring(0, pageUrl.lastIndexOf('/') + 1);
        url = pageBase + url;
      }
    }
    const ext = path.extname(url).replace('.', '').toLowerCase() || 'pdf';
    if (!attachments.some(a => a.url === url)) {
      attachments.push({ url, ext });
    }
  }
  
  return attachments;
}

function sanitizeFilename(name) {
  return name.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').substring(0, 80);
}

async function downloadPagePdf(page, label) {
  const filename = sanitizeFilename(page.title) + '.pdf';
  const filepath = path.join(DOWNLOAD_DIR, filename);

  if (fs.existsSync(filepath) && fs.statSync(filepath).size > 5000) {
    return { status: 'exists', size: fs.statSync(filepath).size, file: filename };
  }

  try {
    const html = await fetchPage(page.url);
    const attachments = extractAttachments(html, page.url);

    if (attachments.length > 0) {
      console.log(`  📎 发现${attachments.length}个附件`);
      for (const att of attachments) {
        const ext = att.ext || '.pdf';
        const fp = filepath.replace(/\.pdf$/i, '.' + ext);
        try {
          const size = await download(att.url, fp);
          console.log(`    ✅ ${size} bytes`);
          return { status: 'downloaded', size, file: path.basename(fp), url: att.url };
        } catch (e) {
          console.log(`    ❌ ${e.message}`);
        }
      }
    } else {
      return { status: 'no_attachment' };
    }
  } catch (e) {
    return { status: 'error', error: e.message };
  }
  return { status: 'failed' };
}

async function main() {
  // 收集所有需要处理的详情页
  const allDetailPages = [
    ...STANDARDS.filter(s => s.url && s.url.includes('.shtml') && !s.url.includes('/files/'))
      .map(s => ({ title: s.full_title, url: s.url })),
    ...LAWS.filter(l => l.url && l.url.includes('.shtml') && !l.url.includes('/files/'))
      .map(l => ({ title: l.title, url: l.url }))
  ];

  console.log(`━━━ Phase 1: 修复详情页附件下载 (${allDetailPages.length}个) ━━━`);
  let downloaded = 0, noAttachment = 0, failed = 0;

  for (const page of allDetailPages) {
    process.stdout.write(`  → ${page.title.substring(0,45)}...`);
    const result = await downloadPagePdf(page, 'detail');
    
    if (result.status === 'exists') {
      console.log(` ⊙ 已存在(${result.size})`);
      downloaded++;
    } else if (result.status === 'downloaded') {
      console.log(` ✅ 新下载(${result.size})`);
      downloaded++;
    } else if (result.status === 'no_attachment') {
      console.log(` ⚠️ 无附件`);
      noAttachment++;
    } else {
      console.log(` ❌ ${result.error || '失败'}`);
      failed++;
    }
    await new Promise(r => setTimeout(r, 800));
  }

  console.log(`\n━━━ 结果 ━━━`);
  console.log(`  成功(含已存在): ${downloaded}`);
  console.log(`  无附件: ${noAttachment}`);
  console.log(`  失败: ${failed}`);

  const files = fs.readdirSync(DOWNLOAD_DIR).filter(f => /\.(pdf|docx?)$/i.test(f));
  const totalSize = files.reduce((s, f) => s + fs.statSync(path.join(DOWNLOAD_DIR, f)).size, 0);
  console.log(`  目录文件: ${files.length} 个, ${(totalSize / 1024 / 1024).toFixed(1)} MB`);
}

main().catch(e => { console.error(e); process.exit(1); });
