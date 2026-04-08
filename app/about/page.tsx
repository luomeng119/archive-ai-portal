'use client';

import { Bot, BookOpen, Lightbulb, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

const features = [
  {
    icon: Bot,
    title: 'AI智能问答',
    description: '基于DeepSeek大模型，提供专业的档案知识问答服务',
    color: 'text-purple-600',
    bgColor: 'bg-purple-100',
  },
  {
    icon: BookOpen,
    title: '知识库检索',
    description: '涵盖法规标准、业务知识、行业报告等多维度内容',
    color: 'text-blue-600',
    bgColor: 'bg-blue-100',
  },
  {
    icon: Lightbulb,
    title: '智能推荐',
    description: '根据用户查询意图，智能推荐相关知识内容',
    color: 'text-amber-600',
    bgColor: 'bg-amber-100',
  },
  {
    icon: Users,
    title: '数字人助手',
    description: '2.5D数字人形象，提供友好的交互体验',
    color: 'text-green-600',
    bgColor: 'bg-green-100',
  },
];

const stats = [
  { label: '知识条目', value: '14+' },
  { label: '覆盖领域', value: '4' },
  { label: 'AI模型', value: 'DeepSeek' },
  { label: '技术栈', value: 'Next.js' },
];

export default function AboutPage() {
  return (
    <div className="min-h-[calc(100vh-64px)] pb-16">
      {/* Hero Section */}
      <div className="bg-gradient-to-b from-primary/5 to-background px-4 py-16">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl font-bold text-primary mb-4">
            🤖 关于档案AI知识门户
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            为档案行业从业者打造的智能知识服务平台
          </p>
        </div>
      </div>

      {/* Mission Section */}
      <div className="max-w-4xl mx-auto px-4 py-12">
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="text-2xl">项目使命</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-muted-foreground">
            <p>
              档案AI知识门户旨在利用人工智能技术，为档案行业从业者提供便捷的知识查询和学习平台。
              通过整合档案法规、业务标准、行业报告等多维度知识资源，帮助用户快速获取所需信息。
            </p>
            <p>
              平台采用先进的RAG（检索增强生成）技术，结合DeepSeek大模型，
              能够准确理解用户问题并提供专业的回答，同时标注知识来源，确保信息的可靠性。
            </p>
          </CardContent>
        </Card>

        {/* Features Grid */}
        <h2 className="text-2xl font-bold mb-6">核心功能</h2>
        <div className="grid md:grid-cols-2 gap-6 mb-12">
          {features.map((feature) => (
            <Card key={feature.title} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className={`w-12 h-12 ${feature.bgColor} rounded-lg flex items-center justify-center mb-4`}>
                  <feature.icon className={`h-6 w-6 ${feature.color}`} />
                </div>
                <CardTitle>{feature.title}</CardTitle>
                <CardDescription>{feature.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>

        {/* Tech Stack */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="text-xl">技术架构</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { name: 'Next.js 14', desc: 'React框架' },
                { name: 'TypeScript', desc: '类型安全' },
                { name: 'Tailwind CSS', desc: '样式框架' },
                { name: 'shadcn/ui', desc: 'UI组件' },
                { name: 'LangGraph', desc: '工作流引擎' },
                { name: 'LlamaIndex', desc: 'RAG框架' },
                { name: 'DeepSeek', desc: 'AI模型' },
                { name: 'Docker', desc: '容器化部署' },
              ].map((tech) => (
                <div
                  key={tech.name}
                  className="p-3 bg-muted rounded-lg text-center"
                >
                  <div className="font-medium text-primary">{tech.name}</div>
                  <div className="text-xs text-muted-foreground">{tech.desc}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
          {stats.map((stat) => (
            <Card key={stat.label} className="text-center">
              <CardContent className="py-6">
                <div className="text-3xl font-bold text-primary mb-1">{stat.value}</div>
                <div className="text-sm text-muted-foreground">{stat.label}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Contact */}
        <Card>
          <CardHeader>
            <CardTitle>联系我们</CardTitle>
            <CardDescription>
              如有问题或建议，欢迎与我们联系
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              邮箱: contact@archive-ai.example.com
            </p>
            <p className="text-muted-foreground mt-2">
              版本: v1.0.0 | 更新时间: 2026年3月
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
