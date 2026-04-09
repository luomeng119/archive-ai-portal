#!/usr/bin/env python3
"""批量提取PDF正文，更新到knowledge表和standards表"""
import sqlite3
import fitz  # PyMuPDF
import os
import re
import sys
from pathlib import Path

DB_PATH = "/home/lm-3/lm-project/archive-ai-portal/data/knowledge.db"
DOCS_DIR = Path("/home/lm-3/lm-project/archive-ai-portal/docs/16、标准规范、法规区")

def extract_pdf_text(filepath, max_chars=200000):
    """提取PDF正文"""
    try:
        doc = fitz.open(str(filepath))
        text = ""
        for page in doc:
            text += page.get_text()
            if len(text) > max_chars:
                text = text[:max_chars]
                break
        doc.close()
        # 清理
        text = re.sub(r'\n{3,}', '\n\n', text)
        text = text.strip()
        return text if len(text) > 50 else ""
    except Exception as e:
        return ""

def extract_docx_text(filepath):
    """尝试提取docx（如有python-docx）"""
    try:
        from docx import Document
        doc = Document(str(filepath))
        return "\n".join(p.text for p in doc.paragraphs).strip()
    except:
        return ""

def match_knowledge(title_stem, db):
    """在knowledge表中匹配（按标题模糊匹配）"""
    # 提取编号
    num_match = re.search(r'(DA/T\s*[\d.]+[-—]\d{4}|GB/T\s*[\d.]+[-—]\d{4}|GB/Z\s*[\d.]+[-—]\d{4})', title_stem, re.IGNORECASE)
    if num_match:
        num = num_match.group(1).replace(' ', '').upper()
        rows = db.execute("SELECT id, title, length(content) as clen FROM knowledge WHERE title LIKE ? OR title LIKE ?", 
                         (f'%{num}%', f'%{num.replace("/","/").replace(" ","")}%')).fetchall()
        if rows:
            # 返回正文最短的（可能是需要填充的）
            rows.sort(key=lambda r: r[2])
            return rows[0]
    
    # 按标题关键词匹配
    keywords = re.sub(r'[^\u4e00-\u9fff]', '', title_stem)[:10]
    if len(keywords) >= 4:
        rows = db.execute("SELECT id, title, length(content) as clen FROM knowledge WHERE title LIKE ? ORDER BY clen LIMIT 5", 
                         (f'%{keywords}%',)).fetchall()
        if rows:
            rows.sort(key=lambda r: r[2])
            return rows[0]
    return None

def match_standard(title_stem, db):
    """在standards表中匹配"""
    num_match = re.search(r'((?:GB|GB\/T|GB\/Z|DA\/T)\s*[\d.]+[-—]\d{4})', title_stem, re.IGNORECASE)
    if num_match:
        num = num_match.group(1).replace(' ', '').upper()
        rows = db.execute("SELECT id, std_number, length(full_text) as ftlen FROM standards WHERE std_number LIKE ?", 
                         (f'%{num}%',)).fetchall()
        if rows:
            return rows[0]
    return None

def main():
    db = sqlite3.connect(DB_PATH)
    db.create_function("length", 1, lambda x: len(x) if x else 0)
    
    # 收集所有PDF/DOCX文件
    files = []
    for root, dirs, filenames in os.walk(DOCS_DIR):
        if '官方下载' in root:
            continue
        for f in filenames:
            if f.lower().endswith(('.pdf', '.docx', '.doc')):
                files.append(os.path.join(root, f))
    
    print(f"本地文件总数: {len(files)}")
    
    updated_knowledge = 0
    updated_standards = 0
    no_match = 0
    
    for i, fpath in enumerate(files):
        fname = os.path.basename(fpath)
        stem = os.path.splitext(fname)[0]
        
        # 提取正文
        if fname.lower().endswith('.pdf'):
            text = extract_pdf_text(fpath)
        else:
            text = extract_docx_text(fpath)
        
        if not text:
            continue
        
        # 匹配knowledge表（正文<500字的可能是需要补充的）
        km = match_knowledge(stem, db)
        if km:
            kid, ktitle, kclen = km
            if kclen < 500:  # 只有标题，需要补充正文
                db.execute("UPDATE knowledge SET content = ? WHERE id = ?", (text, kid))
                updated_knowledge += 1
                if updated_knowledge <= 20:
                    print(f"  ✅ knowledge#{kid} {ktitle[:30]}... {kclen}→{len(text)}字")
        
        # 匹配standards表
        std = match_standard(stem, db)
        if std:
            sid, snum, sftlen = std
            if sftlen < 500:
                db.execute("UPDATE standards SET full_text = ?, content_summary = ? WHERE id = ?", 
                          (text, text[:500], sid))
                updated_standards += 1
                if updated_standards <= 20:
                    print(f"  ✅ standards#{sid} {snum} {sftlen}→{len(text)}字")
    
    db.commit()
    
    print(f"\n=== 结果 ===")
    print(f"knowledge更新: {updated_knowledge}")
    print(f"standards更新: {updated_standards}")
    
    # 统计剩余空正文
    k_empty = db.execute("SELECT count(*) FROM knowledge WHERE length(content) < 100").fetchone()[0]
    s_empty = db.execute("SELECT count(*) FROM standards WHERE length(full_text) < 100").fetchone()[0]
    print(f"knowledge仍缺正文: {k_empty}")
    print(f"standards仍缺正文: {s_empty}")
    
    db.close()

if __name__ == "__main__":
    main()
