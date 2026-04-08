/**
 * 页面组件测试 - 验证核心页面渲染
 */
import { describe, it, expect } from 'vitest';
import { retrieve, ragQuery, getKnowledgeBase } from '../lib/llamaindex/rag';
import { recognizeIntent } from '../lib/langgraph/workflow';

describe('知识库完整性测试', () => {
  it('知识库应该包含至少14条记录', () => {
    const kb = getKnowledgeBase();
    expect(kb.length).toBeGreaterThanOrEqual(14);
  });

  it('知识库每条记录应该有必要字段', () => {
    const kb = getKnowledgeBase();
    for (const doc of kb) {
      expect(doc.id).toBeTruthy();
      expect(doc.title).toBeTruthy();
      expect(doc.content).toBeTruthy();
      expect(doc.metadata.category).toBeTruthy();
      expect(doc.metadata.date).toBeTruthy();
    }
  });

  it('知识库应该覆盖所有分类', () => {
    const kb = getKnowledgeBase();
    const categories = new Set(kb.map(d => d.metadata.category));
    expect(categories.has('法规标准')).toBe(true);
    expect(categories.has('业务知识')).toBe(true);
    expect(categories.has('行业报告')).toBe(true);
    expect(categories.has('案例分享')).toBe(true);
  });
});

describe('搜索功能边界测试', () => {
  it('空查询应该返回空结果', async () => {
    const results = await retrieve('', 3);
    expect(results.length).toBe(0);
  });

  it('单字查询应该返回空结果（长度<=1被过滤）', async () => {
    const results = await retrieve('的', 3);
    expect(results.length).toBe(0);
  });

  it('检索结果应该按相关性排序', async () => {
    const results = await retrieve('档案法', 5);
    if (results.length > 1) {
      for (let i = 1; i < results.length; i++) {
        expect(results[i - 1].score).toBeGreaterThanOrEqual(results[i].score);
      }
    }
  });

  it('topK参数应该生效', async () => {
    const results3 = await retrieve('档案', 3);
    const results5 = await retrieve('档案', 5);
    expect(results3.length).toBeLessThanOrEqual(3);
    expect(results5.length).toBeLessThanOrEqual(5);
  });

  it('检索结果应该包含高亮信息', async () => {
    const results = await retrieve('数字化', 3);
    if (results.length > 0) {
      expect(results[0].highlights).toBeDefined();
      expect(Array.isArray(results[0].highlights)).toBe(true);
    }
  });
});

describe('中文查询兼容性测试', () => {
  it('"什么是档案法" 应该返回相关结果', async () => {
    const result = await ragQuery('什么是档案法');
    expect(result.sources.length).toBeGreaterThan(0);
    expect(result.answer).toContain('档案');
  });

  it('"档案数字化怎么做" 应该返回相关结果', async () => {
    const result = await ragQuery('档案数字化怎么做');
    expect(result.sources.length).toBeGreaterThan(0);
  });

  it('混合中英文查询应该能工作', async () => {
    const results = await retrieve('DA/T 22 档案数字化', 3);
    expect(results.length).toBeGreaterThan(0);
  });
});

describe('意图识别增强测试', () => {
  it('搜索类关键词应该识别为search', async () => {
    const intents = ['查找档案法', '搜索数字化规范', '帮我找保管期限'];
    for (const q of intents) {
      const intent = await recognizeIntent(q);
      expect(intent.type).toBe('search');
    }
  });

  it('疑问句应该识别为qa或search', async () => {
    const testCases = [
      { q: '什么是档案法', expectTypes: ['qa', 'search'] },
      { q: '如何整理档案', expectTypes: ['qa', 'search'] },
    ];
    for (const { q, expectTypes } of testCases) {
      const intent = await recognizeIntent(q);
      expect(expectTypes).toContain(intent.type);
    }
  });

  it('闲聊应该识别为chat', async () => {
    const intents = ['你好', '谢谢', '再见'];
    for (const q of intents) {
      const intent = await recognizeIntent(q);
      expect(intent.type).toBe('chat');
    }
  });
});
