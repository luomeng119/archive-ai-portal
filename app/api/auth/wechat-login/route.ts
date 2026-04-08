import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { signToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

interface WechatSessionResponse {
  openid: string;
  session_key?: string;
  unionid?: string;
  errcode?: number;
  errmsg?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { code } = body;

    if (!code || typeof code !== "string") {
      return NextResponse.json(
        { error: "缺少 code 参数", code: "MISSING_CODE" },
        { status: 400 }
      );
    }

    const appId = process.env.WECHAT_APP_ID;
    const appSecret = process.env.WECHAT_APP_SECRET;

    if (!appId || !appSecret) {
      console.error("[Auth] 微信配置缺失：WECHAT_APP_ID 或 WECHAT_APP_SECRET 未设置");
      return NextResponse.json(
        { error: "微信登录服务未配置", code: "WECHAT_NOT_CONFIGURED" },
        { status: 500 }
      );
    }

    // 调用微信 jscode2session 接口
    const wxUrl = `https://api.weixin.qq.com/sns/jscode2session?appid=${appId}&secret=${appSecret}&js_code=${code}&grant_type=authorization_code`;
    
    const wxRes = await fetch(wxUrl);
    const wxData: WechatSessionResponse = await wxRes.json();

    if (wxData.errcode) {
      console.error("[Auth] 微信登录失败:", wxData.errcode, wxData.errmsg);
      return NextResponse.json(
        { error: `微信登录失败: ${wxData.errmsg}`, code: "WECHAT_ERROR" },
        { status: 400 }
      );
    }

    if (!wxData.openid) {
      return NextResponse.json(
        { error: "获取用户信息失败", code: "NO_OPENID" },
        { status: 400 }
      );
    }

    // 查找或创建用户
    const { db } = getDb();
    const existingUsers = await db.select().from(users).where(eq(users.openid, wxData.openid)).limit(1);

    let user;

    if (existingUsers.length > 0) {
      // 更新最后登录时间
      user = existingUsers[0];
      await db.update(users).set({
        lastLoginAt: new Date(),
        updatedAt: new Date(),
        unionId: wxData.unionid ?? user.unionId,
      }).where(eq(users.id, user.id));
    } else {
      // 创建新用户
      const insertResult = await db.insert(users).values({
        openid: wxData.openid,
        unionId: wxData.unionid,
        nickname: `档案学友${Math.floor(Math.random() * 10000)}`,
        lastLoginAt: new Date(),
      }).returning();
      user = insertResult[0];
    }

    // 生成 JWT
    const token = await signToken({
      userId: user.id!,
      openid: user.openid!,
      role: user.role,
    });

    return NextResponse.json({
      token,
      user: {
        id: user.id,
        nickname: user.nickname,
        avatar_url: user.avatarUrl,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("[WeChat Login Error]", error);
    return NextResponse.json(
      { error: "服务器内部错误", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
