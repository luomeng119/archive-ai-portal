"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, Bot, Lightbulb, FileText, Users, TrendingUp, ArrowRight } from "lucide-react";
import SearchBar from "@/components/search/SearchBar";
import DigitalHumanWidget from "@/components/digital-human/Live2DWidget";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: BookOpen,
    title: "知识库",
    description: "法规标准、业务知识、行业报告",
    href: "/knowledge",
    color: "text-blue-600",
  },
  {
    icon: Bot,
    title: "AI问答",
    description: "智能助手，随时解答问题",
    href: "/ai",
    color: "text-purple-600",
  },
  {
    icon: Lightbulb,
    title: "专家解读",
    description: "标准规范，深度解读",
    href: "/search",
    color: "text-amber-600",
  },
];

const categories = [
  { name: "法规标准", icon: FileText, color: "bg-blue-100 text-blue-700" },
  { name: "业务知识", icon: BookOpen, color: "bg-green-100 text-green-700" },
  { name: "行业报告", icon: TrendingUp, color: "bg-purple-100 text-purple-700" },
  { name: "案例分享", icon: Users, color: "bg-orange-100 text-orange-700" },
];

export default function Home() {
  const [searchQuery, setSearchQuery] = useState("");

  const handleSearch = (query: string) => {
    if (query.trim()) {
      window.location.href = `/search?q=${encodeURIComponent(query)}`;
    }
  };

  return (
    <>
      {/* Hero Section */}
      <section className="flex flex-col items-center justify-center py-16 px-4 bg-gradient-to-b from-primary/5 to-background">
        <div className="text-center max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold text-primary mb-4">
            🤖 档案AI知识门户
          </h1>
          <p className="text-xl text-muted-foreground mb-8">
            让档案行业从业者快速查询知识、理解标准规范
          </p>

          <div className="w-full max-w-2xl mx-auto mb-8">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              onSearch={handleSearch}
              placeholder="输入关键词搜索法规、标准、业务知识..."
              size="large"
            />
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            {categories.map((cat) => (
              <Button
                key={cat.name}
                variant="outline"
                onClick={() => handleSearch(cat.name)}
                className="gap-2"
              >
                <cat.icon className="h-4 w-4" />
                {cat.name}
              </Button>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-4">
            核心功能
          </h2>
          <p className="text-center text-muted-foreground mb-10 max-w-2xl mx-auto">
            提供档案行业全方位知识服务，从法规查询到AI智能问答
          </p>
          
          <div className="grid md:grid-cols-3 gap-6">
            {features.map((feature) => (
              <Link key={feature.title} href={feature.href}>
                <Card className="h-full hover:shadow-lg transition-all cursor-pointer hover:border-primary/50 group">
                  <CardHeader>
                    <div className={`w-12 h-12 rounded-lg ${feature.color} bg-opacity-10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                      <feature.icon className={`h-6 w-6 ${feature.color}`} />
                    </div>
                    <CardTitle className="group-hover:text-primary transition-colors">
                      {feature.title}
                    </CardTitle>
                    <CardDescription>
                      {feature.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <span className="text-primary text-sm font-medium flex items-center gap-1 group-hover:gap-2 transition-all">
                      立即使用 <ArrowRight className="h-4 w-4" />
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12 px-4 bg-muted/50">
        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="text-3xl font-bold text-primary">14+</div>
              <div className="text-sm text-muted-foreground">档案知识条目</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-primary">3</div>
              <div className="text-sm text-muted-foreground">核心功能模块</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-primary">AI</div>
              <div className="text-sm text-muted-foreground">智能问答助手</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-primary">7×24</div>
              <div className="text-sm text-muted-foreground">随时可用</div>
            </div>
          </div>
        </div>
      </section>

      {/* Brand Section */}
      <section className="py-12 px-4 bg-[#0c1929] text-white">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 mb-3">
            <span className="text-2xl">📚</span>
            <h2 className="text-2xl font-bold text-cyan-400">档案AI共学社</h2>
          </div>
          <p className="text-gray-300 text-sm mb-4 max-w-lg mx-auto">
            档案领域的 AI 智能服务平台 — 赋能档案从业者，共建知识共享社区
          </p>
          <div className="flex items-center justify-center gap-6 text-sm text-gray-400">
            <span className="flex items-center gap-1.5">
              📞 18701608563
            </span>
            <span>© 2025 档案AI共学社</span>
          </div>
        </div>
      </section>

      <DigitalHumanWidget />
    </>
  );
}
