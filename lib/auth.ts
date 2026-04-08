import { SignJWT, jwtVerify, type JWTPayload } from 'jose';

const getSecret = () => {
  const secret = process.env.JWT_SECRET || 'archive-ai-jwt-secret-key-2026-change-in-production';
  return new TextEncoder().encode(secret);
};

export interface TokenPayload {
  userId: number;
  openid: string;
  role: string;
}

/** 生成 JWT（7天过期） */
export async function signToken(payload: TokenPayload): Promise<string> {
  const secret = getSecret();
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret);
}

/** 验证并解析 JWT */
export async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    const secret = getSecret();
    const { payload } = await jwtVerify(token, secret);
    if (payload.userId && payload.openid && payload.role) {
      return payload as unknown as TokenPayload;
    }
    return null;
  } catch {
    return null;
  }
}

/** 从请求中提取 token（优先 Header，其次 Cookie） */
export function getTokenFromRequest(request: Request): string | null {
  // 1. Authorization: Bearer xxx
  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }
  // 2. Cookie: token=xxx
  const cookieHeader = request.headers.get('cookie');
  if (cookieHeader) {
    const match = cookieHeader.match(/token=([^;]+)/);
    if (match) return match[1];
  }
  return null;
}

/**
 * 认证中间件：从 request 中提取并验证 token，返回用户信息
 * 用于 API Route 中快速获取当前用户
 */
export async function authenticateRequest(request: Request): Promise<{ user: TokenPayload } | null> {
  const token = getTokenFromRequest(request);
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload) return null;
  return { user: payload };
}
