import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Mail, Phone, MapPin } from "lucide-react";

export default function ContactPage() {
  return (
    <div className="min-h-[calc(100vh-64px)] pb-16">
      <div className="bg-white border-b px-4 py-12">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-3xl font-bold text-primary mb-4">联系我们</h1>
          <p className="text-muted-foreground">
            有任何问题或建议，欢迎联系我们
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="grid md:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="text-center">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Mail className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>邮箱</CardTitle>
            </CardHeader>
            <CardContent className="text-center text-muted-foreground">
              contact@archive-ai.cn
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="text-center">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Phone className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>电话</CardTitle>
            </CardHeader>
            <CardContent className="text-center text-muted-foreground">
              400-XXX-XXXX
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="text-center">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <MapPin className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>地址</CardTitle>
            </CardHeader>
            <CardContent className="text-center text-muted-foreground">
              北京市海淀区档案大厦
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
