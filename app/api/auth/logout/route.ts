import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * 退出登录
 * POST /api/auth/logout
 * JWT 无状态，前端清除 token 即可
 */
export async function POST() {
  return NextResponse.json({ ok: true, message: "已退出登录" });
}
