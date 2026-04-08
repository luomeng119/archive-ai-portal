"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, RefreshCw, Home, Phone } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center px-4 bg-gradient-to-b from-slate-50 to-white">
      <Card className="max-w-md w-full shadow-lg border-t-4 border-t-red-500">
        <CardHeader className="text-center">
          <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="h-8 w-8 text-red-600" />
          </div>
          <CardTitle className="text-xl">出错了</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            档案AI知识门户 — 档案AI共学社
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground text-center text-sm">
            抱歉，系统遇到了一些问题。请稍后重试或联系管理员。
          </p>
          {error.digest && (
            <p className="text-xs text-muted-foreground text-center bg-muted p-2 rounded">
              错误代码: {error.digest}
            </p>
          )}
          <div className="flex gap-3 justify-center">
            <Button variant="outline" onClick={reset} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              重试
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
  );
}
