"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, Home, Phone } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body className="bg-gradient-to-b from-slate-50 to-white">
        <div className="min-h-screen flex items-center justify-center px-4">
          <Card className="max-w-md w-full shadow-lg border-t-4 border-t-orange-500">
            <CardHeader className="text-center">
              <div className="w-16 h-16 rounded-full bg-orange-100 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="h-8 w-8 text-orange-600" />
              </div>
              <CardTitle className="text-xl">服务器错误</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                档案AI知识门户 — 档案AI共学社
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground text-center text-sm">
                抱歉，服务器遇到了一些问题。我们正在努力修复。
              </p>
              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={() => reset()} className="gap-2">
                  刷新页面
                </Button>
                <Button asChild className="gap-2 bg-[#0891B2] hover:bg-[#0e7490]">
                  <Link href="/">
                    <Home className="h-4 w-4" />
                    返回首页
                  </Link>
                </Button>
              </div>
              <div className="pt-2 border-t flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <Phone className="h-3 w-3" />
                <span>技术支持：18701608563</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </body>
    </html>
  );
}
