import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "档案AI知识门户 - 档案AI共学社",
  description: "档案领域的AI智能服务平台，提供档案法规查询、标准规范解读、智能问答",
  keywords: ["档案", "AI", "知识门户", "档案管理", "标准规范", "智能问答", "档案AI共学社"],
  authors: [{ name: "档案AI共学社" }],
  openGraph: {
    title: "档案AI知识门户 - 档案AI共学社",
    description: "档案领域的AI智能服务平台，提供档案法规查询、标准规范解读、智能问答",
    url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:30309",
    siteName: "档案AI共学社",
    type: "website",
    locale: "zh_CN",
  },
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <head>
        <link
          rel="preconnect"
          href="https://fonts.googleapis.com"
        />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@300;400;500;600;700&family=Poppins:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 pt-16">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
