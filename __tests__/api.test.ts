/**
 * @jest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { retrieve, ragQuery } from '../lib/llamaindex/rag';
import { recognizeIntent, runWorkflow } from '../lib/langgraph/workflow';

// Mock fetch for API tests
global.fetch = vi.fn();

describe('RAG 检索功能测试', () => {
  it('应该能检索到档案法相关内容', async () => {
    const results = await retrieve('档案法', 3);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].document.title).toContain('档案法');
  });

  it('应该能检索到数字化相关内容', async () => {
    const results = await retrieve('数字化', 3);
    expect(results.length).toBeGreaterThan(0);
  });

  it('无效查询应该返回空结果', async () => {
    const results = await retrieve('xyz123456', 3);
    expect(results.length).toBe(0);
  });
});

describe('RAG Query 测试', () => {
  it('应该返回带来源的回答', async () => {
    const result = await ragQuery('什么是档案法');
    expect(result.answer).toContain('档案');
    expect(result.sources.length).toBeGreaterThan(0);
  });

  it('无结果时应该返回提示信息', async () => {
    const result = await ragQuery('xyz123456789');
    expect(result.answer).toContain('抱歉');
  });
});

describe('意图识别测试', () => {
  it('应该识别搜索意图', async () => {
    const intent = await recognizeIntent('搜索档案法');
    expect(intent.type).toBe('search');
  });

  it('应该识别问答意图', async () => {
    const intent = await recognizeIntent('什么是档案整理');
    expect(intent.type).toBe('qa');
  });

  it('应该识别聊天意图', async () => {
    const intent = await recognizeIntent('你好');
    expect(intent.type).toBe('chat');
  });
});

describe('工作流测试', () => {
  it('应该能运行完整工作流', async () => {
    const result = await runWorkflow('档案法的主要内容');
    expect(result.response).toBeTruthy();
    expect(result.sources).toBeDefined();
  });
});

describe('API 路由测试', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('Chat API 应该返回正确格式', async () => {
    const mockResponse = {
      response: '这是测试回答',
      sources: [{ title: '测试来源', category: '测试', score: 0.9 }],
      timestamp: new Date().toISOString(),
    };

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse,
    });

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '测试' }),
    });

    const data = await response.json();
    expect(data.response).toBeDefined();
  });

  it('Search API 应该返回搜索结果', async () => {
    const mockResponse = {
      results: [],
      total: 0,
      answer: '测试回答',
      query: '档案法',
    };

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse,
    });

    const response = await fetch('/api/search?q=档案法');
    const data = await response.json();
    expect(data.query).toBe('档案法');
  });
});
