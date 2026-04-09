"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  BookOpen, FileText, Search, Filter, ChevronDown, ChevronUp,
  RefreshCw, Database, Hash, Clock, Tag, File, AlertCircle,
  Loader2, TrendingUp, BarChart3, Layers
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// ── 类型定义 ────────────────────────────────────────
interface KnowledgeRecord {
  id: number;
  title: string;
  category: string;
  subcategory: string;
  content?: string;
  content_preview?: string;
  source: string;
  sourceUrl?: string;
  fileType: string;
  charCount: number;
  tags: string;
  createdAt: string;
  updatedAt?: string;
}

interface KnowledgeStats {
  total_records: number;
  total_chars: number;
  categories: Record<string, number>;
  by_type: Record<string, number>;
  generated_at: string;
}

const CATEGORY_TABS = [
  { id: "全部", label: "全部", icon: BookOpen, color: "bg-blue-500" },
  { id: "法规", label: "法规", icon: FileText, color: "bg-amber-500" },
  { id: "标准", label: "标准", icon: Hash, color: "bg-green-500" },
  { id: "业务场景", label: "业务场景", icon: Layers, color: "bg-purple-500" },
  { id: "解读", label: "解读", icon: TrendingUp, color: "bg-orange-500" },
  { id: "企业档管", label: "企业档管", icon: Database, color: "bg-red-500" },
  { id: "电子档案", label: "电子档案", icon: File, color: "bg-cyan-500" },
  { id: "其他", label: "其他", icon: AlertCircle, color: "bg-gray-500" },
];

const FILE_TYPE_COLORS: Record<string, string> = {
  pdf: "bg-red-100 text-red-700",
  docx: "bg-blue-100 text-blue-700",
  doc: "bg-indigo-100 text-indigo-700",
  md: "bg-gray-100 text-gray-700",
};

const CATEGORY_BADGE_COLORS: Record<string, string> = {
  法规: "bg-amber-100 text-amber-700 border-amber-200",
  标准: "bg-green-100 text-green-700 border-green-200",
  业务场景: "bg-purple-100 text-purple-700 border-purple-200",
  解读: "bg-orange-100 text-orange-700 border-orange-200",
  企业档管: "bg-red-100 text-red-700 border-red-200",
  电子档案: "bg-cyan-100 text-cyan-700 border-cyan-200",
  其他: "bg-gray-100 text-gray-700 border-gray-200",
};

