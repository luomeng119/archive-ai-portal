"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FileText, Search as SearchIcon, Loader2 } from "lucide-react";
import SearchBar from "@/components/search/SearchBar";
import DigitalHumanWidget from "@/components/digital-human/Live2DWidget";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface SearchResult {
  id: string;
  title: string;
  category: string;
  snippet: string;
  date: string;
}

/** 客户端关键词高亮（XSS 安全：正则转义特殊字符） */
function highlightText(text: string, query: string): string {
  if (!text || !query) return text || '';
  try {
    const words = query.trim().split(/\s+/).filter(w => w.length > 0);
    let result = text;
    for (const word of words) {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      result = result.replace(new RegExp(escaped, 'gi'), (match) =>
        `<mark class="bg-yellow-200 rounded px-0.5">${match}</mark>`
      );
    }
    return result;
  } catch {
    return text;
  }
}

function SearchContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (initialQuery) {
      setIsLoading(true);
      fetch(`/api/search?q=${encodeURIComponent(initialQuery)}`)
        .then(res => res.json())
        .then(data => {
          setResults(data.results || []);
          setIsLoading(false);
        })
        .catch(() => {
          setResults([]);
          setIsLoading(false);
        });
    }
  }, [initialQuery]);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <Card className="text-center py-12">
          <CardContent className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <p className="text-muted-foreground">搜索中...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!initialQuery) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <Card className="text-center py-12">
          <CardContent className="flex flex-col items-center gap-3">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <SearchIcon className="h-8 w-8 text-primary" />
            </div>
            <p className="text-muted-foreground">输入关键词开始搜索</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      <p className="text-sm text-muted-foreground mb-4">
        找到 <span className="font-medium">{results.length}</span> 条结果
      </p>
      <div className="space-y-4">
        {results.map((result) => (
          <Link key={result.id} href={`/knowledge/${result.id}`}>
          <Card className="hover:shadow-md transition-all cursor-pointer group">
            <CardContent className="p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <h3 className="font-semibold text-lg group-hover:text-primary transition-colors mb-2"
                    dangerouslySetInnerHTML={{ __html: highlightText(result.title, initialQuery) }}
                  />
                  <p className="text-muted-foreground text-sm mb-3 line-clamp-2"
                    dangerouslySetInnerHTML={{ __html: highlightText(result.snippet, initialQuery) }}
                  />
                  <div className="flex items-center gap-4">
                    <Badge variant="outline">{result.category}</Badge>
                    <span className="text-xs text-muted-foreground">{result.date}</span>
                  </div>
                </div>
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <FileText className="h-5 w-5 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

function SearchBarWrapper() {
  const [query, setQuery] = useState("");
  const handleSearch = (q: string) => {
    if (q.trim()) {
      window.location.href = `/search?q=${encodeURIComponent(q)}`;
    }
  };
  return <SearchBar value={query} onChange={setQuery} onSearch={handleSearch} placeholder="输入关键词搜索..." size="large" />;
}

export default function SearchPage() {
  return (
    <div className="min-h-[calc(100vh-64px)] pb-16">
      <div className="bg-white border-b px-4 py-8">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-2xl font-bold text-primary font-heading mb-6">
            📚 档案知识搜索
          </h1>
          <Suspense fallback={<div>加载中...</div>}>
            <SearchBarWrapper />
          </Suspense>
        </div>
      </div>
      <Suspense fallback={<div className="p-8 text-center">加载中...</div>}>
        <SearchContent />
      </Suspense>
      <DigitalHumanWidget />
    </div>
  );
}
