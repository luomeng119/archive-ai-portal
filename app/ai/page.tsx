"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { Send, Bot, User, BookOpen, FileText, Computer, Link2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import dynamic from "next/dynamic";
import { detectEmotion, type Emotion } from "@/components/live2d/Emotions";
import { createTTSLipSyncPlayer } from "@/components/live2d/LipSync";
import Live2DControlPanel from "@/components/live2d/Live2DControlPanel";
import { setScene, type Scene } from "@/lib/live2d/scene-manager";

const Live2DViewer = dynamic(() => import("@/components/live2d/Live2DViewer").then(m => ({ default: m.default })), { ssr: false });

// 从环境变量读取 API Key
const API_KEY = process.env.NEXT_PUBLIC_API_ACCESS_KEY || "";

interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: Array<{ id: string; title: string; category: string; score: number }>;
  /** 错误消息标记（显示重试按钮） */
  isError?: boolean;
}

const quickQuestions = [
  { q: "档案法的主要内容", icon: BookOpen },
  { q: "档案整理规范", icon: FileText },
  { q: "数字化要求", icon: Computer },
];

/** 友好的中文错误映射 */
function getFriendlyError(status: number, code?: string): string {
  if (status === 401) return "⚠️ 服务鉴权失败，请刷新页面重试";
  if (status === 429) return "⏳ 请求过于频繁，请稍等片刻再试（每分钟最多5次）";
  if (status === 503) return "🔧 AI 服务暂时不可用，请稍后再试";
  if (status === 504) return "⏰ AI 回答超时，问题可能比较复杂，请稍后重试";
  if (code === "AI_CONFIG_ERROR") return "🔧 AI 服务配置异常，请联系管理员";
  if (code === "TIMEOUT") return "⏰ 回答超时，请稍后重试";
  return "😅 抱歉，服务出现了一些问题，请稍后再试";
}

