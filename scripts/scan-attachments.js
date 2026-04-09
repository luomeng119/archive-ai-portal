/**
 * 检测官网链接类型：直接PDF/DOCX vs 详情页
 */
const fs = require('fs');
const https = require('https');
const http = require('http');

const standards = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-standards.json', 'utf-8'));
const laws = JSON.parse(fs.readFileSync('/home/lm-3/lm-project/archive-ai-portal/data/official-laws.json', 'utf-8'));

function head(url) {
  return new Promise((resolve) => {
    const mod = url.startsWith('https') ? https : http;
    const req = mod.request(url, { method: 'HEAD', headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 10000 }, (res) => {
      resolve({ status: res.statusCode, type: res.headers['content-type'] || '', size: res.headers['content-length'] || 0, location: res.headers['location'] || '' });
      res.resume();
    });
    req.on('error', () => resolve({ status: 0, type: '', size: 0 }));
    req.on('timeout', () => { req.destroy(); resolve({ status: 0, type: '', size: 0 }); });
    req.end();
  });
}

function classifyUrl(url) {
  if (!url) return '无链接';
  if (url.match(/\.(pdf|docx?|xls)$/i)) return '直接文件';
  if (url.includes('/files/')) return '直接文件';
  if (url.includes('samr.gov.cn')) return '外链(国标网)';
  if (url.includes('npc.gov.cn')) return '外链(人大网)';
  if (url.includes('.shtml')) return '详情页';
  return '其他';
}

// 先用URL模式分类
const allItems = [];
for (const s of standards) allItems.push({ title: s.full_title, url: s.url, source: '标准' });
for (const l of laws) allItems.push({ title: l.title, url: l.url, source: '法规' });

const byType = {};
for (const item of allItems) {
  const type = classifyUrl(item.url);
  if (!byType[type]) byType[type] = [];
  byType[type].push(item);
}

console.log('=== URL类型分布 ===');
for (const [t, items] of Object.entries(byType)) {
  console.log(`  ${t}: ${items.length}条`);
}

// 输出直接文件链接
console.log('\n=== 直接PDF/DOCX链接（可直接下载）===');
const directFiles = byType['直接文件'] || [];
for (const item of directFiles) {
  const ext = item.url.match(/\.(pdf|docx?|xls)/i);
  console.log(`  [${ext ? ext[1].toUpperCase() : 'FILE'}] ${item.title.substring(0,40)}`);
  console.log(`    ${item.url}`);
}

// 输出详情页数量
console.log(`\n=== 需要访问详情页找附件: ${(byType['详情页'] || []).length}条 ===`);

// 外链
console.log(`\n=== 外链（需单独处理）: ${(byType['外链(国标网)'] || []).length + (byType['外链(人大网)'] || []).length}条 ===`);

// 无链接
console.log(`\n=== 无链接: ${(byType['无链接'] || []).length}条 ===`);
console.log('  (主要是地方性法规，官网只列标题)');

// 保存直接文件列表
const downloadable = directFiles.map(i => ({
  title: i.title,
  url: i.url,
  source: i.source,
  filename: i.url.split('/').pop()
}));
fs.writeFileSync('/home/lm-3/lm-project/archive-ai-portal/data/downloadable-files.json', JSON.stringify(downloadable, null, 2));
console.log(`\n✅ 可直接下载列表已保存: ${downloadable.length}条`);
