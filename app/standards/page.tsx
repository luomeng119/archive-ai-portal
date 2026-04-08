'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  FileText, Search, Filter, Loader2, BookOpen,
  AlertCircle, ArrowLeftRight, CheckCircle2, XCircle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CompareTable } from '@/components/standards/CompareTable';

interface Standard {
  id: number;
  stdNumber: string;
  stdName: string;
  stdType: string;
  issueDate: string | null;
  effectiveDate: string | null;
  department: string | null;
  contentSummary: string | null;
  isCurrent: boolean | number;
  supersededBy: string | null;
  createdAt: string;
}

const TYPE_TABS = [
  { id: '', label: '全部' },
  { id: '国标', label: '国标' },
  { id: '行标', label: '行标' },
  { id: '地标', label: '地标' },
  { id: '部令', label: '部令' },
];

const TYPE_COLORS: Record<string, string> = {
  国标: 'bg-red-100 text-red-700 border-red-200',
  行标: 'bg-blue-100 text-blue-700 border-blue-200',
  地标: 'bg-green-100 text-green-700 border-green-200',
  部令: 'bg-purple-100 text-purple-700 border-purple-200',
};

function formatDate(date: string | null | undefined): string {
  if (!date) return '—';
  try {
    return new Date(date).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
  } catch { return '—'; }
}

export default function StandardsPage() {
  const [records, setRecords] = useState<Standard[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeType, setActiveType] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const size = 20;

  // 选中对比的两条标准
  const [compareIds, setCompareIds] = useState<[number | null, number | null]>([null, null]);
  const [compareData, setCompareData] = useState<any>(null);
  const [compareLoading, setCompareLoading] = useState(false);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeType) params.set('type', activeType);
      if (debouncedSearch) params.set('q', debouncedSearch);
      params.set('page', String(page));
      params.set('size', String(size));

      const res = await fetch(`/api/standards?${params}`);
      if (res.ok) {
        const data = await res.json();
        setRecords(data.data || []);
        setTotal(data.pagination?.total || 0);
        setTotalPages(data.pagination?.total_pages || 1);
      }
    } catch (e) {
      console.error('加载标准列表失败:', e);
    } finally {
      setLoading(false);
    }
  }, [activeType, debouncedSearch, page]);

  useEffect(() => { loadRecords(); }, [loadRecords]);

  useEffect(() => {
    setPage(1);
  }, [activeType, debouncedSearch]);

  // 搜索防抖
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // 执行对比
  const handleCompare = async () => {
    const [id1, id2] = compareIds;
    if (!id1 || !id2) return;
    setCompareLoading(true);
    try {
      const res = await fetch('/api/standards/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id1, id2 }),
      });
      if (res.ok) {
        const data = await res.json();
        setCompareData(data);
      }
    } catch (e) {
      console.error('对比失败:', e);
    } finally {
      setCompareLoading(false);
    }
  };

  const toggleCompareSelect = (id: number) => {
    setCompareIds(prev => {
      if (prev[0] === id) return [null, prev[1]];
      if (prev[1] === id) return [prev[0], null];
      if (prev[0] === null) return [id, prev[1]];
      if (prev[1] === null) return [prev[0], id];
      return [id, prev[1]]; // 替换第一个
    });
    setCompareData(null); // 清空对比结果
  };

  const canCompare = compareIds[0] !== null && compareIds[1] !== null;

  return (
    <div className="min-h-[calc(100vh-64px)] pb-16">
      {/* Header */}
      <div className="bg-gradient-to-r from-green-600 to-teal-700 text-white px-4 py-8">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="h-6 w-6" />
            标准规范查询
          </h1>
          <p className="text-green-100 text-sm mt-1">
            档案管理法规标准体系 · 国标/行标/地标/部令
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6 space-y-4">
        {/* 搜索栏 */}
        <div className="relative flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索标准号、名称、部门..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-10 h-11"
            />
          </div>
          {canCompare && (
            <Button
              onClick={handleCompare}
              disabled={compareLoading}
              className="h-11 gap-2"
            >
              {compareLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowLeftRight className="h-4 w-4" />
              )}
              对比 ({compareIds.filter(Boolean).length}/2)
            </Button>
          )}
        </div>

        {/* 分类 Tab */}
        <div className="flex gap-2 flex-wrap">
          {TYPE_TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveType(tab.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                activeType === tab.id
                  ? 'bg-green-600 text-white shadow-md'
                  : 'bg-muted hover:bg-muted/80 text-muted-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
          <span className="ml-auto text-sm text-muted-foreground self-center">
            共 {total} 条标准
          </span>
        </div>

        {/* 列表 */}
        <Card>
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
              </div>
            ) : (
              <div className="divide-y">
                {records.map(record => {
                  const isSelected = compareIds[0] === record.id || compareIds[1] === record.id;
                  const isFirst = compareIds[0] === record.id;
                  const isSecond = compareIds[1] === record.id;

                  return (
                    <div
                      key={record.id}
                      className={`px-4 py-4 hover:bg-muted/40 transition-all ${
                        isSelected
                          ? isFirst
                            ? 'bg-blue-50 border-l-4 border-blue-500'
                            : 'bg-purple-50 border-l-4 border-purple-500'
                          : ''
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {/* 选择按钮 */}
                        <button
                          onClick={() => toggleCompareSelect(record.id)}
                          className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                            isFirst
                              ? 'bg-blue-500 border-blue-500'
                              : isSecond
                              ? 'bg-purple-500 border-purple-500'
                              : 'border-muted-foreground/30 hover:border-primary'
                          }`}
                        >
                          {(isFirst || isSecond) && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                          )}
                        </button>

                        {/* 内容 */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <h3 className="font-medium text-sm">{record.stdName}</h3>
                            <Badge
                              variant="outline"
                              className={`text-xs ${TYPE_COLORS[record.stdType] || ''}`}
                            >
                              {record.stdType}
                            </Badge>
                            {record.isCurrent ? (
                              <Badge variant="secondary" className="text-xs bg-green-100 text-green-700 border-green-200">
                                现行
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-500 border-gray-200">
                                已废止
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                            <span className="font-mono bg-muted px-1.5 py-0.5 rounded">
                              {record.stdNumber}
                            </span>
                            {record.department && (
                              <span>发布部门：{record.department}</span>
                            )}
                            {record.issueDate && (
                              <span>发布日期：{formatDate(record.issueDate)}</span>
                            )}
                            {record.effectiveDate && (
                              <span>生效日期：{formatDate(record.effectiveDate)}</span>
                            )}
                          </div>

                          {record.contentSummary && (
                            <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                              {record.contentSummary}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 分页 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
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
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            >
              下一页
            </Button>
          </div>
        )}

        {/* 对比结果 */}
        {compareData && (
          <CompareTable
            left={compareData.left}
            right={compareData.right}
            comparison={compareData.comparison}
            onClose={() => setCompareData(null)}
          />
        )}
      </div>
    </div>
  );
}
