"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  TrendingUp, Flame, BookOpen, Search, Hash,
  Loader2, ExternalLink, ArrowLeft
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface SearchStat {
  keyword: string;
  search_count: number;
  last_searched: string;
}

interface PopularKnowledge {
  id: number;
  title: string;
  category: string;
  subcategory: string | null;
  updated_at: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  法规: "bg-amber-100 text-amber-700 border-amber-200",
  标准: "bg-green-100 text-green-700 border-green-200",
  业务场景: "bg-purple-100 text-purple-700 border-purple-200",
  解读: "bg-orange-100 text-orange-700 border-orange-200",
  企业档管: "bg-red-100 text-red-700 border-red-200",
  电子档案: "bg-cyan-100 text-cyan-700 border-cyan-200",
  其他: "bg-gray-100 text-gray-700 border-gray-200",
};

function getRankBadge(rank: number) {
  if (rank === 1) return <span className="w-6 h-6 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center">1</span>;
  if (rank === 2) return <span className="w-6 h-6 rounded-full bg-orange-500 text-white text-xs font-bold flex items-center justify-center">2</span>;
  if (rank === 3) return <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-bold flex items-center justify-center">3</span>;
  return <span className="w-6 h-6 rounded-full bg-muted text-muted-foreground text-xs font-bold flex items-center justify-center">{rank}</span>;
}

export default function PopularPage() {
  const [searchStats, setSearchStats] = useState<SearchStat[]>([]);
  const [popularKnowledge, setPopularKnowledge] = useState<PopularKnowledge[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/popular?type=searches").then((r) => r.json()),
      fetch("/api/popular?type=knowledge").then((r) => r.json()),
    ])
      .then(([searchData, knowledgeData]) => {
        setSearchStats(searchData.data || []);
        setPopularKnowledge(knowledgeData.data || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSearch = (keyword: string) => {
    window.location.href = `/search?q=${encodeURIComponent(keyword)}`;
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "—";
    try {
      return new Date(dateStr).toLocaleDateString("zh-CN", {
        month: "2-digit",
        day: "2-digit",
      });
    } catch {
      return "—";
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] pb-16">
      {/* Page Header */}
      <div className="bg-gradient-to-r from-orange-500 via-red-500 to-pink-500 text-white px-4 py-10">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-3xl font-bold mb-2 flex items-center justify-center gap-2">
            <TrendingUp className="h-8 w-8" />
            热门榜单
          </h1>
          <p className="text-white/80 text-sm">
            发现热门搜索 · 探索热门知识
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <span className="ml-3 text-muted-foreground">加载中...</span>
          </div>
        ) : (
          <>
            {/* 🔥 热门搜索词 Top 10 */}
            <Card>
              <CardHeader className="border-b px-4 py-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Flame className="h-5 w-5 text-orange-500" />
                  🔥 热门搜索词 Top 10
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {searchStats.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    <Search className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    <p>暂无搜索数据</p>
                    <p className="text-xs mt-1">搜索关键词后会在这里显示热门排行</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {searchStats.map((stat, index) => (
                      <div
                        key={stat.keyword}
                        className="px-4 py-3 flex items-center gap-3 hover:bg-muted/50 cursor-pointer transition-colors group"
                        onClick={() => handleSearch(stat.keyword)}
                      >
                        <span className="shrink-0">{getRankBadge(index + 1)}</span>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm group-hover:text-primary transition-colors truncate">
                            {stat.keyword}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <Badge variant="secondary" className="text-xs">
                            <Hash className="h-3 w-3 mr-1" />
                            {stat.search_count} 次
                          </Badge>
                          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 📖 热门知识 Top 10 */}
            <Card>
              <CardHeader className="border-b px-4 py-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-blue-500" />
                  📖 热门知识 Top 10
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {popularKnowledge.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    <BookOpen className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    <p>暂无知识数据</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {popularKnowledge.map((item, index) => (
                      <Link key={item.id} href={`/knowledge/${item.id}`}>
                        <div className="px-4 py-3.5 flex items-start gap-3 hover:bg-muted/50 transition-colors group">
                          <span className="shrink-0 mt-0.5">{getRankBadge(index + 1)}</span>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium text-sm group-hover:text-primary transition-colors line-clamp-1 mb-1">
                              {item.title}
                            </h3>
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge
                                variant="outline"
                                className={`text-xs ${CATEGORY_COLORS[item.category] || ""}`}
                              >
                                {item.category}
                              </Badge>
                              {item.subcategory && (
                                <span className="text-xs text-muted-foreground">
                                  {item.subcategory}
                                </span>
                              )}
                              <span className="text-xs text-muted-foreground">
                                更新于 {formatDate(item.updated_at)}
                              </span>
                            </div>
                          </div>
                          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground mt-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 返回首页 */}
            <div className="text-center pt-4">
              <Link href="/">
                <Button variant="outline" size="sm" className="gap-2">
                  <ArrowLeft className="h-4 w-4" />
                  返回首页
                </Button>
              </Link>
            </div>
          </>
        )}
      </div>

      {/* Brand Footer */}
      <footer className="border-t mt-8 py-6 text-center text-xs text-muted-foreground">
        <p>© 2025 档案AI共学社 · 档案领域的 AI 智能服务平台</p>
      </footer>
    </div>
  );
}
