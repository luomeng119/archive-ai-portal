/**
 * API请求工具 - 带重试机制和错误处理
 */

interface RetryOptions {
  maxRetries?: number;
  retryDelay?: number;
  timeout?: number;
}

/**
 * 带重试的fetch请求
 */
export async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  retryOptions: RetryOptions = {}
): Promise<Response> {
  const { maxRetries = 3, retryDelay = 1000, timeout = 30000 } = retryOptions;
  
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // 创建AbortController用于超时控制
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      // 如果是5xx错误，重试
      if (response.status >= 500 && attempt < maxRetries) {
        console.warn(`Server error ${response.status}, retrying... (${attempt + 1}/${maxRetries})`);
        await sleep(retryDelay * (attempt + 1)); // 指数退避
        continue;
      }
      
      return response;
    } catch (error) {
      lastError = error as Error;
      
      // 如果是最后一次尝试，抛出错误
      if (attempt >= maxRetries) {
        break;
      }
      
      // 网络错误时重试
      console.warn(`Request failed, retrying... (${attempt + 1}/${maxRetries})`, error);
      await sleep(retryDelay * (attempt + 1));
    }
  }
  
  throw lastError || new Error(`Request failed after ${maxRetries} retries`);
}

/**
 * 延迟函数
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * API响应包装器
 */
export interface ApiResponse<T> {
  data?: T;
  error?: string;
  status: number;
  ok: boolean;
}

/**
 * 安全的API调用
 */
export async function safeApiCall<T>(
  fn: () => Promise<T>,
  fallback?: T
): Promise<ApiResponse<T>> {
  try {
    const data = await fn();
    return {
      data,
      status: 200,
      ok: true,
    };
  } catch (error) {
    console.error("API Error:", error);
    return {
      data: fallback,
      error: error instanceof Error ? error.message : "Unknown error",
      status: 500,
      ok: false,
    };
  }
}
