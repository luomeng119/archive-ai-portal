import { notFound } from 'next/navigation';
import Link from 'next/link';
import { eq, desc } from 'drizzle-orm';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { getDb } from '@/lib/db';
import { knowledge } from '@/lib/db/schema';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BookOpen, Calendar, Tag, FileText, ChevronRight, ArrowLeft } from 'lucide-react';

interface PageProps {
  params: Promise<{ id: string }>;
}

function formatDate(date: Date | string | number | null | undefined): string {
  if (!date) return '—';
  try {
    return new Date(date).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch { return '—'; }
}

function parseTags(tagsJson: string | null): string[] {
  if (!tagsJson) return [];
  try {
    const parsed = JSON.parse(tagsJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

const CATEGORY_COLORS: Record<string, string> = {
  法规: 'bg-amber-100 text-amber-700 border-amber-200',
  标准: 'bg-green-100 text-green-700 border-green-200',
  业务场景: 'bg-purple-100 text-purple-700 border-purple-200',
  解读: 'bg-orange-100 text-orange-700 border-orange-200',
  企业档管: 'bg-red-100 text-red-700 border-red-200',
  电子档案: 'bg-cyan-100 text-cyan-700 border-cyan-200',
  其他: 'bg-gray-100 text-gray-700 border-gray-200',
};

export default async function KnowledgeDetailPage({ params }: PageProps) {
  const { id } = await params;
  const { db } = getDb();

  const item = await db.select().from(knowledge)
    .where(eq(knowledge.id, parseInt(id)))
    .get();

  if (!item) {
    notFound();
  }

  // 获取同分类的其他知识（相关推荐）
  const related = await db.select().from(knowledge)
    .where(eq(knowledge.category, item.category))
    .orderBy(desc(knowledge.updatedAt))
    .limit(6)
    .all();

  const relatedItems = related.filter(r => r.id !== item.id).slice(0, 5);
  const tags = parseTags(item.tags);

  return (
    <div className="min-h-[calc(100vh-64px)] pb-16">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-700 text-white px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* 面包屑导航 */}
          <div className="flex items-center gap-1.5 text-sm text-indigo-200 mb-4">
            <Link href="/" className="hover:text-white transition-colors">首页</Link>
            <ChevronRight className="h-3 w-3" />
            <Link href="/knowledge" className="hover:text-white transition-colors">知识库</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-white truncate max-w-[200px]">{item.title}</span>
          </div>

          <h1 className="text-2xl font-bold mb-3">{item.title}</h1>

          <div className="flex items-center gap-3 flex-wrap text-sm text-indigo-100">
            <Badge variant="outline" className={`border-indigo-300/50 text-white ${CATEGORY_COLORS[item.category] || ''}`}>
              {item.category}
            </Badge>
            {item.subcategory && (
              <Badge variant="outline" className="border-indigo-300/50 text-indigo-200">
                {item.subcategory}
              </Badge>
            )}
            {item.updatedAt && (
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                更新于 {formatDate(item.updatedAt)}
              </span>
            )}
            {item.source && (
              <span className="flex items-center gap-1">
                <FileText className="h-3.5 w-3.5" />
                {item.source}
              </span>
            )}
          </div>

          {tags.length > 0 && (
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <Tag className="h-3.5 w-3.5 text-indigo-200" />
              {tags.map(tag => (
                <Badge key={tag} variant="secondary" className="text-xs bg-indigo-700/40 text-indigo-100 border border-indigo-500/30">
                  {tag}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">
          {/* 主内容区 */}
          <div className="space-y-4">
            {/* 返回按钮 */}
            <Link href="/knowledge">
              <Button variant="ghost" size="sm" className="gap-1.5 pl-0">
                <ArrowLeft className="h-4 w-4" />
                返回知识库
              </Button>
            </Link>

            <Card>
              <CardContent className="p-6">
                <article className="prose prose-slate max-w-none">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h1: ({ children }) => <h1 className="text-2xl font-bold mt-6 mb-3 text-slate-900">{children}</h1>,
                      h2: ({ children }) => <h2 className="text-xl font-bold mt-5 mb-2.5 text-slate-900">{children}</h2>,
                      h3: ({ children }) => <h3 className="text-lg font-semibold mt-4 mb-2 text-slate-800">{children}</h3>,
                      p: ({ children }) => <p className="leading-relaxed mb-4 text-slate-700">{children}</p>,
                      ul: ({ children }) => <ul className="list-disc list-inside mb-4 space-y-1.5 text-slate-700">{children}</ul>,
                      ol: ({ children }) => <ol className="list-decimal list-inside mb-4 space-y-1.5 text-slate-700">{children}</ol>,
                      li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                      blockquote: ({ children }) => (
                        <blockquote className="border-l-4 border-primary/30 pl-4 py-1 my-4 bg-primary/5 rounded-r-lg text-slate-700 italic">
                          {children}
                        </blockquote>
                      ),
                      code: ({ children, className }) => {
                        const isInline = !className;
                        return isInline
                          ? <code className="bg-muted px-1.5 py-0.5 rounded text-sm font-mono text-primary">{children}</code>
                          : <code className="block bg-slate-900 text-slate-100 p-4 rounded-lg text-sm font-mono overflow-x-auto my-4">{children}</code>;
                      },
                      pre: ({ children }) => <pre className="bg-slate-900 rounded-lg overflow-hidden my-4">{children}</pre>,
                      table: ({ children }) => (
                        <div className="overflow-x-auto my-4">
                          <table className="w-full border-collapse text-sm">{children}</table>
                        </div>
                      ),
                      th: ({ children }) => <th className="border border-slate-200 bg-slate-100 px-3 py-2 text-left font-semibold text-slate-700">{children}</th>,
                      td: ({ children }) => <td className="border border-slate-200 px-3 py-2 text-slate-700">{children}</td>,
                      strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
                      a: ({ href, children }) => (
                        <a href={href} className="text-primary underline hover:text-primary/80" target="_blank" rel="noopener noreferrer">
                          {children}
                        </a>
                      ),
                    }}
                  >
                    {item.content}
                  </ReactMarkdown>
                </article>
              </CardContent>
            </Card>

            {/* 元信息 */}
            <Card>
              <CardContent className="p-4 text-xs text-muted-foreground space-y-1.5">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>字数：约 {item.content?.length || 0} 字符</span>
                </div>
                {item.fileType && <div>文件类型：{item.fileType.toUpperCase()}</div>}
                {item.createdAt && <div>创建时间：{formatDate(item.createdAt)}</div>}
                {item.updatedAt && <div>更新时间：{formatDate(item.updatedAt)}</div>}
              </CardContent>
            </Card>
          </div>

          {/* 侧边栏 */}
          <div className="space-y-4">
            {/* 相关推荐 */}
            {relatedItems.length > 0 && (
              <Card>
                <CardContent className="p-4">
                  <h3 className="font-semibold text-sm mb-3 flex items-center gap-1.5">
                    <BookOpen className="h-4 w-4" />
                    相关推荐
                  </h3>
                  <div className="space-y-2.5">
                    {relatedItems.map(rel => (
                      <Link key={rel.id} href={`/knowledge/${rel.id}`} className="block group">
                        <div className="text-sm font-medium group-hover:text-primary transition-colors line-clamp-2">
                          {rel.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <Badge variant="outline" className={`text-xs ${CATEGORY_COLORS[rel.category] || ''}`}>
                            {rel.category}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatDate(rel.updatedAt)}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 快速操作 */}
            <Card>
              <CardContent className="p-4">
                <h3 className="font-semibold text-sm mb-3">快速操作</h3>
                <div className="space-y-2">
                  <Link href="/knowledge">
                    <Button variant="outline" size="sm" className="w-full justify-start gap-2">
                      <BookOpen className="h-4 w-4" />
                      浏览知识库
                    </Button>
                  </Link>
                  <Link href="/ai">
                    <Button variant="outline" size="sm" className="w-full justify-start gap-2">
                      <span className="text-base">🤖</span>
                      咨询 AI 助手
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* 品牌Footer */}
      <footer className="border-t mt-12 py-6 text-center text-xs text-muted-foreground">
        <p>© 2024 档案AI共学社 · 专注档案管理数字化知识服务</p>
      </footer>
    </div>
  );
}
