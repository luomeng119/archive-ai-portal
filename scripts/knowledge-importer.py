#!/usr/bin/env python3
"""
档案知识库文档导入脚本
遍历 docs/16、标准规范、法规区/ 下所有文件，提取文字，生成结构化 JSON 知识库
"""

import os
import sys
import json
import re
import time
import hashlib
from datetime import datetime, timezone, timedelta
from pathlib import Path
from collections import Counter

# ── 配置 ──────────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent.parent
SOURCE_DIR = BASE_DIR / "docs" / "16、标准规范、法规区"
OUTPUT_DIR = BASE_DIR / "public" / "data"
KB_FILE = OUTPUT_DIR / "knowledge-base.json"
IDX_FILE = OUTPUT_DIR / "knowledge-index.json"

# 分类映射：子目录名 → 标准分类
CATEGORY_MAP = {
    "DA/T 相关标准规范": ("标准", "DA/T 标准"),
    "GB 相关标准": ("标准", "国家标准"),
    "其他类标准及管理办法": ("标准", "其他标准"),
    "相关管理规定": ("法规", "管理规定"),
    "通知和规范性文件": ("法规", "规范性文件"),
    "电子档案管理办法": ("电子档案", "电子档案管理"),
    "企 业 档 案 管 理 规 定": ("企业档管", "企业管理规定"),
    "9、档案业务场景库": ("业务场景", "业务场景库"),
    "我用AI学档案法": ("解读", "档案法学习"),
    "我用AI学实施条例": ("解读", "实施条例学习"),
    "AI复习《机关档案管理规定》13号令": ("解读", "机关档案规定学习"),
    "学习笔记-档案库房智能化建设规范（征求意见稿）": ("解读", "学习笔记"),
    "《档案馆建筑设计规范》JGJ25-2010 学习总结": ("解读", "学习总结"),
    "山西市县级档案馆评测": ("其他", "档案馆评测"),
    "山西省数字档案馆测评指标": ("其他", "测评指标"),
    "科技项目立项指南": ("其他", "立项指南"),
    "艺术档案管理办法": ("法规", "专门档案管理"),
    "档案相关管理制度-2024": ("法规", "管理制度汇编"),
    "DL-T1396-2014-水电建设项目文件收集与档案整理规范": ("标准", "行业标准"),
}

# 停用词（用于关键词提取）
STOP_WORDS = set([
    "的", "了", "在", "是", "我", "有", "和", "就", "不", "人", "都", "一", "一个",
    "上", "也", "很", "到", "说", "要", "去", "你", "会", "着", "没有", "看", "好",
    "自己", "这", "那", "他", "她", "它", "们", "什么", "这个", "那个", "与", "及",
    "或", "等", "为", "以", "对", "中", "其", "之", "于", "将", "可", "应", "但",
    "被", "把", "从", "而", "由", "则", "并", "如", "所", "能", "可以", "进行",
    "根据", "按照", "通过", "以下", "以上", "以及", "有关", "具有", "包括", "规定",
    "应当", "必须", "不得", "可以", "需要", "相关", "工作", "内容", "方式", "方法",
    "第", "条", "项", "章", "款", "号", "年", "月", "日", "元", "个", "次", "共",
])

CST = timezone(timedelta(hours=8))

# ── 统计 ──────────────────────────────────────────────
stats = {
    "total_files": 0,
    "success": 0,
    "failed": 0,
    "skipped": 0,
    "total_chars": 0,
    "by_type": Counter(),
    "by_category": Counter(),
    "errors": [],
}


def now_iso():
    return datetime.now(CST).strftime("%Y-%m-%dT%H:%M:%S+08:00")


def infer_category(subdir_name):
    """从子目录名推断分类"""
    # 先精确匹配
    if subdir_name in CATEGORY_MAP:
        return CATEGORY_MAP[subdir_name]
    
    # 模糊匹配
    name_lower = subdir_name.lower()
    if "da/t" in name_lower or "dat" in name_lower or "标准" in name_lower:
        return ("标准", subdir_name)
    if "gb" in name_lower or "国标" in name_lower:
        return ("标准", subdir_name)
    if "法规" in name_lower or "规定" in name_lower or "办法" in name_lower or "管理" in name_lower:
        return ("法规", subdir_name)
    if "电子档案" in name_lower:
        return ("电子档案", subdir_name)
    if "企业" in name_lower:
        return ("企业档管", subdir_name)
    if "业务场景" in name_lower:
        return ("业务场景", subdir_name)
    if "学习" in name_lower or "解读" in name_lower or "ai学" in name_lower or "ai复习" in name_lower or "笔记" in name_lower:
        return ("解读", subdir_name)
    
    return ("其他", subdir_name)


