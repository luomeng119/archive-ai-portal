/**
 * LlamaIndex RAG 管道 - 档案知识检索 v3
 * 从 knowledge-base.json 动态加载知识库
 */

import { readFile } from "fs/promises";
import { join } from "path";

export interface Document {
  id: string;
  title: string;
  content: string;
  metadata: {
    category: string;
    subcategory?: string;
    date: string;
    source?: string;
    file_type?: string;
    char_count?: number;
    keywords?: string[];
  };
}

export interface RetrievalResult {
  document: Document;
  score: number;
  highlights: string[];
}

// 缓存
let _knowledgeBase: Document[] | null = null;
let _loadedAt = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5分钟缓存

async function loadKnowledgeBase(): Promise<Document[]> {
  const now = Date.now();
  if (_knowledgeBase && (now - _loadedAt) < CACHE_TTL) {
    return _knowledgeBase;
  }

  try {
    const kbPath = join(process.cwd(), "public", "data", "knowledge-base.json");
    const raw = await readFile(kbPath, "utf-8");
    const data = JSON.parse(raw);

    _knowledgeBase = (data.records || []).map((r: any) => ({
      id: r.id,
      title: r.title,
      content: r.content,
      metadata: {
        // 优先从 metadata 中取分类（修复后），兼容旧格式
        category: r.metadata?.category || r.category || "未分类",
        subcategory: r.metadata?.subcategory || r.subcategory,
        date: r.created_at ? r.created_at.slice(0, 10) : "",
        source: r.source_file || r.metadata?.source_file,
        file_type: r.file_type || r.metadata?.file_type,
        char_count: r.char_count || r.content?.length || 0,
        keywords: r.keywords || r.metadata?.keywords,
      },
    }));

    _loadedAt = now;
    if (process.env.NODE_ENV === 'development') console.log(`[RAG] 已加载 ${_knowledgeBase?.length ?? 0} 条知识记录`);
    return _knowledgeBase!;
  } catch (e) {
    console.error("[RAG] 加载 knowledge-base.json 失败，使用内置 fallback:", e);
    return getFallbackKnowledgeBase();
  }
}

// Fallback 内置知识（当 JSON 不存在时使用）
function getFallbackKnowledgeBase(): Document[] {
  return [
    {
      id: "fb_1",
      title: "中华人民共和国档案法",
      content: "为了加强对档案的管理和收集、整理工作，有效地保护和利用档案，为国家经济社会发展服务，制定本法。本法所称档案，是指过去和现在的机关、团体、企业事业单位和其他组织以及个人从事经济、政治、文化、社会、生态文明建设等活动直接形成的对国家和社会有保存价值的各种文字、图表，声像等不同形式的历史记录。档案工作实行统一领导、分级管理的原则，维护档案完整与安全，便于社会各方面的利用。",
      metadata: { category: "法规标准", date: "2024-01" },
    },
    {
      id: "fb_2",
      title: "档案法实施条例",
      content: "为了实施《中华人民共和国档案法》，加强档案事业建设，保障档案工作为党和国家各项事业服务，制定本条例。县级以上人民政府应当加强档案工作，将档案事业纳入国民经济和社会发展规划。档案馆应当建立健全档案接收、保管、利用制度，提高档案管理水平。",
      metadata: { category: "法规标准", date: "2024-01" },
    },
    {
      id: "fb_3",
      title: "机关档案管理规定",
      content: "机关档案工作是机关工作的重要组成部分，是维护机关历史面貌、保障机关工作正常运转的重要条件。机关应当建立档案工作责任制，明确档案工作职责。各单位应当配备专职或兼职档案人员，负责本单位档案的收集、整理、保管和利用工作。",
      metadata: { category: "法规标准", date: "2024-02" },
    },
    {
      id: "fb_4",
      title: "档案整理规范",
      content: "档案整理应当遵循保持文件之间有机联系的原则，便于保管和利用。整理工作包括：分类、组卷、编目、排列等。档案整理的基本单位是卷，一个案卷内文件按形成时间顺序排列。",
      metadata: { category: "业务知识", date: "2024-02" },
    },
    {
      id: "fb_5",
      title: "档案数字化规范",
      content: "档案数字化应当遵循真实性、完整性、可读性、安全性原则。数字化加工应当使用专业设备，保证图像清晰、色彩准确。扫描分辨率一般不低于200dpi，重要档案不低于300dpi。",
      metadata: { category: "业务知识", date: "2024-03" },
    },
  ];
}

/**
 * 检索知识库 v4 — 长度归一化 + 标题加权 + 精确匹配提升
 * 解决：超长文档(185K字)因关键词多而淹没短文档的问题
 */
