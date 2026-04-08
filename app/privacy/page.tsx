import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="min-h-[calc(100vh-64px)] pb-16">
      <div className="bg-white border-b px-4 py-12">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-3xl font-bold text-primary mb-4">隐私政策</h1>
          <p className="text-muted-foreground">
            保护用户隐私是我们的首要责任
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              隐私政策
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-muted-foreground">
            <p>
              我们高度重视您的隐私保护。本应用承诺不会收集、存储或分享您的个人信息。
            </p>
            <p>
              您在使用AI问答功能时输入的问题仅用于提供即时的问答服务，不会被永久存储或用于任何其他目的。
            </p>
            <p>
              如有任何隐私相关问题，请通过联系我们页面与我们取得联系。
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
