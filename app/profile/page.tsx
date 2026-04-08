"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { User, MessageCircle, Star, Calendar, LogOut, LogIn, Trash2, BookOpen, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface UserInfo {
  id: number;
  nickname: string;
  avatar_url: string | null;
  role: string;
  created_at: string;
}

interface ChatSession {
  id: number;
  title: string;
  message_count: number;
  created_at: string;
  updated_at: string;
}

interface FavoriteItem {
  id: number;
  knowledge_id: number;
  knowledge_title: string;
  knowledge_category: string;
  note: string | null;
  created_at: string;
}

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('archive_ai_token');
}

function setToken(token: string) {
  localStorage.setItem('archive_ai_token', token);
}

function clearToken() {
  localStorage.removeItem('archive_ai_token');
}

export default function ProfilePage() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [activeTab, setActiveTab] = useState<'sessions' | 'favorites'>('sessions');
  const [stats, setStats] = useState({ sessionCount: 0, favoriteCount: 0, daysUsed: 0 });

  const fetchUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        clearToken();
        setUser(null);
      }
    } catch {
      setUser(null);
    }
    setLoading(false);
  }, []);

  const fetchData = useCallback(async () => {
    const token = getToken();
    if (!token) return;

    const headers = { Authorization: `Bearer ${token}` };

    try {
      // 并行请求对话列表和收藏列表
      const [sessRes, favRes] = await Promise.all([
        fetch('/api/chat/sessions?pageSize=10', { headers }),
        fetch('/api/favorites?pageSize=10', { headers }),
      ]);

      if (sessRes.ok) {
        const sessData = await sessRes.json();
        setSessions(sessData.sessions || []);
        setStats(prev => ({ ...prev, sessionCount: sessData.pagination?.total || 0 }));
      }

      if (favRes.ok) {
        const favData = await favRes.json();
        setFavorites(favData.favorites || []);
        setStats(prev => ({ ...prev, favoriteCount: favData.pagination?.total || 0 }));
      }

      // 计算使用天数
      if (user?.created_at) {
        const created = new Date(user.created_at);
        const now = new Date();
        const days = Math.ceil((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
        setStats(prev => ({ ...prev, daysUsed: Math.max(1, days) }));
      }
    } catch (err) {
      console.error('获取数据失败:', err);
    }
  }, [user]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  useEffect(() => {
    if (user) fetchData();
  }, [user, fetchData]);

  // 微信小程序登录（模拟：实际在小程序环境中调用 wx.login）
  const handleWechatLogin = async () => {
    // 在非小程序环境下，提示用户使用微信扫码/小程序登录
    alert('请在微信小程序中使用"档案AI知识门户"进行登录。\n\n或等待后续开放网页版微信扫码登录。');
  };

  // 退出登录
  const handleLogout = async () => {
    const token = getToken();
    if (token) {
      try { await fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }); } catch {}
    }
    clearToken();
    setUser(null);
    setSessions([]);
    setFavorites([]);
    setStats({ sessionCount: 0, favoriteCount: 0, daysUsed: 0 });
  };

  // 删除对话
  const handleDeleteSession = async (sessionId: number) => {
    const token = getToken();
    if (!token) return;
    if (!confirm('确定要删除这条对话吗？')) return;

    try {
      const res = await fetch(`/api/chat/sessions/${sessionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setSessions(prev => prev.filter(s => s.id !== sessionId));
        setStats(prev => ({ ...prev, sessionCount: Math.max(0, prev.sessionCount - 1) }));
      }
    } catch {}
  };

  // 取消收藏
  const handleUnfavorite = async (knowledgeId: number) => {
    const token = getToken();
    if (!token) return;

    try {
      const res = await fetch(`/api/favorites/${knowledgeId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setFavorites(prev => prev.filter(f => f.knowledge_id !== knowledgeId));
        setStats(prev => ({ ...prev, favoriteCount: Math.max(0, prev.favoriteCount - 1) }));
      }
    } catch {}
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-primary/5 to-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-muted-foreground">加载中...</p>
        </div>
      </div>
    );
  }

  // 未登录状态
  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-primary/5 to-background">
        <div className="max-w-lg mx-auto px-4 py-16 text-center">
          <div className="w-24 h-24 rounded-full bg-muted flex items-center justify-center mx-auto mb-6">
            <User className="h-12 w-12 text-muted-foreground" />
          </div>
          <h1 className="text-2xl font-bold mb-3">欢迎来到档案AI</h1>
          <p className="text-muted-foreground mb-8 leading-relaxed">
            登录后可以保存对话历史、收藏感兴趣的知识条目，享受更个性化的体验。
          </p>
          <Button onClick={handleWechatLogin} size="lg" className="gap-2 px-8">
            <LogIn className="h-5 w-5" />
            微信登录
          </Button>
          <p className="text-xs text-muted-foreground mt-6">
            💡 当前支持微信小程序登录，网页版扫码登录即将上线
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 to-background">
      {/* 用户信息卡片 */}
      <div className="max-w-3xl mx-auto px-4 py-8">
        <Card className="mb-6 overflow-hidden">
          <div className="h-20 bg-gradient-to-r from-[#164E63] to-[#0891B2]" />
          <CardContent className="relative pb-6">
            <div className="-mt-10 flex items-end gap-4">
              <div className="w-20 h-20 rounded-full border-4 border-white bg-white shadow-md flex items-center justify-center overflow-hidden">
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt={user.nickname} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-3xl">{user.nickname.charAt(0)}</span>
                )}
              </div>
              <div className="pb-1">
                <h1 className="text-xl font-bold">{user.nickname}</h1>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>
                    {user.role === 'admin' ? '管理员' : '普通用户'}
                  </Badge>
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    加入于 {new Date(user.created_at).toLocaleDateString('zh-CN')}
                  </span>
                </div>
              </div>
              <div className="ml-auto pb-1">
                <Button variant="outline" size="sm" onClick={handleLogout} className="gap-1.5 text-red-500 hover:text-red-600 hover:bg-red-50">
                  <LogOut className="h-4 w-4" /> 退出
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 统计卡片 */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <Card className="text-center">
            <CardContent className="pt-6 pb-4">
              <MessageCircle className="h-6 w-6 mx-auto mb-2 text-primary" />
              <p className="text-2xl font-bold">{stats.sessionCount}</p>
              <p className="text-xs text-muted-foreground">对话数</p>
            </CardContent>
          </Card>
          <Card className="text-center">
            <CardContent className="pt-6 pb-4">
              <Star className="h-6 w-6 mx-auto mb-2 text-yellow-500" />
              <p className="text-2xl font-bold">{stats.favoriteCount}</p>
              <p className="text-xs text-muted-foreground">收藏数</p>
            </CardContent>
          </Card>
          <Card className="text-center">
            <CardContent className="pt-6 pb-4">
              <Clock className="h-6 w-6 mx-auto mb-2 text-green-500" />
              <p className="text-2xl font-bold">{stats.daysUsed}</p>
              <p className="text-xs text-muted-foreground">使用天数</p>
            </CardContent>
          </Card>
        </div>

        {/* Tab 切换 */}
        <Card>
          <CardHeader className="pb-0">
            <div className="flex gap-4 border-b">
              <button
                className={`px-4 py-3 font-medium text-sm transition-colors relative ${
                  activeTab === 'sessions' ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                }`}
                onClick={() => setActiveTab('sessions')}
              >
                <MessageCircle className="h-4 w-4 inline mr-1.5" />
                我的对话
                {activeTab === 'sessions' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
              </button>
              <button
                className={`px-4 py-3 font-medium text-sm transition-colors relative ${
                  activeTab === 'favorites' ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                }`}
                onClick={() => setActiveTab('favorites')}
              >
                <Star className="h-4 w-4 inline mr-1.5" />
                我的收藏
                {activeTab === 'favorites' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
              </button>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {/* 对话列表 */}
            {activeTab === 'sessions' && (
              <div className="space-y-2">
                {sessions.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <MessageCircle className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p>还没有对话记录</p>
                    <Link href="/ai" className="text-primary text-sm mt-2 inline-block hover:underline">
                      去和 AI 聊聊 →
                    </Link>
                  </div>
                ) : (
                  sessions.map((session) => (
                    <div key={session.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 group transition-colors">
                      <MessageCircle className="h-4 w-4 text-muted-foreground shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{session.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {session.message_count} 条消息 · {new Date(session.updated_at).toLocaleDateString('zh-CN')}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteSession(session.id)}
                        className="opacity-0 group-hover:opacity-100 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-all"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* 收藏列表 */}
            {activeTab === 'favorites' && (
              <div className="space-y-2">
                {favorites.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Star className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p>还没有收藏</p>
                    <Link href="/knowledge" className="text-primary text-sm mt-2 inline-block hover:underline">
                      去浏览知识库 →
                    </Link>
                  </div>
                ) : (
                  favorites.map((fav) => (
                    <div key={fav.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 group transition-colors">
                      <BookOpen className="h-4 w-4 text-muted-foreground shrink-0" />
                      <div className="flex-1 min-w-0">
                        <Link href={`/knowledge/${fav.knowledge_id}`} className="text-sm font-medium truncate block hover:text-primary">
                          {fav.knowledge_title}
                        </Link>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">{fav.knowledge_category}</Badge>
                          {fav.note && <span className="text-xs text-muted-foreground truncate">{fav.note}</span>}
                        </div>
                      </div>
                      <button
                        onClick={() => handleUnfavorite(fav.knowledge_id)}
                        className="opacity-0 group-hover:opacity-100 p-1.5 text-yellow-500 hover:text-yellow-600 hover:bg-yellow-50 rounded transition-all"
                      >
                        <Star className="h-4 w-4 fill-current" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
