"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { User, LogIn, LogOut, ChevronDown } from "lucide-react";

const navLinks = [
  { href: "/search", label: "知识搜索" },
  { href: "/knowledge", label: "知识分类" },
  { href: "/ai", label: "AI问答" },
  { href: "/popular", label: "🔥 热门" },
  { href: "/about", label: "关于" },
];

interface UserInfo {
  id: number;
  nickname: string;
  avatar_url: string | null;
  role: string;
}

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('archive_ai_token');
}

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [showUserMenu, setShowUserMenu] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!token) return;

    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.ok ? res.json().then(d => setUser(d.user)) : null)
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    const token = getToken();
    if (token) {
      try { await fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }); } catch {}
    }
    localStorage.removeItem('archive_ai_token');
    setUser(null);
    setShowUserMenu(false);
  };

  const handleLogin = () => {
    alert('请在微信小程序中使用"档案AI知识门户"进行登录。\n\n或等待后续开放网页版微信扫码登录。');
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 backdrop-blur-md bg-white/80 border-b border-gray-100">
      <nav className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 cursor-pointer">
          <span className="text-2xl">📚</span>
          <span className="font-semibold text-[#164E63] font-heading">档案AI</span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-6">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[#164E63] hover:text-[#0891B2] transition-colors cursor-pointer font-medium"
            >
              {link.label}
            </Link>
          ))}

          {/* 登录 / 用户状态 */}
          <div className="relative ml-2">
            {user ? (
              <>
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full hover:bg-gray-100 transition-colors"
                >
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                    {user.avatar_url ? (
                      <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <User className="h-4 w-4 text-primary" />
                    )}
                  </div>
                  <span className="text-sm font-medium text-[#164E63] max-w-[80px] truncate">{user.nickname}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </button>

                {showUserMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                    <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-lg shadow-lg border py-1 z-50">
                      <Link
                        href="/profile"
                        className="block px-4 py-2.5 text-sm hover:bg-gray-50 flex items-center gap-2"
                        onClick={() => setShowUserMenu(false)}
                      >
                        <User className="h-4 w-4" /> 我的主页
                      </Link>
                      <hr className="my-1" />
                      <button
                        onClick={handleLogout}
                        className="w-full text-left px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 flex items-center gap-2"
                      >
                        <LogOut className="h-4 w-4" /> 退出登录
                      </button>
                    </div>
                  </>
                )}
              </>
            ) : (
              <button
                onClick={handleLogin}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors cursor-pointer"
              >
                <LogIn className="h-4 w-4" /> 登录
              </button>
            )}
          </div>
        </div>

        {/* Mobile Menu Button */}
        <button
          className="md:hidden p-2 text-[#164E63]"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </nav>

      {/* Mobile Menu */}
      {isMenuOpen && (
        <div className="md:hidden bg-white border-t border-gray-100">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="block px-4 py-3 text-[#164E63] hover:bg-gray-50 cursor-pointer"
              onClick={() => setIsMenuOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          
          {/* 移动端登录状态 */}
          <div className="border-t px-4 py-3">
            {user ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                    {user.avatar_url ? (
                      <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <User className="h-4 w-4 text-primary" />
                    )}
                  </div>
                  <span className="font-medium truncate">{user.nickname}</span>
                </div>
                <div className="flex gap-2 pl-9">
                  <Link
                    href="/profile"
                    className="text-sm text-primary hover:underline"
                    onClick={() => setIsMenuOpen(false)}
                  >我的主页</Link>
                  <button
                    onClick={() => { handleLogout(); setIsMenuOpen(false); }}
                    className="text-sm text-red-500 hover:underline"
                  >退出</button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => { handleLogin(); setIsMenuOpen(false); }}
                className="flex items-center gap-1.5 text-primary font-medium cursor-pointer"
              >
                <LogIn className="h-4 w-4" /> 微信登录
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
