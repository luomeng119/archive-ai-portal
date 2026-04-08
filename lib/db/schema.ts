import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

// 知识表（核心表）
export const knowledge = sqliteTable('knowledge', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  content: text('content').notNull(),
  category: text('category').notNull(),
  subcategory: text('subcategory'),
  tags: text('tags'), // JSON string: ["档案法","保密"]
  source: text('source'),
  sourceUrl: text('source_url'),
  fileType: text('file_type'),
  charCount: integer('char_count'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(new Date()),
});

// 法规/标准表
export const standards = sqliteTable('standards', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  stdNumber: text('std_number').notNull(),       // 标准号：GB/T 11821-2002
  stdName: text('std_name').notNull(),           // 标准名称
  stdType: text('std_type').notNull(),           // 类型：国标/行标/地标/部令
  issueDate: integer('issue_date', { mode: 'timestamp' }),
  effectiveDate: integer('effective_date', { mode: 'timestamp' }),
  department: text('department'),
  contentSummary: text('content_summary'),
  fullText: text('full_text'),
  isCurrent: integer('is_current', { mode: 'boolean' }).default(true),
  supersededBy: text('superseded_by'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
});

// FAQ 问答表
export const faq = sqliteTable('faq', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  question: text('question').notNull(),
  answer: text('answer').notNull(),
  category: text('category'),
  viewCount: integer('view_count').default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
});

// 搜索词统计（热门搜索）
export const searchStats = sqliteTable('search_stats', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  keyword: text('keyword').notNull(),
  searchCount: integer('search_count').default(1),
  lastSearched: integer('last_searched', { mode: 'timestamp' }).default(new Date()),
});

// 用户表
export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  openid: text('openid').unique(),
  unionId: text('union_id'),
  nickname: text('nickname').notNull().default('档案学友'),
  avatarUrl: text('avatar_url'),
  role: text('role').notNull().default('user'), // user / admin
  status: integer('status').notNull().default(1), // 1=正常 0=禁用
  lastLoginAt: integer('last_login_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(new Date()),
});

// 对话历史表
export const chatSessions = sqliteTable('chat_sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull().references(() => users.id),
  title: text('title').notNull().default('新对话'),
  messageCount: integer('message_count').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(new Date()),
});

// 对话消息表
export const chatMessages = sqliteTable('chat_messages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: integer('session_id').notNull().references(() => chatSessions.id),
  role: text('role').notNull(), // user / assistant / system
  content: text('content').notNull(),
  sources: text('sources'), // JSON array
  metadata: text('metadata'), // JSON
  createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
});

// 收藏表
export const favorites = sqliteTable('favorites', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull().references(() => users.id),
  knowledgeId: integer('knowledge_id').notNull().references(() => knowledge.id),
  note: text('note'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(new Date()),
});

// Types
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type ChatSession = typeof chatSessions.$inferSelect;
export type NewChatSession = typeof chatSessions.$inferInsert;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type NewChatMessage = typeof chatMessages.$inferInsert;
export type Favorite = typeof favorites.$inferSelect;
export type NewFavorite = typeof favorites.$inferInsert;
export type Knowledge = typeof knowledge.$inferSelect;
export type NewKnowledge = typeof knowledge.$inferInsert;
export type Standard = typeof standards.$inferSelect;
export type NewStandard = typeof standards.$inferInsert;
export type Faq = typeof faq.$inferSelect;
export type NewFaq = typeof faq.$inferInsert;
export type SearchStat = typeof searchStats.$inferSelect;