def extract_keywords(title, content, top_n=8):
    """简单关键词提取：基于词频（2字及以上）"""
    text = title + " " + (content[:500] if content else "")
    # 提取中文词汇（2-6字）
    words = re.findall(r'[\u4e00-\u9fff]{2,6}', text)
    filtered = [w for w in words if w not in STOP_WORDS and len(w) >= 2]
    word_counts = Counter(filtered)
    return [w for w, _ in word_counts.most_common(top_n)]


def extract_from_docx(filepath):
    """从 docx 文件提取文字"""
    from docx import Document
    doc = Document(str(filepath))
    paragraphs = []
    for para in doc.paragraphs:
        text = para.text.strip()
        if text:
            paragraphs.append(text)
    # 也提取表格中的文字
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                text = cell.text.strip()
                if text:
                    paragraphs.append(text)
    return "\n".join(paragraphs)


def extract_from_pdf(filepath):
    """从 PDF 文件提取文字，必要时使用 OCR"""
    import fitz  # PyMuPDF
    
    doc = fitz.open(str(filepath))
    full_text = []
    ocr_needed_pages = []
    
    for page_num in range(len(doc)):
        page = doc[page_num]
        text = page.get_text()
        
        clean_text = re.sub(r'\s+', ' ', text).strip()
        if len(clean_text) < 50:
            ocr_needed_pages.append(page_num)
        else:
            full_text.append(clean_text)
    
    doc.close()
    
    # 对文字不足的页面做 OCR
    if ocr_needed_pages:
        try:
            from rapidocr_onnxruntime import RapidOCR
            engine = RapidOCR()
            
            doc = fitz.open(str(filepath))
            for page_num in ocr_needed_pages:
                page = doc[page_num]
                # 渲染为图片
                mat = fitz.Matrix(2.0, 2.0)
                pix = page.get_pixmap(matrix=mat)
                img_bytes = pix.tobytes("png")
                
                result, _ = engine(img_bytes)
                if result and len(result) > 0:
                    ocr_text = "\n".join([line[1] for line in result])
                    full_text.append(ocr_text)
                    stats["ocr_pages"] = stats.get("ocr_pages", 0) + 1
            doc.close()
        except Exception as e:
            print(f"  ⚠️ OCR 失败 {filepath.name}: {e}")
    
    return "\n".join(full_text)


def extract_from_md(filepath):
    """从 Markdown 文件读取"""
    with open(filepath, 'r', encoding='utf-8', errors='ignore') as f:
        return f.read()


def extract_from_doc(filepath):
    """尝试处理 .doc 文件"""
    # 先尝试用 python-docx（有些 .doc 实际上是旧格式）
    try:
        return extract_from_docx(filepath)
    except:
        pass
    
    # 尝试 antiword
    try:
        import subprocess
        result = subprocess.run(
            ['antiword', str(filepath)],
            capture_output=True, text=True, timeout=30
        )
        if result.returncode == 0 and result.stdout.strip():
            return result.stdout.strip()
    except:
        pass
    
    # 尝试用 LibreOffice 转换
    try:
        import subprocess
        result = subprocess.run(
            ['libreoffice', '--headless', '--convert-to', 'txt:Text', '--outdir', '/tmp', str(filepath)],
            capture_output=True, text=True, timeout=60
        )
        txt_path = filepath.stem + '.txt'
        txt_full = Path('/tmp') / txt_path
        if txt_full.exists():
            text = txt_full.read_text(encoding='utf-8', errors='ignore')
            txt_full.unlink(missing_ok=True)
            return text
    except:
        pass
    
    raise ValueError(f"无法处理 .doc 文件: {filepath.name}")


def process_file(filepath, subdir_name):
    """处理单个文件，返回知识记录字典"""
    ext = filepath.suffix.lower()
    file_type_map = {
        '.docx': 'docx',
        '.doc': 'doc',
        '.pdf': 'pdf',
        '.md': 'md',
    }
    file_type = file_type_map.get(ext, ext.lstrip('.'))
    
    title = filepath.stem
    category, subcategory = infer_category(subdir_name)
    source_file = str(filepath.relative_to(BASE_DIR))
    
    # 根据类型选择提取器
    extractors = {
        '.docx': extract_from_docx,
        '.pdf': extract_from_pdf,
        '.md': extract_from_md,
        '.doc': extract_from_doc,
    }
    
    extractor = extractors.get(ext)
    if not extractor:
        raise ValueError(f"不支持的文件格式: {ext}")
    
    content = extractor(filepath)
    
    if not content or not content.strip():
        raise ValueError("提取内容为空")
    
    # 清洗内容
    content = content.strip()
    # 移除过多连续空行
    content = re.sub(r'\n{4,}', '\n\n\n', content)
    
    keywords = extract_keywords(title, content)
    
    # 生成 ID
    file_hash = hashlib.md5(source_file.encode()).hexdigest()[:8]
    record_id = f"kb_{file_hash}"
    
    return {
        "id": record_id,
        "title": title,
        "category": category,
        "subcategory": subcategory,
        "content": content,
        "source_file": source_file,
        "file_type": file_type,
        "char_count": len(content),
        "keywords": keywords,
        "created_at": now_iso(),
    }


