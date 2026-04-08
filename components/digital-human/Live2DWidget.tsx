"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";

export default function Live2DWidget() {
  const [isVisible, setIsVisible] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);
  const [isWaving, setIsWaving] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const mouseXRef = useRef(0);
  const mouseYRef = useRef(0);

  // 眼睛眨眼动画
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      setIsBlinking(true);
      setTimeout(() => setIsBlinking(false), 150);
    }, 3000 + Math.random() * 2000);
    return () => clearInterval(blinkInterval);
  }, []);

  // 随机挥手
  useEffect(() => {
    if (!isVisible) return;
    const waveInterval = setInterval(() => {
      setIsWaving(true);
      setTimeout(() => setIsWaving(false), 800);
    }, 6000 + Math.random() * 4000);
    return () => clearInterval(waveInterval);
  }, [isVisible]);

  // 鼠标跟踪（轻微视差）
  useEffect(() => {
    if (!isVisible || isMinimized) return;
    
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 12;
      const y = (e.clientY / window.innerHeight - 0.5) * 6;
      if (containerRef.current) {
        containerRef.current.style.transform = `translate(${x}px, ${y}px)`;
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [isVisible, isMinimized]);

  if (!isVisible) {
    return (
      <button
        onClick={() => setIsVisible(true)}
        className="fixed bottom-4 right-4 z-40 w-16 h-16 rounded-full bg-[#0891B2] text-white shadow-lg hover:bg-[#0ea5c9] transition-all cursor-pointer flex items-center justify-center text-2xl animate-pulse"
        title="档案AI助手"
      >
        <span className="text-3xl">🤖</span>
      </button>
    );
  }

  return (
    <div
      ref={containerRef}
      className="fixed bottom-4 right-4 z-40 transition-transform duration-300 ease-out"
    >
      <div className="relative">
        {/* 数字人主体 */}
        <div 
          className={`relative transition-all duration-500 ${isMinimized ? "w-20 h-20" : "w-52 h-72"}`}
        >
          {/* 背景气泡 */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#0891B2]/30 to-[#22D3EE]/20 rounded-3xl backdrop-blur-md border border-white/40 shadow-2xl overflow-hidden">
            {/* 气泡装饰 */}
            <div className="absolute top-3 left-3 w-3 h-3 rounded-full bg-white/30 animate-ping" style={{ animationDuration: '2s' }} />
            <div className="absolute top-6 right-4 w-2 h-2 rounded-full bg-white/20 animate-ping" style={{ animationDuration: '3s', animationDelay: '1s' }} />
          </div>

          {!isMinimized && (
            <div className="relative w-full h-full flex flex-col items-center justify-center p-4">
              {/* 头像区域 */}
              <div className="relative mb-3">
                {/* 头像背景光晕 */}
                <div className="absolute inset-0 bg-[#22D3EE]/30 rounded-full blur-md animate-pulse" />
                
                {/* 头像图片 */}
                <div className={`relative transition-all duration-300 ${isBlinking ? "scale-95" : ""} ${isWaving ? "rotate-12" : ""}`}>
                  <Image
                    src="https://api.dicebear.com/7.x/avataaars/png?seed=archive-ai&backgroundColor=b6e3f4"
                    alt="档案AI助手"
                    width={120}
                    height={120}
                    className="rounded-full border-4 border-white/50 shadow-lg"
                    priority
                  />
                  {/* 眨眼遮罩 */}
                  {isBlinking && (
                    <div className="absolute top-[40%] left-1/2 -translate-x-1/2 w-[60%] h-[8%] bg-[#164E63]/80 rounded-full" />
                  )}
                </div>

                {/* 状态指示器 */}
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-green-500 text-white text-xs rounded-full flex items-center gap-1">
                  <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
                  在线
                </div>
              </div>

              {/* 名称 */}
              <h3 className="text-[#164E63] font-bold text-lg mb-1">档案AI助手</h3>
              <p className="text-[#64748B] text-xs mb-3">2.5D智能数字人</p>

              {/* 徽章 */}
              <div className="flex gap-2 mb-4">
                <span className="px-2 py-1 bg-[#0891B2]/10 text-[#0891B2] text-xs rounded-full">
                  🤖 AI驱动
                </span>
                <span className="px-2 py-1 bg-[#22C55E]/10 text-[#22C55E] text-xs rounded-full">
                  💡 档案专家
                </span>
              </div>

              {/* 对话提示 */}
              <div className="w-full bg-white/60 rounded-xl p-3 text-center">
                <p className="text-[#164E63] text-sm">
                  👋 你好！有什么档案问题可以问我
                </p>
              </div>

              {/* 底部装饰 */}
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-[#0891B2]/40" />
                <div className="w-1.5 h-1.5 rounded-full bg-[#0891B2]/60" />
                <div className="w-1.5 h-1.5 rounded-full bg-[#0891B2]/80" />
              </div>
            </div>
          )}
        </div>

        {/* 控制按钮 */}
        <div className="absolute -top-2 -right-2 flex gap-1">
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className="w-8 h-8 rounded-full bg-white shadow-md flex items-center justify-center text-[#164E63] hover:bg-gray-50 cursor-pointer transition-colors text-sm"
            title={isMinimized ? "展开" : "最小化"}
          >
            {isMinimized ? "⬆️" : "⬇️"}
          </button>
          <button
            onClick={() => setIsVisible(false)}
            className="w-8 h-8 rounded-full bg-white shadow-md flex items-center justify-center text-[#164E63] hover:bg-red-50 cursor-pointer transition-colors text-sm"
            title="关闭"
          >
            ✕
          </button>
        </div>

        {/* 悬停提示（未最小化时） */}
        {!isMinimized && (
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 px-3 py-1 bg-[#164E63] text-white text-sm rounded-lg opacity-0 hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none shadow-lg">
            👋 欢迎使用档案AI知识门户
          </div>
        )}
      </div>
    </div>
  );
}
