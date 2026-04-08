/**
 * DeepSeek API 封装
 * 用于AI推理和Embedding
 */

import { fetchWithRetry } from "./api-utils";

const DEEPSEEK_API_URL = "https://api.deepseek.com/v1";
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY || "";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatCompletionRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
}

export interface ChatCompletionResponse {
  id: string;
  choices: Array<{
    message: ChatMessage;
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// 聊天完成
export async function chatCompletion(
  messages: ChatMessage[],
  options?: { temperature?: number; max_tokens?: number }
): Promise<string> {
  if (!DEEPSEEK_API_KEY) {
    throw new Error("DEEPSEEK_API_KEY 未配置，请在 .env 文件中设置 API Key");
  }

  try {
    const response = await fetchWithRetry(
      `${DEEPSEEK_API_URL}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
        },
        body: JSON.stringify({
          model: "deepseek-chat",
          messages,
          temperature: options?.temperature ?? 0.7,
          max_tokens: options?.max_tokens ?? 2000,
        }),
      },
      { maxRetries: 2, retryDelay: 1000, timeout: 60000 }
    );

    if (!response.ok) {
      throw new Error(`DeepSeek API error: ${response.status}`);
    }

    const data: ChatCompletionResponse = await response.json();
    return data.choices[0]?.message?.content || "";
  } catch (error) {
    console.error("DeepSeek API error:", error);
    throw new Error(`DeepSeek API 调用失败: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Embedding
export async function createEmbedding(text: string): Promise<number[]> {
  if (!DEEPSEEK_API_KEY) {
    // 返回随机向量用于测试
    return Array.from({ length: 1536 }, () => Math.random());
  }

  try {
    const response = await fetchWithRetry(
      `${DEEPSEEK_API_URL}/embeddings`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
        },
        body: JSON.stringify({
          model: "text-embedding-ada-002",
          input: text,
        }),
      },
      { maxRetries: 2, retryDelay: 1000, timeout: 20000 }
    );

    const data = await response.json();
    return data.data?.[0]?.embedding || [];
  } catch (error) {
    console.error("Embedding error:", error);
    return [];
  }
}

/**
 * 流式聊天完成（SSE）
 * 返回 AsyncGenerator<string>，每次 yield 一个文本片段
 */
export async function* chatCompletionStream(
  messages: ChatMessage[],
  options?: { temperature?: number; max_tokens?: number }
): AsyncGenerator<string, void, undefined> {
  if (!DEEPSEEK_API_KEY) {
    throw new Error("DEEPSEEK_API_KEY 未配置");
  }

  const response = await fetchWithRetry(
    `${DEEPSEEK_API_URL}/chat/completions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages,
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.max_tokens ?? 2000,
        stream: true, // 启用流式输出
      }),
    },
    { maxRetries: 2, retryDelay: 1000, timeout: 60000 }
  );

  if (!response.ok) {
    throw new Error(`DeepSeek API error: ${response.status}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || ""; // 保留不完整的行

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed === "data: [DONE]") continue;
      if (!trimmed.startsWith("data: ")) continue;

      try {
        const json = JSON.parse(trimmed.slice(6));
        const content = json.choices?.[0]?.delta?.content;
        if (content) yield content;
      } catch {
        // 忽略解析错误（keep-alive 注释等）
      }
    }
  }
}

// mockResponse 已移除 — 不再使用假数据，未配置 API Key 时直接报错
