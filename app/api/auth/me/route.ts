import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, verifyToken } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * 获取当前登录用户信息
 * GET /api/auth/me
 * Header: Authorization: Bearer <token>
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth) {
      return NextResponse.json(
        { error: "未登录或 token 已过期", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    // 从数据库获取最新用户信息
    const { db } = getDb();
    const userList = await db.select({
      id: users.id,
      nickname: users.nickname,
      avatarUrl: users.avatarUrl,
      role: users.role,
      status: users.status,
      createdAt: users.createdAt,
    }).from(users).where(eq(users.id, auth.user.userId)).limit(1);

    if (userList.length === 0) {
      return NextResponse.json(
        { error: "用户不存在", code: "USER_NOT_FOUND" },
        { status: 404 }
      );
    }

    const user = userList[0];

    if (user.status !== 1) {
      return NextResponse.json(
        { error: "账号已被禁用", code: "USER_DISABLED" },
        { status: 403 }
      );
    }

    return NextResponse.json({
      user: {
        id: user.id,
        nickname: user.nickname,
        avatar_url: user.avatarUrl,
        role: user.role,
        created_at: user.createdAt,
      },
    });
  } catch (error) {
    console.error("[Auth /me Error]", error);
    return NextResponse.json(
      { error: "服务器内部错误", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
