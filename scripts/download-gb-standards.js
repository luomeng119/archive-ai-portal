/**
 * Step 2: 从 openstd.samr.gov.cn 下载26个GB国标
 */
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom') || {};

const DOWNLOAD_DIR = '/home/lm-3/lm-project/archive-ai-portal/docs/16、标准规范、法规区/官方下载';
fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });

function fetch(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    mod.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return fetch(res.headers.location).then(resolve).catch(reject);
      }
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve({ html: data, headers: res.headers }));
      res.on('error', reject);
    }).on('error', reject);
  });
}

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
        file.close(); try { fs.unlinkSync(filepath); } catch(x){}
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      res.pipe(file);
      file.on('finish', () => { file.close(); resolve(fs.statSync(filepath).size); });
    }).on('error', (e) => { file.close(); try { fs.unlinkSync(filepath); } catch(x){} reject(e); });
  });
}

function sanitizeFilename(name) {
  return name.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').substring(0, 80);
}

async function main() {
  const standards = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-standards.json', 'utf-8'));
  const gbStandards = standards.filter(s => s.url && s.url.includes('samr.gov.cn'));

  console.log(`国标数量: ${gbStandards.length}`);
  let downloaded = 0, failed = 0, skipped = 0;

  for (const std of gbStandards) {
    const filename = sanitizeFilename(std.full_title) + '.pdf';
    const filepath = path.join(DOWNLOAD_DIR, filename);

    if (fs.existsSync(filepath) && fs.statSync(filepath).size > 1000) {
      console.log(`  ⊙ 已存在: ${filename.substring(0,50)}`);
      skipped++; downloaded++;
      continue;
    }

    // 尝试直接访问samr链接，看能否拿到下载地址
    console.log(`  → ${std.full_title.substring(0,50)}`);
    console.log(`    URL: ${std.url.substring(0,80)}`);

    try {
      const page = await fetch(std.url);
      const html = page.html;

      // 尝试找PDF下载链接
      const pdfMatch = html.match(/href="([^"]*\.pdf[^"]*)"/i);
      const downloadMatch = html.match(/href="([^"]*(?:download|getFile|file)[^"]*)"/i);
      const attachMatch = html.match(/href="([^"]*\/files\/[^"]+)"/i);

      let pdfUrl = pdfMatch?.[1] || downloadMatch?.[1] || attachMatch?.[1];
      if (pdfUrl && !pdfUrl.startsWith('http')) {
        const base = new URL(std.url);
        pdfUrl = base.origin + pdfUrl;
      }

      if (pdfUrl) {
        console.log(`    ↓ 下载: ${pdfUrl.substring(0,80)}`);
        const size = await download(pdfUrl, filepath);
        console.log(`    ✅ ${size} bytes`);
        downloaded++;
      } else {
        // 提取正文文本作为fallback
        const textMatch = html.match(/<div[^>]*class="[^"]*content[^"]*"[^>]*>([\s\S]*?)<\/div>/i)
          || html.match(/<div[^>]*class="[^"]*text[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
        
        if (textMatch) {
          const text = textMatch[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
          if (text.length > 200) {
            const txtFile = filepath.replace('.pdf', '.txt');
            fs.writeFileSync(txtFile, text);
            console.log(`    ✅ 提取正文 ${text.length} 字符 → ${path.basename(txtFile)}`);
            downloaded++;
          } else {
            console.log(`    ⚠️ 正文太短(${text.length}字符)，跳过`);
            failed++;
          }
        } else {
          console.log(`    ⚠️ 未找到PDF链接和正文`);
          failed++;
        }
      }
    } catch (e) {
      console.log(`    ❌ ${e.message.substring(0,80)}`);
      failed++;
    }

    await new Promise(r => setTimeout(r, 1500));
  }

  console.log(`\n━━━ 国标下载汇总 ━━━`);
  console.log(`  成功: ${downloaded}, 跳过: ${skipped}, 失败: ${failed}`);
}

main().catch(e => { console.error(e); process.exit(1); });