def main():
    print("=" * 60)
    print("📚 档案知识库文档导入工具")
    print("=" * 60)
    print(f"📂 源目录: {SOURCE_DIR}")
    print(f"📂 输出目录: {OUTPUT_DIR}")
    print(f"⏰ 开始时间: {now_iso()}")
    print()
    
    if not SOURCE_DIR.exists():
        print(f"❌ 源目录不存在: {SOURCE_DIR}")
        sys.exit(1)
    
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    
    # 收集所有文件
    all_files = []
    supported_exts = {'.docx', '.doc', '.pdf', '.md'}
    
    for item in SOURCE_DIR.iterdir():
        if item.is_dir():
            subdir_name = item.name
            for f in item.rglob('*'):
                if f.is_file() and f.suffix.lower() in supported_exts:
                    all_files.append((f, subdir_name))
        elif item.is_file() and item.suffix.lower() in supported_exts:
            all_files.append((item, ""))
    
    stats["total_files"] = len(all_files)
    print(f"📊 发现 {len(all_files)} 个待处理文件")
    print()
    
    knowledge_base = []
    
    for idx, (filepath, subdir_name) in enumerate(all_files, 1):
        rel_path = str(filepath.relative_to(BASE_DIR))
        print(f"[{idx}/{len(all_files)}] 处理: {rel_path}", end=" ", flush=True)
        
        try:
            record = process_file(filepath, subdir_name)
            knowledge_base.append(record)
            stats["success"] += 1
            stats["total_chars"] += record["char_count"]
            stats["by_type"][record["file_type"]] += 1
            stats["by_category"][record["category"]] += 1
            
            preview = record["title"][:40]
            char_info = f"{record['char_count']}字符"
            print(f"✅ ({record['file_type']}, {char_info})")
            
        except Exception as e:
            stats["failed"] += 1
            error_msg = f"{rel_path}: {str(e)[:100]}"
            stats["errors"].append(error_msg)
            print(f"❌ {error_msg}")
    
    # 排序：按 ID 保证稳定顺序
    knowledge_base.sort(key=lambda x: x["id"])
    
    # 写入知识库 JSON
    kb_data = {
        "version": "1.0",
        "generated_at": now_iso(),
        "total_records": len(knowledge_base),
        "records": knowledge_base,
    }
    
    with open(KB_FILE, 'w', encoding='utf-8') as f:
        json.dump(kb_data, f, ensure_ascii=False, indent=2)
    
    # 生成索引文件
    category_stats = {}
    for cat, count in stats["by_category"].items():
        category_stats[cat] = count
    
    # 构建搜索索引（标题关键词）
    search_index = []
    for r in knowledge_base:
        search_index.append({
            "id": r["id"],
            "title": r["title"],
            "category": r["category"],
            "keywords": r["keywords"],
            "snippet": r["content"][:200].replace("\n", " "),
        })
    
    index_data = {
        "version": "1.0",
        "generated_at": now_iso(),
        "stats": {
            "total_records": len(knowledge_base),
            "total_chars": stats["total_chars"],
            "categories": category_stats,
            "by_type": dict(stats["by_type"]),
        },
        "search_index": search_index,
    }
    
    with open(IDX_FILE, 'w', encoding='utf-8') as f:
        json.dump(index_data, f, ensure_ascii=False, indent=2)
    
    # 输出报告
    print()
    print("=" * 60)
    print("📊 处理报告")
    print("=" * 60)
    print(f"  总文件数:   {stats['total_files']}")
    print(f"  ✅ 成功:     {stats['success']}")
    print(f"  ❌ 失败:     {stats['failed']}")
    print(f"  ⏭️  跳过:     {stats['skipped']}")
    print(f"  📝 总字数:   {stats['total_chars']:,}")
    print(f"  📁 输出文件:")
    print(f"      {KB_FILE} ({KB_FILE.stat().st_size / 1024:.1f} KB)")
    print(f"      {IDX_FILE} ({IDX_FILE.stat().st_size / 1024:.1f} KB)")
    print()
    print("  📂 按文件类型:")
    for t, c in stats["by_type"].most_common():
        print(f"      {t}: {c}")
    print()
    print("  📂 按分类:")
    for cat, c in sorted(category_stats.items(), key=lambda x: -x[1]):
        print(f"      {cat}: {c}")
    
    if stats["errors"]:
        print()
        print(f"  ⚠️  错误列表 ({len(stats['errors'])}):")
        for err in stats["errors"][:20]:
            print(f"      - {err}")
        if len(stats["errors"]) > 20:
            print(f"      ... 还有 {len(stats['errors']) - 20} 个错误")
    
    print()
    print("✅ 导入完成！")


if __name__ == "__main__":
    main()
