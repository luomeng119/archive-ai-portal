'use client';

import { useState, useEffect } from 'react';
import { Eye, Wind, Smile, Frown, Angry, Brain, Zap, Meh, HelpCircle, CircleDot } from 'lucide-react';
import type { Emotion } from './Emotions';

// 情绪图标映射
const EMOTION_ICONS: Record<Emotion, { icon: React.ReactNode; label: string; color: string }> = {
  happy: { icon: <Smile className="w-4 h-4" />, label: '开心', color: 'text-yellow-500 bg-yellow-50 border-yellow-200' },
  sad: { icon: <Frown className="w-4 h-4" />, label: '难过', color: 'text-blue-500 bg-blue-50 border-blue-200' },
  angry: { icon: <Angry className="w-4 h-4" />, label: '生气', color: 'text-red-500 bg-red-50 border-red-200' },
  think: { icon: <Brain className="w-4 h-4" />, label: '思考', color: 'text-purple-500 bg-purple-50 border-purple-200' },
  surprise: { icon: <Zap className="w-4 h-4" />, label: '惊讶', color: 'text-orange-500 bg-orange-50 border-orange-200' },
  awkward: { icon: <Meh className="w-4 h-4" />, label: '尴尬', color: 'text-gray-500 bg-gray-50 border-gray-200' },
  question: { icon: <HelpCircle className="w-4 h-4" />, label: '疑问', color: 'text-cyan-500 bg-cyan-50 border-cyan-200' },
  curious: { icon: <CircleDot className="w-4 h-4" />, label: '好奇', color: 'text-emerald-500 bg-emerald-50 border-emerald-200' },
  neutral: { icon: <CircleDot className="w-4 h-4" />, label: '平静', color: 'text-muted-foreground bg-muted border-border' },
};

interface ParamValue {
  name: string;
  value: number;
}

interface Live2DControlPanelProps {
  /** 当前情绪 */
  emotion?: Emotion;
  /** 是否展开详情（默认折叠） */
  defaultExpanded?: boolean;
}

export function Live2DControlPanel({ emotion = 'neutral', defaultExpanded = false }: Live2DControlPanelProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [params, setParams] = useState<ParamValue[]>([]);
  const [fps, setFps] = useState(0);

  // FPS 计算
  useEffect(() => {
    let frames = 0;
    let lastTime = performance.now();
    let rafId: number;

    const countFrame = () => {
      frames++;
      const now = performance.now();
      if (now - lastTime >= 1000) {
        setFps(frames);
        frames = 0;
        lastTime = now;
      }
      rafId = requestAnimationFrame(countFrame);
    };
    rafId = requestAnimationFrame(countFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const emotionInfo = EMOTION_ICONS[emotion];

  return (
    <div className="rounded-lg border bg-card text-xs font-mono overflow-hidden">
      {/* 标题栏 — 可点击展开/折叠 */}
      <div
        className="flex items-center justify-between px-3 py-2 bg-muted/50 cursor-pointer hover:bg-muted transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          <Eye className="w-3.5 h-3.5 text-primary" />
          <span className="font-medium">数字人状态</span>
        </div>
        <div className="flex items-center gap-2">
          {/* 情绪标签 */}
          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border ${emotionInfo.color}`}>
            {emotionInfo.icon}
            <span>{emotionInfo.label}</span>
          </span>
          {/* FPS */}
          <span className="text-muted-foreground">{fps} FPS</span>
          {/* 展开/收起箭头 */}
          <svg className={`w-3 h-3 transition-transform ${expanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {/* 展开内容 */}
      {expanded && (
        <div className="px-3 py-2 space-y-2 border-t">
          {/* 功能状态 */}
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { label: '鼠标跟踪', active: true },
              { label: '自动眨眼', active: true },
              { label: '呼吸效果', active: true },
              { label: '眼球漫游', active: true },
              { label: 'BeatSync', active: emotion !== 'neutral' },
              { label: '口型同步', active: false },
            ].map((item) => (
              <div key={item.label} className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${item.active ? 'bg-green-50 text-green-700' : 'bg-gray-50 text-gray-400'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${item.active ? 'bg-green-500' : 'bg-gray-300'}`} />
                {item.label}
              </div>
            ))}
          </div>

          {/* 参数显示区域 */}
          <div className="border-t pt-1.5">
            <p className="text-muted-foreground mb-1 flex items-center gap-1">
              <Wind className="w-3 h-3" /> 实时参数
            </p>
            <div className="max-h-32 overflow-y-auto space-y-0.5">
              {params.length > 0 ? params.map((p) => (
                <div key={p.name} className="flex items-center justify-between px-1 py-0.5 hover:bg-muted/50 rounded">
                  <span className="text-muted-foreground truncate max-w-[120px]">{p.name}</span>
                  <span className={`tabular-nums ${Math.abs(p.value) > 0.01 ? 'text-primary font-medium' : 'text-muted-foreground/50'}`}>
                    {p.value.toFixed(3)}
                  </span>
                </div>
              )) : (
                <p className="text-muted-foreground/50 italic text-center py-2">
                  等待模型加载...
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Live2DControlPanel;
