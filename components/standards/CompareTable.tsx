'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowLeftRight, AlertCircle } from 'lucide-react';

interface CompareField {
  label: string;
  left: any;
  right: any;
  diff: boolean;
}

interface CompareTableProps {
  left: any;
  right: any;
  comparison: Record<string, CompareField>;
  onClose?: () => void;
}

function formatDate(date: Date | string | number | null | undefined): string {
  if (!date) return '—';
  try {
    return new Date(date).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function CompareTable({ left, right, comparison, onClose }: CompareTableProps) {
  return (
    <Card className="mt-4">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4" />
            标准对比
          </CardTitle>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              关闭对比
            </Button>
          )}
        </div>
        <div className="flex gap-4 mt-2 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-500" />
            <span className="font-medium">{left.stdName}</span>
            <Badge variant="outline" className="text-xs">{left.stdNumber}</Badge>
          </div>
          <span className="text-muted-foreground">vs</span>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-purple-500" />
            <span className="font-medium">{right.stdName}</span>
            <Badge variant="outline" className="text-xs">{right.stdNumber}</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="text-left px-4 py-3 font-medium text-muted-foreground w-32">对比维度</th>
              <th className="text-left px-4 py-3 font-medium text-blue-700 w-[40%]">
                {left.stdNumber}
              </th>
              <th className="text-left px-4 py-3 font-medium text-purple-700 w-[40%]">
                {right.stdNumber}
              </th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(comparison).map(([key, field]) => (
              <tr key={key} className={`border-b last:border-0 ${field.diff ? 'bg-yellow-50/60' : ''}`}>
                <td className="px-4 py-3 text-muted-foreground">{field.label}</td>
                <td className="px-4 py-3">
                  {field.diff && (
                    <span className="inline-flex items-center mr-1.5 text-orange-500">
                      <AlertCircle className="h-3 w-3" />
                    </span>
                  )}
                  {field.label === '发布日期' || field.label === '生效日期'
                    ? formatDate(field.left)
                    : String(field.left ?? '—')}
                </td>
                <td className="px-4 py-3">
                  {field.diff && (
                    <span className="inline-flex items-center mr-1.5 text-orange-500">
                      <AlertCircle className="h-3 w-3" />
                    </span>
                  )}
                  {field.label === '发布日期' || field.label === '生效日期'
                    ? formatDate(field.right)
                    : String(field.right ?? '—')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* 内容摘要对比 */}
        {left.contentSummary && right.contentSummary && (
          <div className="border-t p-4 grid grid-cols-2 gap-4">
            <div>
              <h4 className="text-xs font-medium text-muted-foreground mb-2">{left.stdNumber} 内容摘要</h4>
              <p className="text-sm bg-blue-50 rounded-lg p-3">{left.contentSummary}</p>
            </div>
            <div>
              <h4 className="text-xs font-medium text-muted-foreground mb-2">{right.stdNumber} 内容摘要</h4>
              <p className="text-sm bg-purple-50 rounded-lg p-3">{right.contentSummary}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
