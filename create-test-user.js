const Database = require('better-sqlite3');
const fs = require('fs');
const { SignJWT } = require('jose');

async function main() {
  const db = new Database('data/knowledge.db');
  try {
    db.prepare("INSERT INTO users (openid, nickname, avatar_url) VALUES (?, ?, ?)").run(
      'test_openid_001', '测试档案人', 'https://example.com/avatar.png'
    );
    console.log('OK: user created');
  } catch(e) {
    if (e.message.includes('UNIQUE')) console.log('OK: user exists');
    else { console.log('ERR:', e.message); db.close(); return; }
  }
  const user = db.prepare("SELECT * FROM users WHERE openid=?").get('test_openid_001');
  console.log('USER_ID=' + user.id + ' NICK=' + user.nickname);
  const secret = new TextEncoder().encode('archive-ai-jwt-secret-key-2026-change-in-production');
  const token = await new SignJWT({ userId: user.id, openid: user.openid, role: user.role })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('7d').sign(secret);
  fs.writeFileSync('/tmp/test-token.txt', token);
  console.log('TOKEN=' + token.substring(0, 50));
  db.close();
}
main().catch(e => { console.error('ERR:', e); process.exit(1); });
