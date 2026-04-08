import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileQuestion, Home, Phone } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center px-4 bg-gradient-to-b from-slate-50 to-white">
      <Card className="max-w-md w-full shadow-lg border-t-4 border-t-blue-500">
        <CardHeader className="text-center">
          <div className="w-20 h-20 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-4 border-2 border-blue-200">
            <span className="text-4xl">📄</span>
          </div>
          <CardTitle className="text-xl">页面未找到</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            档案AI知识门户 — 档案AI共学社
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground text-center text-sm">
            抱歉，您访问的页面不存在或已被移除。
          </p>
          <div className="flex justify-center">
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