export async function retrieve(
  query: string,
  topK: number = 5
): Promise<RetrievalResult[]> {
  const knowledgeBase = await loadKnowledgeBase();
  const queryLower = query.toLowerCase().trim();

  // 提取查询关键词
  const rawWords = queryLower.split(/\s+/).filter((w) => w.length > 0);
  const queryWords: string[] = [];
  const containsChinese = (s: string) => /[\u4e00-\u9fff]/.test(s);

  for (const w of rawWords) {
    if (w.length <= 4) {
      if (w.length > 1) queryWords.push(w);
    } else if (containsChinese(w)) {
      for (let i = 0; i <= w.length - 2; i++) {
        queryWords.push(w.substring(i, i + 2));
        if (i <= w.length - 3) queryWords.push(w.substring(i, i + 3));
      }
    } else {
      queryWords.push(w);
    }
  }
  const uniqueWords = Array.from(new Set(queryWords));

  if (uniqueWords.length === 0) {
    return [];
  }

  const scored = knowledgeBase.map((doc) => {
    const contentLower = doc.content.toLowerCase();
    const titleLower = doc.title.toLowerCase();
    const catLower = (doc.metadata.category || "").toLowerCase();
    
    let score = 0;
    let titleMatchScore = 0;
    let contentMatchCount = 0;
    const matchedKeywords: string[] = [];
    const highlights: string[] = [];

    // ====== 1. 标题匹配（高权重）======
    // 完全匹配整个查询
    if (titleLower.includes(queryLower)) {
      titleMatchScore += 3.0;
      highlights.push(`标题匹配: ${doc.title}`);
    }
    
    // 标题中的每个查询词
    for (const word of uniqueWords) {
      if (titleLower.includes(word)) {
        titleMatchScore += 0.8;
        if (!matchedKeywords.includes(word)) matchedKeywords.push(word);
      }
    }

    // ====== 2. 内容匹配（归一化，防止长文档优势）======
    const contentLen = contentLower.length;
    // 文档长度归一化因子：10K字为基准，越长除数越大
    const lenNorm = Math.max(1, Math.log10(Math.max(contentLen, 1000) / 1000));
    
    for (const word of uniqueWords) {
      if (contentLower.includes(word)) {
        contentMatchCount++;
        if (!matchedKeywords.includes(word)) matchedKeywords.push(word);
        // 基础分 / 长度归一化 → 长文档不会因词多而暴增
        score += (0.3 / lenNorm);
      }
    }

    // 短文档奖励：内容<3000字的精准匹配加分
    if (contentLen < 3000 && contentMatchCount >= 2) {
      score += 0.5; // 短文档且多个命中 → 高度相关
    }

    // ====== 3. 精确短语匹配（额外加分）======
    // 连续3个以上字的精确匹配
    for (let len = Math.min(6, queryLower.length); len >= 3; len--) {
      for (let i = 0; i <= queryLower.length - len; i++) {
        const phrase = queryLower.substring(i, i + len);
        if (contentLower.includes(phrase) || titleLower.includes(phrase)) {
          score += 0.2 * (len / 3); // 越长的短语匹配权重越高
          break;
        }
      }
    }

    // ====== 4. 分类匹配 ======
    for (const word of uniqueWords) {
      if (catLower.includes(word)) {
        score += 0.3;
      }
    }

    // ====== 5. 综合计算 ======
    score += titleMatchScore; // 标题分直接加（不归一化）
    
    // 关键词覆盖率奖励：命中的查询词占比越高越好
    const coverageRatio = matchedKeywords.length / uniqueWords.length;
    score += coverageRatio * 0.5;

    return { 
      document: doc, 
      score, 
      highlights: highlights.slice(0, 5),
    };
  });

  const MIN_SCORE = 0.15;

  return scored
    .filter((r) => r.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

/**
 * RAG 查询接口
 */
export async function ragQuery(query: string): Promise<{
  answer: string;
  sources: RetrievalResult[];
}> {
  const sources = await retrieve(query, 3);

  if (sources.length === 0) {
    return {
      answer: "抱歉，我在档案知识库中没有找到相关信息。建议您换个关键词或联系专业档案人员。",
      sources: [],
    };
  }

  const context = sources
    .map(
      (s, i) =>
        `[来源${i + 1}] ${s.document.title}（${s.document.metadata.category}）\n${s.document.content}`
    )
    .join("\n\n");

  const answer = `根据档案知识库检索结果：\n\n${context}\n\n希望这些信息对您有帮助！`;

  return { answer, sources };
}

/**
 * 获取完整知识库引用
 */
export function getKnowledgeBase(): Document[] {
  return _knowledgeBase ? [..._knowledgeBase] : [];
}

/**
 * 强制刷新缓存（重新导入后调用）
 */
export function invalidateCache(): void {
  _knowledgeBase = null;
  _loadedAt = 0;
}
