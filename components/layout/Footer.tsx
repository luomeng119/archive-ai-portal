import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-[#0c1929] text-white py-10 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Brand Section */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-6 mb-8 pb-8 border-b border-white/10">
          <div className="text-center md:text-left">
            <h3 className="text-xl font-bold text-cyan-400 mb-1">
              📚 档案AI共学社
            </h3>
            <p className="text-sm text-gray-400">
              档案领域的 AI 智能服务平台
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm text-gray-300">
            <span>📞</span>
            <a href="tel:18701608563" className="hover:text-cyan-400 transition-colors font-medium">
              18701608563
            </a>
          </div>
        </div>

        {/* Links Row */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-xs text-gray-500">
            © 2025 档案AI共学社. 版权所有.
          </p>
          <div className="flex gap-6 text-sm text-gray-400">
            <Link href="/contact" className="hover:text-cyan-400 transition-colors">
              联系我们
            </Link>
            <Link href="/privacy" className="hover:text-cyan-400 transition-colors">
              隐私政策
            </Link>
            <Link href="/about" className="hover:text-cyan-400 transition-colors">
              关于
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
