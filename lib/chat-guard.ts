/**
 * Chat API 安全防护模块
 * - API Key 校验
 * - 内存级限流（IP 维度）
 * - 请求日志
 */

import { NextRequest, NextResponse } from "next/server";

// ============================
// 1. API Key 校验
// ============================

/**
 * 从请求中提取 API Key
 * 优先级：Header X-API-Key > Query param ?key=
 */
export function extractApiKey(request: NextRequest): string | null {
  // 1. Header
  const headerKey = request.headers.get("X-API-Key");
  if (headerKey) return headerKey;

  // 2. Query param
  const url = request.nextUrl;
  const queryKey = url.searchParams.get("key");
  if (queryKey) return queryKey;

  return null;
}

/**
 * 校验 API Key
 * 返回 null 表示通过，返回 Response 表示需要拒绝
 */
export function validateApiKey(request: NextRequest): Response | null {
  const expectedKey = process.env.API_ACCESS_KEY;

  // 未配置则跳过校验（开发模式兼容）
  if (!expectedKey) return null;

  const providedKey = extractApiKey(request);
  if (!providedKey || providedKey !== expectedKey) {
    return new NextResponse(
      JSON.stringify({ error: "Unauthorized", code: "UNAUTHORIZED" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  return null; // 通过
}

// ============================
// 2. 内存级限流（IP 维度）
// ============================

interface RateLimitEntry {
  count: number;
  resetAt: number; // 时间戳，该窗口过期时间
}

const rateLimitMap = new Map<string, RateLimitEntry>();

const RATE_LIMIT_WINDOW_MS = 60_000; // 1 分钟窗口
const RATE_LIMIT_MAX_REQUESTS = 5;   // 每分钟最多 5 次

/**
 * 清理过期的限流记录（防止内存泄漏）
 */
function cleanupExpiredEntries() {
  const now = Date.now();
  rateLimitMap.forEach((entry, ip) => {
    if (now >= entry.resetAt) {
      rateLimitMap.delete(ip);
    }
  });
}

/**
 * 检查 IP 限流
 * 返回 null 表示通过，返回 Response 表示需要拒绝（429）
 */
export function checkRateLimit(request: NextRequest): Response | null {
  // 获取客户端 IP
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  const now = Date.now();
  const existing = rateLimitMap.get(ip);

  // 窗口已过期或首次请求 → 重置
  if (!existing || now >= existing.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return null; // 通过
  }

  // 窗口内 → 检查次数
  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfter = Math.ceil((existing.resetAt - now) / 1000);
    return new NextResponse(
      JSON.stringify({ error: "请求过于频繁，请稍后再试", code: "RATE_LIMITED" }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(Math.max(retryAfter, 1)),
        },
      }
    );
  }

  // 正常递增
  existing.count += 1;
  return null; // 通过
}

// 每 5 分钟清理一次过期记录
const CLEANUP_INTERVAL = 5 * 60_000;
if (typeof globalThis !== "undefined") {
  setInterval(cleanupExpiredEntries, CLEANUP_INTERVAL);
}

// ============================
// 3. 请求日志
// ============================

/**
 * 记录聊天请求日志（不记录对话内容）
 */
export function logChatRequest(params: {
  intent?: string;
  elapsedMs: number;
  responseChars: number;
  ip: string;
}) {
  const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19);
  console.log(
    `[CHAT] intent=${params.intent || "unknown"} | time=${(params.elapsedMs / 1000).toFixed(1)}s | chars=${params.responseChars} | ip=${params.ip}`
  );
}

/**
 * 获取客户端 IP
 */
export function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}
