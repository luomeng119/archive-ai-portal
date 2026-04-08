import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * 公众号网页授权登录（预留接口）
 * 
 * 当前使用的是小程序凭证，公众号网页授权需要独立的 AppID + Secret。
 * 如果后续配置了公众号凭证，可在此实现完整流程：
 * 1. 用 code 换 access_token + openid
 * 2. 用 openid 查/创 users 表
 * 3. 生成 JWT
 * 4. 重定向回前端带 token
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');

  if (!code) {
    return NextResponse.json({
      error: "公众号网页授权登录暂未启用",
      code: "OAUTH_NOT_CONFIGURED",
      hint: "当前系统使用微信小程序登录方式。如需启用公众号登录，请配置 WECHAT_OA_APP_ID 和 WECHAT_OA_APP_SECRET 环境变量。",
    }, { status: 501 });
  }

  // 预留：如果有公众号凭证，实现完整的 OAuth 流程
  // 目前返回提示信息
  return NextResponse.json({
    error: "公众号登录功能开发中",
    code: "OAUTH_IN_DEVELOPMENT",
  }, { status: 501 });
}