export default function AIPage() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "您好！我是档案AI助手，专门回答关于档案法规、业务知识等方面的问题。请问有什么可以帮您？",
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [streamingId, setStreamingId] = useState<number | null>(null);
  const [currentEmotion, setCurrentEmotion] = useState<Emotion>("neutral");
  const [mouthOpen, setMouthOpen] = useState(0);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [currentScene, setCurrentScene] = useState<Scene>("idle");
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // TTS 口型同步播放器
  const ttsPlayerRef = useRef<ReturnType<typeof createTTSLipSyncPlayer> | null>(null);
  const mouthAnimRef = useRef<number>(0);
  // 用于重试：保存最后一次用户输入
  const lastUserMessageRef = useRef<string>("");

  /** 发送消息的核心逻辑（支持重试） */
  const doSendMessage = useCallback(async (userMessage: string, isRetry = false) => {
    if (!userMessage.trim()) return;

    setLoading(true);
    setCurrentScene("listening");
    setScene("listening");

    // 清除空闲计时器
    if (idleTimerRef.current) { clearTimeout(idleTimerRef.current); idleTimerRef.current = null; }

    // 重试时不重复添加用户消息
    if (!isRetry) {
      setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    }
    lastUserMessageRef.current = userMessage;

    // 创建流式消息占位符（基于当前 messages 长度）
    const baseLen = isRetry ? messages.length : messages.length + 1;
    const msgIndex = baseLen;
    setStreamingId(msgIndex);
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    try {
      // ===== SSE 流式请求（携带 API Key）=====
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (API_KEY) {
        headers["X-API-Key"] = API_KEY;
      }

      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers,
        body: JSON.stringify({ message: userMessage, history: messages.filter(m => !m.isError) }),
      });

      if (!response.ok || !response.body) {
        let errorDetail = "";
        try {
          const errBody = await response.json();
          errorDetail = errBody.error || errBody.code || "";
        } catch { /* ignore */ }
        throw new Error(`HTTP ${response.status}:${errorDetail}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullContent = "";
      let sources: Message["sources"] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed === "data: [DONE]") continue;
          if (!trimmed.startsWith("data: ")) continue;

          try {
            const event = JSON.parse(trimmed.slice(6));

            switch (event.type) {
              case "content":
                fullContent += event.text;
                // AI 开始输出 → 切换到 speaking 场景
                if (fullContent.length <= (event.text?.length || 0) + 5) {
                  setCurrentScene("speaking");
                  setScene("speaking");
                }
                // 实时更新消息内容（流式渲染 + 打字机光标效果）
                setMessages((prev) => {
                  const next = [...prev];
                  const target = next[msgIndex];
                  if (target && target.role === "assistant") {
                    next[msgIndex] = { ...target, content: fullContent };
                  }
                  return next;
                });
                break;

              case "sources":
                sources = event.sources;
                break;

              case "done":
                setMessages((prev) => {
                  const next = [...prev];
                  const target = next[msgIndex];
                  if (target && target.role === "assistant") {
                    next[msgIndex] = { ...target, content: fullContent, sources };
                  }
                  return next;
                });
                break;

              case "error":
                throw new Error(event.error || "STREAM_ERROR");
            }
          } catch {/* 忽略解析错误 */}
        }
      }

      // 流结束后处理
      setStreamingId(null);
      setLoading(false);

      // 情绪检测
      if (fullContent) {
        const detected = detectEmotion(fullContent);
        setCurrentEmotion(detected);
      }

      // TTS 语音播放 + 口型同步
      if (ttsEnabled && fullContent) {
        try {
          if (!ttsPlayerRef.current) {
            ttsPlayerRef.current = createTTSLipSyncPlayer();
          }
          const ttsResp = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: fullContent, voice: 'zh-CN-XiaoxiaoNeural' }),
          });
          if (ttsResp.ok) {
            const audioBlob = await ttsResp.blob();
            const audioUrl = URL.createObjectURL(audioBlob);
            await ttsPlayerRef.current.play(audioUrl);
            setTimeout(() => URL.revokeObjectURL(audioUrl), 10000);
            startMouthAnimation();
          }
        } catch (ttsErr) {
          console.warn('[TTS] 播放失败:', ttsErr);
        }
      }
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      let status = 500;
      let code = "";
      const statusMatch = errMsg.match(/HTTP (\d+)/);
      if (statusMatch) status = parseInt(statusMatch[1]);
      const codeMatch = errMsg.match(/HTTP \d+:(.*)/);
      if (codeMatch && codeMatch[1]) code = codeMatch[1];

      const friendlyMsg = getFriendlyError(status, code || undefined);

      setMessages((prev) => {
        const next = [...prev];
        if (msgIndex < next.length) {
          next[msgIndex] = { role: "assistant", content: friendlyMsg, isError: true };
        } else {
          next.push({ role: "assistant", content: friendlyMsg, isError: true });
        }
        return next;
      });
    } finally {
      setLoading(false);
      setStreamingId(null);
    }
  }, [messages, ttsEnabled]);

  /** 重试：重新发送最后一条消息 */
  const handleRetry = useCallback(() => {
    if (lastUserMessageRef.current && !loading) {
      setMessages((prev) => {
        const next = [...prev];
        const lastErrIdx = next.findLastIndex(m => m.isError);
        if (lastErrIdx >= 0) next.splice(lastErrIdx, 1);
        return next;
      });
      doSendMessage(lastUserMessageRef.current, true);
    }
  }, [loading, doSendMessage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const userMessage = input.trim();
    setInput("");
    await doSendMessage(userMessage);
  };

  // ===== TTS 口型动画循环 =====
  const startMouthAnimation = () => {
    if (mouthAnimRef.current) cancelAnimationFrame(mouthAnimRef.current);
    
    const update = () => {
      if (ttsPlayerRef.current?.isPlaying()) {
        setMouthOpen(ttsPlayerRef.current.getMouthOpen());
        mouthAnimRef.current = requestAnimationFrame(update);
      } else {
        setMouthOpen(0);
        mouthAnimRef.current = 0;
      }
    };
    mouthAnimRef.current = requestAnimationFrame(update);
  };

  // 清理
  useEffect(() => {
    return () => {
      if (mouthAnimRef.current) cancelAnimationFrame(mouthAnimRef.current);
      ttsPlayerRef.current?.stop();
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, []);

  // ===== 初始场景 =====
  useEffect(() => {
    setCurrentScene("welcome");
    setScene("welcome");
    idleTimerRef.current = setTimeout(() => {
      setCurrentScene("idle");
      setScene("idle");
    }, 5000);
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, []);

  // 空闲计时器
  const prevLoadingRef = useRef(loading);
  useEffect(() => {
    if (prevLoadingRef.current && !loading) {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        setCurrentScene("idle");
        setScene("idle");
      }, 30000);
    }
    prevLoadingRef.current = loading;
  }, [loading]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 to-background">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Bot className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-primary">AI 智能问答</h1>
              <p className="text-sm text-muted-foreground">
                基于档案知识库的智能问答系统 · 数字人助手
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chat Area */}
          <div className="lg:col-span-2">
            <Card className="min-h-[500px] flex flex-col">
              <CardContent className="flex-1 p-6 overflow-y-auto space-y-4">
                {messages.map((msg, index) => (
                  <div key={index} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div className="flex gap-3 max-w-[80%]">
                      {msg.role === "assistant" && (
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <Bot className="h-4 w-4 text-primary" />
                        </div>
                      )}
                      <div className={`rounded-2xl px-5 py-3 ${
                        msg.isError
                          ? "bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800"
                          : msg.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}>
                        <p className="whitespace-pre-wrap">
                          {msg.content}
                          {/* 流式打字机光标 */}
                          {streamingId === index && (
                            <span className="inline-block w-1.5 h-4 bg-primary ml-0.5 align-middle animate-pulse" />
                          )}
                        </p>
                        
                        {/* 错误状态：重试按钮 */}
                        {msg.isError && (
                          <div className="mt-3 pt-3 border-t border-red-200 dark:border-red-800">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleRetry}
                              disabled={loading}
                              className="text-xs gap-1.5 hover:bg-red-50 dark:hover:bg-red-950/20"
                            >
                              <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
                              重新发送
                            </Button>
                          </div>
                        )}

                        {msg.sources && msg.sources.length > 0 && !msg.isError && (
                          <div className="mt-3 pt-3 border-t border-border">
                            <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                              <BookOpen className="h-3 w-3" /> 📚 参考来源：
                            </p>
                            <div className="space-y-1.5">
                              {msg.sources.map((s, i) => (
                                <Link key={i} href={`/knowledge/${s.id}`} className="text-xs flex items-center gap-2 mt-1 group/link hover:bg-muted/60 rounded px-1.5 py-1 -mx-1.5 transition-colors">
                                  <Link2 className="h-3 w-3 text-primary shrink-0" />
                                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 shrink-0">{s.category}</Badge>
                                  <span className="text-muted-foreground group-hover/link:text-primary transition-colors truncate">{s.title}</span>
                                  <span className="text-[10px] text-muted-foreground/60 ml-auto shrink-0">{s.score}%</span>
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}
                        {msg.role === "assistant" && (!msg.sources || msg.sources.length === 0) && !msg.isError && msg.content.length > 20 && (
                          <div className="mt-2 pt-2 border-t border-border/50">
                            <p className="text-[10px] text-muted-foreground/60 italic">💡 基于通用AI回答</p>
                          </div>
                        )}
                      </div>
                      {msg.role === "user" && (
                        <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                          <User className="h-4 w-4 text-secondary-foreground" />
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* 加载态骨架屏 */}
                {loading && !streamingId && (
                  <div className="flex justify-start">
                    <div className="flex gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Bot className="h-4 w-4 text-primary" />
                      </div>
                      <div className="bg-muted rounded-2xl px-5 py-4 min-w-[220px]">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                          <span className="animate-bounce">🤔</span>
                          <span>正在思考中</span>
                          <span className="flex gap-0.5 ml-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-pulse" style={{ animationDelay: "0ms" }} />
                            <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-pulse" style={{ animationDelay: "200ms" }} />
                            <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-pulse" style={{ animationDelay: "400ms" }} />
                          </span>
                        </div>
                        <div className="space-y-2 mt-2">
                          <div className="h-2.5 rounded bg-muted-foreground/10 animate-pulse w-[90%]" style={{ animationDelay: "100ms" }} />
                          <div className="h-2.5 rounded bg-muted-foreground/10 animate-pulse w-[75%]" style={{ animationDelay: "300ms" }} />
                          <div className="h-2.5 rounded bg-muted-foreground/10 animate-pulse w-[85%]" style={{ animationDelay: "500ms" }} />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>

              {/* Input */}
              <div className="p-4 border-t">
                <form onSubmit={handleSubmit} className="flex gap-3">
                  <div className="relative flex-1">
                    <Input
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder="输入您的问题..."
                      className="flex-1 pr-24"
                      disabled={loading}
                      maxLength={2000}
                    />
                    {/* 字数提示 */}
                    {input.length > 100 && (
                      <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-[10px] pointer-events-none ${
                        input.length > 500 ? "text-orange-500" : "text-muted-foreground"
                      }`}>
                        {input.length}/2000
                      </span>
                    )}
                  </div>
                  <Button type="submit" disabled={loading || !input.trim()}>
                    <Send className="h-4 w-4 mr-2" />
                    发送
                  </Button>
                </form>
                <p className="text-xs text-muted-foreground mt-2 text-center">
                  💡 建议不超过 200 字以获得最佳回答 · 示例：什么是档案法？、档案整理规范、数字化要求
                </p>
              </div>
            </Card>

            {/* Quick Actions */}
            <div className="mt-6 grid grid-cols-3 gap-3">
              {quickQuestions.map((item, i) => (
                <Card key={i} className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setInput(item.q)}>
                  <CardContent className="p-4 flex flex-col items-center text-center">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                      <item.icon className="h-5 w-5 text-primary" />
                    </div>
                    <p className="text-sm font-medium">{item.q}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Live2D Digital Human */}
          <div className="lg:col-span-1">
            <Card className="sticky top-24 overflow-hidden">
              <div className="h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500" />
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <span className="text-2xl">🎭</span> 数字人助手
                </CardTitle>
                <CardDescription>点击数字人与我互动</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col items-center">
                {currentEmotion !== 'neutral' && (
                  <div className={`w-full mb-3 px-3 py-1.5 rounded-lg text-center text-sm font-medium animate-pulse ${
                    currentEmotion === 'happy' ? 'bg-yellow-100 text-yellow-700 border border-yellow-200' :
                    currentEmotion === 'sad' ? 'bg-blue-100 text-blue-700 border border-blue-200' :
                    currentEmotion === 'angry' ? 'bg-red-100 text-red-700 border border-red-200' :
                    currentEmotion === 'think' ? 'bg-purple-100 text-purple-700 border border-purple-200' :
                    currentEmotion === 'surprise' ? 'bg-orange-100 text-orange-700 border border-orange-200' :
                    'bg-emerald-100 text-emerald-700 border border-emerald-200'
                  }`}>
                    💬 当前情绪：{currentEmotion}
                  </div>
                )}

                <div className="relative rounded-xl overflow-hidden">
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400/20 via-purple-400/20 to-pink-400/20 rounded-xl blur-sm opacity-60" />
                  <div className="relative rounded-xl overflow-hidden bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 border border-white/10 shadow-2xl shadow-black/20">
                    <Live2DViewer 
                      modelPath="/models/hiyori/Hiyori.model3.json"
                      width={320} height={400} scale={0.35}
                      autoIdle={true}
                      emotion={currentEmotion}
                      mouthOpen={mouthOpen}
                      scene={currentScene}
                      onClick={() => {}}
                    />
                  </div>
                </div>
                
                <div className="w-full mt-4">
                  <Live2DControlPanel emotion={currentEmotion} defaultExpanded={false} />
                </div>

                <div className="mt-3 text-center w-full">
                  <p className="font-medium text-sm">档案小助手</p>
                  <p className="text-xs text-muted-foreground mt-0.5">智能交互数字人助手</p>
                  <div className="mt-2 flex gap-2 justify-center flex-wrap">
                    <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">● 在线</span>
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">🎭 可交互</span>
                    <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-medium">🧠 情绪感知</span>
                    <button onClick={() => setTtsEnabled(!ttsEnabled)} className={`text-xs px-2 py-0.5 rounded-full font-medium cursor-pointer transition-colors ${
                      ttsEnabled ? 'bg-green-100 text-green-700 border border-green-200' : 'bg-gray-100 text-gray-400 border border-gray-200'
                    }`} title="开关TTS语音播报">
                      🔊 {ttsEnabled ? 'TTS开' : 'TTS关'}
                    </button>
                  </div>
                </div>

                <div className="mt-3 p-3 bg-gradient-to-br from-muted/80 to-muted/40 rounded-lg text-xs text-muted-foreground border border-border/50">
                  <p className="font-medium mb-1.5 flex items-center gap-1">💡 小贴士：</p>
                  <ul className="space-y-1 list-disc list-inside">
                    <li>鼠标移动 → 眼球跟踪</li>
                    <li>点击数字人 → 随机动作</li>
                    <li>AI 回复 → 表情变化</li>
                    <li>空闲时 → 眼球漫游</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