export default function KnowledgePage() {
  const [records, setRecords] = useState<KnowledgeRecord[]>([]);
  const [stats, setStats] = useState<KnowledgeStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("全部");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [importing, setImporting] = useState(false);
  const [importLog, setImportLog] = useState("");
  const limit = 20;

  // 加载统计数据
  const loadStats = useCallback(async () => {
    try {
      const res = await fetch("/api/knowledge?action=stats");
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (e) {
      console.error("加载统计失败:", e);
    }
  }, []);

  // 加载知识列表
  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeCategory !== "全部") params.set("category", activeCategory);
      if (searchQuery) params.set("search", searchQuery);
      params.set("page", String(page));
      params.set("limit", String(limit));

      const res = await fetch(`/api/knowledge?${params}`);
      if (res.ok) {
        const data = await res.json();
        setRecords(data.data || []);
        setTotalCount(data.pagination?.total || 0);
        setTotalPages(data.pagination?.total_pages || 1);
      }
    } catch (e) {
      console.error("加载失败:", e);
    } finally {
      setLoading(false);
    }
  }, [activeCategory, searchQuery, page]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    setPage(1); // 切换分类/搜索时重置到第1页
  }, [activeCategory, searchQuery]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  // 搜索防抖
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(debouncedSearch), 400);
    return () => clearTimeout(timer);
  }, [debouncedSearch]);

  // 重新导入
  const handleReimport = async () => {
    if (!confirm("确定要重新导入知识库吗？这可能需要几分钟时间。")) return;
    setImporting(true);
    setImportLog("");
    try {
      const res = await fetch("/api/knowledge?action=import", { method: "POST" });
      const data = await res.json();
      setImportLog(data.output || data.message || "");
      if (data.success) {
        await loadStats();
        await loadRecords();
      }
    } catch (e) {
      setImportLog(`导入出错: ${e}`);
    } finally {
      setImporting(false);
    }
  };

  // 格式化数字
  const fmtNum = (n: number) => n.toLocaleString("zh-CN");

  // 渲染 Markdown 简单内容（不依赖额外库）
  const renderSimpleMarkdown = (text: string) => {
    return text
      .replace(/^### (.+)$/gm, '<h3 class="text-lg font-semibold mt-4 mb-2">$1</h3>')
      .replace(/^## (.+)$/gm, '<h2 class="text-xl font-bold mt-4 mb-2">$1</h2>')
      .replace(/^# (.+)$/gm, '<h1 class="text-2xl font-bold mt-4 mb-2">$1</h1>')
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/`(.+?)`/g, "<code class='bg-muted px-1 rounded text-sm'>$1</code>")
      .replace(/\n/g, "<br/>");
  };

  return (
    <div className="min-h-[calc(100vh-64px)] pb-16">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white px-4 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                📚 档案知识库管理面板
              </h1>
              <p className="text-blue-100 text-sm mt-1">
                专业档案标准规范 · 法规制度 · 业务知识 · 共 {stats?.total_records ?? "..."} 条记录
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleReimport}
              disabled={importing}
              className="bg-white/20 hover:bg-white/30 text-white border-white/30"
            >
              {importing ? (
                <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> 导入中...</>
              ) : (
                <><RefreshCw className="h-4 w-4 mr-1" /> 重新导入</>
              )}
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* 统计卡片 */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="border-l-4 border-l-blue-500">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">总条数</p>
                    <p className="text-2xl font-bold">{fmtNum(stats.total_records)}</p>
                  </div>
                  <Database className="h-8 w-8 text-blue-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-green-500">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">分类数</p>
                    <p className="text-2xl font-bold">{Object.keys(stats.categories).length}</p>
                  </div>
                  <BarChart3 className="h-8 w-8 text-green-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-amber-500">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">总字数</p>
                    <p className="text-2xl font-bold">{fmtNum(stats.total_chars)}</p>
                  </div>
                  <Hash className="h-8 w-8 text-amber-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-purple-500">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">最后更新</p>
                    <p className="text-sm font-semibold truncate max-w-[140px]">
                      {stats.generated_at ? stats.generated_at.replace("T", " ").slice(0, 16) : "-"}
                    </p>
                  </div>
                  <Clock className="h-8 w-8 text-purple-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* 搜索栏 */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="🔍 搜索知识库（标题、关键词、分类...）"
            value={debouncedSearch}
            onChange={(e) => setDebouncedSearch(e.target.value)}
            className="pl-10 h-11 text-base"
          />
          {searchQuery && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
              找到 {totalCount} 条结果
            </span>
          )}
        </div>

        {/* 分类筛选 Tab */}
        <div className="flex flex-wrap gap-2">
          {CATEGORY_TABS.map((tab) => {
            const count = stats?.categories[tab.id] || 0;
            const isActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveCategory(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                  isActive
                    ? `${tab.color} text-white shadow-md`
                    : "bg-muted hover:bg-muted/80 text-muted-foreground"
                }`}
              >
                <tab.icon className="h-3.5 w-3.5" />
                {tab.label}
                {count > 0 && (
                  <span className={`text-xs ${isActive ? "text-white/80" : "text-muted-foreground"}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 导入日志 */}
        {importLog && (
          <Card className="border-yellow-300 bg-yellow-50">
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm">📋 导入日志</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <pre className="text-xs whitespace-pre-wrap font-mono max-h-48 overflow-auto text-yellow-800">
                {importLog}
              </pre>
            </CardContent>
          </Card>
        )}

        {/* 知识列表 */}
        <Card>
          <CardHeader className="border-b px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                <span className="font-medium">
                  {activeCategory === "全部" ? "全部知识" : activeCategory}
                  {searchQuery && ` · 搜索: "${searchQuery}"`}
                </span>
              </div>
              <Badge variant="secondary" className="text-xs">
                共 {totalCount} 条
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <span className="ml-3 text-muted-foreground">加载中...</span>
              </div>
            ) : records.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <AlertCircle className="h-12 w-12 mb-3 opacity-30" />
                <p>暂无数据</p>
                <p className="text-xs mt-1">尝试切换分类或调整搜索词</p>
              </div>
            ) : (
              <>
                <div className="divide-y">
                  {records.map((record) => {
                    const isExpanded = expandedId === record.id;
                    return (
                      <div key={record.id} className="transition-colors">
                        {/* 卡片头部 */}
                        <div
                          className="px-4 py-4 hover:bg-muted/40 cursor-pointer transition-colors"
                          onClick={() => setExpandedId(isExpanded ? null : record.id)}
                        >
                          <div className="flex items-start gap-3">
                            {/* 展开/收起图标 */}
                            <div className="mt-0.5 text-muted-foreground">
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </div>

                            {/* 主要信息 */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <Link href={`/knowledge/${record.id}`} className="block">
                                  <h3 className="font-medium text-sm hover:text-primary transition-colors truncate max-w-[400px]">
                                    {record.title}
                                  </h3>
                                </Link>
                                <Badge
                                  variant="outline"
                                  className={`text-xs ${CATEGORY_BADGE_COLORS[record.category] || ""}`}
                                >
                                  {record.category}
                                </Badge>
                                <Badge
                                  variant="secondary"
                                  className={`text-xs ${FILE_TYPE_COLORS[record.fileType] || ""}`}
                                >
                                  {(record.fileType || '').toUpperCase()}
                                </Badge>
                              </div>

                              <p className="text-xs text-muted-foreground line-clamp-1 mb-2">
                                {record.content_preview || record.content?.slice(0, 150)}
                              </p>

                              <div className="flex items-center gap-3 flex-wrap">
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <File className="h-3 w-3" />
                                  {record.source || '-'}
                                </span>
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Hash className="h-3 w-3" />
                                  {fmtNum(record.charCount)} 字符
                                </span>
                                <div className="flex items-center gap-1 flex-wrap">
                                  {(() => { try { const t = JSON.parse(record.tags || '[]'); return t.slice(0, 5).map((kw: string) => (
                                    <span
                                      key={kw}
                                      className="inline-flex items-center px-1.5 py-0.5 rounded bg-muted text-xs text-muted-foreground"
                                    >
                                      <Tag className="h-2.5 w-2.5 mr-0.5" />
                                      {kw}
                                    </span>
                                  ));
                                  } catch { return null; }
                                })()}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 展开内容 */}
                        {isExpanded && (
                          <div className="px-4 pb-4 ml-7 border-t bg-muted/20">
                            <div className="mt-3 space-y-3">
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <span>ID: {record.id}</span>
                                <span>·</span>
                                <span>子分类: {record.subcategory}</span>
                                <span>·</span>
                                <span>来源: {record.source || '-'}</span>
                                <span>·</span>
                                <span>创建: {record.createdAt || '-'}</span>
                              </div>
                              <div
                                className="prose prose-sm max-w-none text-sm leading-relaxed bg-white p-4 rounded-lg border"
                                dangerouslySetInnerHTML={{
                                  __html: renderSimpleMarkdown(
                                    record.content || record.content_preview || ""
                                  ),
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* 分页 */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 px-4 py-4 border-t">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      上一页
                    </Button>
                    <span className="text-sm text-muted-foreground">
                      第 {page} / {totalPages} 页
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      下一页
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
