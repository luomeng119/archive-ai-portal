import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';
import path from 'path';

// 数据库文件路径：项目根目录下的 data/knowledge.db
const DB_PATH = path.join(process.cwd(), '..', 'data', 'knowledge.db');

// 确保使用绝对路径（Docker 和本地都兼容）
function getDbPath(): string {
  // 优先使用环境变量
  if (process.env.DATABASE_PATH) return process.env.DATABASE_PATH;
  // 开发环境：项目根目录 data/
  const localPath = path.join(process.cwd(), 'data', 'knowledge.db');
  return localPath;
}

export function createDb() {
  const dbPath = getDbPath();
  // 确保目录存在
  const fs = require('fs');
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const sqlite = new Database(dbPath);

  // 启用 WAL 模式（更好的并发读性能）
  sqlite.pragma('journal_mode = WAL');
  // 外键约束
  sqlite.pragma('foreign_keys = ON');

  const db = drizzle(sqlite, { schema });

  return { db, sqlite };
}

// 单例（API Route 中复用）
let _instance: ReturnType<typeof createDb> | null = null;

export function getDb() {
  if (!_instance) {
    _instance = createDb();
  }
  return _instance;
}

// 初始化表结构（首次运行时调用）
export function initDatabase(sqlite: Database.Database) {
  // 创建 knowledge 表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS knowledge (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      title       TEXT NOT NULL,
      content     TEXT NOT NULL,
      category    TEXT NOT NULL,
      subcategory TEXT,
      tags        TEXT,
      source      TEXT,
      source_url  TEXT,
      file_type   TEXT,
      char_count  INTEGER,
      created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建 standards 表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS standards (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      std_number      TEXT NOT NULL,
      std_name        TEXT NOT NULL,
      std_type        TEXT NOT NULL,
      issue_date      DATETIME,
      effective_date  DATETIME,
      department      TEXT,
      content_summary TEXT,
      full_text       TEXT,
      is_current      INTEGER DEFAULT 1,
      superseded_by   TEXT,
      created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建 faq 表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS faq (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      question    TEXT NOT NULL,
      answer      TEXT NOT NULL,
      category    TEXT,
      view_count  INTEGER DEFAULT 0,
      created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建 search_stats 表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS search_stats (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      keyword       TEXT NOT NULL,
      search_count  INTEGER DEFAULT 1,
      last_searched DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建 users 表（用户体系）
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      openid        VARCHAR(64) UNIQUE,
      union_id      VARCHAR(64),
      nickname      VARCHAR(100) NOT NULL DEFAULT '档案学友',
      avatar_url    TEXT,
      role          VARCHAR(20) NOT NULL DEFAULT 'user',
      status        INTEGER NOT NULL DEFAULT 1,
      last_login_at DATETIME,
      created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建 chat_sessions 表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS chat_sessions (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id       INTEGER NOT NULL,
      title         VARCHAR(200) NOT NULL DEFAULT '新对话',
      message_count INTEGER NOT NULL DEFAULT 0,
      created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // 创建 chat_messages 表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id    INTEGER NOT NULL,
      role          VARCHAR(20) NOT NULL,
      content       TEXT NOT NULL,
      sources       TEXT,
      metadata      TEXT,
      created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_id) REFERENCES chat_sessions(id)
    )
  `);

  // 创建 favorites 表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS favorites (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id       INTEGER NOT NULL,
      knowledge_id  INTEGER NOT NULL,
      note          TEXT,
      created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (knowledge_id) REFERENCES knowledge(id),
      UNIQUE(user_id, knowledge_id)
    )
  `);

  // 创建 FTS5 全文检索虚拟表
  sqlite.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(
      title,
      content,
      category,
      tags,
      content='knowledge',
      content_rowid='id'
    )
  `);

  // 创建索引
  sqlite.exec(`
    CREATE INDEX IF NOT EXISTS idx_knowledge_category ON knowledge(category);
    CREATE INDEX IF NOT EXISTS idx_knowledge_title ON knowledge(title);
    CREATE INDEX IF NOT EXISTS idx_faq_category ON faq(category);
    CREATE INDEX IF NOT EXISTS idx_search_stats_keyword ON search_stats(keyword);
    CREATE INDEX IF NOT EXISTS idx_users_openid ON users(openid);
    CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_id ON chat_sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_chat_messages_session_id ON chat_messages(session_id);
    CREATE INDEX IF NOT EXISTS idx_favorites_user_id ON favorites(user_id);
    CREATE INDEX IF NOT EXISTS idx_favorites_knowledge_id ON favorites(knowledge_id);
  `);

  if (process.env.NODE_ENV === 'development') console.log('[DB] 数据库初始化完成');
}

// FTS5 触发器：保持 knowledge 表和 knowledge_fts 同步
export function setupFtsTriggers(sqlite: Database.Database) {
  sqlite.exec(`
    -- 插入时同步到 FTS
    CREATE TRIGGER IF NOT EXISTS knowledge_ai AFTER INSERT ON knowledge BEGIN
      INSERT INTO knowledge_fts(rowid, title, content, category, tags)
      VALUES (new.id, new.title, new.content, new.category, new.tags);
    END;

    -- 更新时同步到 FTS
    CREATE TRIGGER IF NOT EXISTS knowledge_au AFTER UPDATE ON knowledge BEGIN
      INSERT INTO knowledge_fts(knowledge_fts, rowid, title, content, category, tags)
      VALUES ('delete', old.id, old.title, old.content, old.category, old.tags);
      INSERT INTO knowledge_fts(rowid, title, content, category, tags)
      VALUES (new.id, new.title, new.content, new.category, new.tags);
    END;

    -- 删除时从 FTS 移除
    CREATE TRIGGER IF NOT EXISTS knowledge_ad AFTER DELETE ON knowledge BEGIN
      INSERT INTO knowledge_fts(knowledge_fts, rowid, title, content, category, tags)
      VALUES ('delete', old.id, old.title, old.content, old.category, old.tags);
    END;
  `);
  if (process.env.NODE_ENV === 'development') console.log('[DB] FTS5 触发器设置完成');
}

export { schema };
