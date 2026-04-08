#!/usr/bin/env python3
"""AI问答修复验证 - 20题抽样测试"""
import json, time, urllib.request, sys

API = "http://localhost:30309/api/chat"

QUESTIONS = [
    "什么是档案法？主要内容包括哪些？",
    "电子档案和纸质档案有什么区别？",
    "机关档案管理规定的基本要求是什么？",
    "违反档案法应承担什么法律责任？",
    "档案信息化建设的要求是什么？",
    "DA/T 22档案文件整理规则的主要内容是什么？",
    "档案数字化扫描分辨率有什么要求？",
    "档案保管期限表如何编制？",
    "电子文件归档的时机和条件是什么？",
    "档案服务外包工作规范有哪些要点？",
    "档案整理的基本步骤是什么？",
    "档案鉴定工作的主要内容是什么？",
    "档案销毁的程序和要求是什么？",
    "档案编研工作的类型和方法？",
    "档案数字化的流程是什么？",
    "OCR技术在档案数字化中的应用？",
    "数字档案馆的功能架构包括哪些？",
    "请全面介绍我国档案法律法规体系",
    "档案工作如何更好地服务民生？",
    "用一句话概括档案工作的核心价值",
]

results = []
total_start = time.time()

for i, q in enumerate(QUESTIONS):
    try:
        start = time.time()
        data = json.dumps({"message": q}).encode()
        req = urllib.request.Request(API, data=data, headers={"Content-Type": "application/json"})
        resp = urllib.request.urlopen(req, timeout=60)
        elapsed = time.time() - start
        d = json.loads(resp.read())
        
        r = d.get("response", "")
        sources = d.get("sources", [])
        meta = d.get("metadata", {})
        
        has_struct = bool(r.count('##') + r.count('###') + r.count('**') + r.count('- '))
        has_source_ref = '【来源' in r or '参考来源' in r
        is_long = len(r) >= 300
        
        results.append({
            "idx": i+1, "q": q[:40], "chars": len(r),
            "sources": len(sources), "elapsed_ms": int(elapsed*1000),
            "struct": has_struct, "source_ref": has_source_ref,
            "long_enough": is_long,
            "score": sum([has_struct, has_source_ref, is_long, len(sources)>=3]),
        })
        tag = "✅" if is_long else "❌"
        tag += "✅" if has_struct else "  "
        tag += "✅" if has_source_ref else "  "
        print(f"[{i+1:2d}/20] {len(r):4d}字 | {len(sources)}源 | {int(elapsed*1000):5d}ms | {tag} | {q[:35]}")
    except Exception as e:
        print(f"[{i+1:2d}/20] ❌ ERROR: {e}")
        results.append({"idx": i+1, "error": str(e), "chars": 0})

total_time = time.time() - total_start
print(f"\n{'='*60}")
print(f"验证测试报告 — 20题 | 总耗时: {total_time:.1f}s")
print(f"{'='*60}")

ok = [r for r in results if not r.get("error")]
err = [r for r in results if r.get("error")]

if ok:
    avg_chars = sum(r["chars"] for r in ok) / len(ok)
    avg_elapsed = sum(r["elapsed_ms"] for r in ok) / len(ok)
    struct_count = sum(1 for r in ok if r.get("struct"))
    src_ref_count = sum(1 for r in ok if r.get("source_ref"))
    long_count = sum(1 for r in ok if r.get("long_enough"))
    
    print(f"\n成功率: {len(ok)}/20 ({100*len(ok)/20:.0f}%)")
    print(f"平均回复长度: {avg_chars:.0f} 字符 (修复前: 93)")
    print(f"平均响应时间: {avg_elapsed/1000:.1f}s")
    print(f"结构化排版: {struct_count}/{ok.__len__()} ({100*struct_count/len(ok):.0f}%)")
    print(f"来源引用融入正文: {src_ref_count}/{len(ok)} ({100*src_ref_count/len(ok):.0f}%)")
    print(f"回复>=300字符: {long_count}/{len(ok)} ({100*long_count/len(ok):.0f}%)")
    
    excellent = [r for r in ok if r.get("score",0) >= 3]
    good = [r for r in ok if 1 <= r.get("score",0) < 3]
    poor = [r for r in ok if r.get("score",0) < 1]
    print(f"\n质量分布:")
    print(f"  ⭐⭐⭐ 优秀(3-4分): {len(excellent)} 题")
    print(f"  ⭐⭐ 良好(1-2分):  {len(good)} 题")
    print(f"  ⭐ 需改进(0分):     {len(poor)} 题")

    print(f"\nTOP 3 最佳回答:")
    top3 = sorted(ok, key=lambda x: x["chars"], reverse=True)[:3]
    for r in top3:
        print(f"  #{r['idx']} {r['chars']}字 | {r['sources']}源 | {r['q']}")

if err:
    print(f"\n错误 ({len(err)} 题):")
    for r in err:
        print(f"  #{r['idx']}: {r['error']}")
