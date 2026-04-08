#!/usr/bin/env python3
"""知识库+AI输出质量打磨测试 — 覆盖各领域"""
import json, time, urllib.request, sys, re

API = "http://localhost:30309/api/chat"
STREAM_API = "http://localhost:30309/api/chat/stream"

TESTS = [
    # 基础法规（5题）
    ("法规-基础", "什么是档案法？"),
    ("法规-责任", "违反档案法要承担什么法律责任？"),
    ("法规-体系", "我国档案法律法规体系包括哪些？"),
    ("法规-利用", "档案开放利用有什么规定？"),
    ("法规-移交", "档案移交的期限和范围是什么？"),
    
    # 标准规范（5题）
    ("标准-DA/T22", "DA/T 22归档文件整理规则的主要内容是什么？"),
    ("标准-数字化", "档案数字化的技术规范有哪些要求？"),
    ("标准-保管", "档案保管期限如何确定？"),
    ("标准-鉴定", "档案价值鉴定的标准和方法？"),
    ("标准-安全", "档案信息安全保护的要求？"),
    
    # 业务操作（4题）
    ("业务-整理", "机关档案整理的基本流程是什么？"),
    ("业务-电子", "电子文件归档的操作步骤？"),
    ("业务-销毁", "档案销毁的程序和要求？"),
    ("业务-编研", "档案编研工作怎么做？"),
    
    # 信息化（3题）
    ("信息-系统", "档案管理信息系统应具备哪些功能？"),
    ("信息-OCR", "OCR技术在档案数字化中的应用？"),
    ("信息-数字馆", "数字档案馆建设的技术架构？"),
    
    # 边界测试（3题）
    ("边界-超长", "请详细说明从档案收集、整理、保管、鉴定、统计、利用到数字化、信息化全流程中每个环节的关键控制点、常见问题及解决方案，并结合实际案例分析。"),
    ("边界-模糊", "那个关于档案的东西怎么说来着"),  
    ("边界-跨域", "档案工作和图书馆工作有什么区别和联系？"),
]

results = []
total_start = time.time()

for i, (cat, q) in enumerate(TESTS):
    try:
        start = time.time()
        data = json.dumps({"message": q}).encode()
        req = urllib.request.Request(API, data=data, headers={"Content-Type": "application/json"})
        resp = urllib.request.urlopen(req, timeout=60)
        elapsed = time.time() - start
        d = json.loads(resp.read())
        
        r = d.get("response", "")
        sources = d.get("sources", [])
        
        # 质量指标
        has_headers = bool(re.findall(r'^#{1,3}\s', r, re.MULTILINE))
        has_bold = r.count('**') >= 2
        has_list = bool(re.search(r'[\-\*]\s', r))
        has_source_ref = '【来源' in r or '参考来源' in r
        has_conclusion = len(r) > 200
        
        # 问题检测
        issues = []
        if len(r) < 100: issues.append(f"过短({len(r)}字)")
        if '抱歉' in r and '问题' in r: issues.append("兜底回复")
        if not has_source_ref and sources: issues.append("有源未引用")
        if r.count('##') == 0 and len(r) > 300: issues.append("无结构化")
        
        score = sum([has_headers, has_bold, has_list, has_source_ref, has_conclusion])
        
        results.append({
            "idx": i+1, "cat": cat, "q": q[:35], "chars": len(r),
            "sources": len(sources), "elapsed_ms": int(elapsed*1000),
            "headers": has_headers, "bold": has_bold, "list": has_list,
            "source_ref": has_source_ref, "long_enough": has_conclusion,
            "issues": issues, "score": score,
        })
        
        tag = "✅" if score >= 4 else "⚠️" if score >= 2 else "❌"
        print(f"[{i+1:2d}/{len(TESTS)}] {cat:10s} | {len(r):4d}字 | {len(sources)}源 | {int(elapsed*1000):5d}ms | {tag}{score}/5 | {q[:30]}")
        if issues:
            print(f"         ⚠️ {'; '.join(issues)}")
    except Exception as e:
        print(f"[{i+1:2d}/{len(TESTS)}] {cat:10s} | ❌ ERROR: {e}")
        results.append({"idx": i+1, "cat": cat, "error": str(e), "chars": 0})

total_time = time.time() - total_start
ok = [r for r in results if not r.get("error")]

print(f"\n{'='*70}")
print(f"知识库+输出质量报告 — {len(ok)}/{len(TESTS)} 成功 | 总耗时: {total_time:.1f}s")
print(f"{'='*70}")

if ok:
    avg_chars = sum(r["chars"] for r in ok) / len(ok)
    avg_src = sum(r["sources"] for r in ok) / len(ok)
    headers_pct = sum(1 for r in ok if r.get("headers")) / len(ok) * 100
    bold_pct = sum(1 for r in ok if r.get("bold")) / len(ok) * 100
    list_pct = sum(1 for r in ok if r.get("list")) / len(ok) * 100
    src_ref_pct = sum(1 for r in ok if r.get("source_ref")) / len(ok) * 100
    
    print(f"\n📊 总体指标:")
    print(f"   平均回复长度:     {avg_chars:.0f} 字符")
    print(f"   平均来源数:       {avg_src:.1f} 条")
    print(f"   标题结构(##):     {headers_pct:.0f}% ({sum(1 for r in ok if r.get('headers'))}/{len(ok)})")
    print(f"   加粗(**):         {bold_pct:.0f}%")
    print(f"   列表(- ):         {list_pct:.0f}%")
    print(f"   来源引用融入正文: {src_ref_pct:.0f}%")
    
    # 按分类统计
    print(f"\n📂 分类表现:")
    by_cat = {}
    for r in ok:
        c = r["cat"]
        if c not in by_cat: by_cat[c] = []
        by_cat[c].append(r)
    for cat, items in sorted(by_cat.items()):
        avg_c = sum(x["chars"] for x in items) / len(items)
        avg_s = sum(x["score"] for x in items) / len(items)
        print(f"   {cat:12s} → 均{avg_c:.0f}字 | 均{avg_s:.1f}/5分 | {len(items)}题")
    
    # 问题汇总
    all_issues = []
    for r in ok:
        for issue in r.get("issues", []):
            all_issues.append(f"{r['cat']}: {issue}")
    
    if all_issues:
        print(f"\n⚠️  需优化的问题 ({len(all_issues)}项):")
        for issue in all_issues:
            print(f"   • {issue}")
    
    # TOP/BOTTOM
    print(f"\n🏆 最佳回答:")
    top3 = sorted(ok, key=lambda x: x["chars"], reverse=True)[:3]
    for r in top3:
        print(f"   #{r['idx']} [{r['cat']}] {r['chars']}字/{r['sources']}源 — {r['q']}")
    
    bottom = sorted(ok, key=lambda x: x["score"])[:3]
    if bottom[0]["score"] < 4:
        print(f"\n🔻 需改进:")
        for r in bottom:
            print(f"   #{r['idx']} [{r['cat']}] {r['score']}/5分/{r['chars']}字 — {'; '.join(r.get('issues',['无']))}")

err = [r for r in results if r.get("error")]
if err:
    print(f"\n❌ 错误 ({len(err)}):")
    for r in err:
        print(f"   #{r['idx']} {r.get('cat','?')}: {r['error']}")
