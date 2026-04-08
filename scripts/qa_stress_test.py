#!/usr/bin/env python3
"""AI 档案问答系统 — 200 道题压力测试（10轮×20题）"""

import requests
import time
import json
import re
from datetime import datetime

API_URL = "http://localhost:30309/api/chat"
TIMEOUT = 30
INTERVAL = 1

# ========== 200 道测试题 ==========
QUESTIONS = [
    # 第1轮：基础法规类 (1-20)
    "什么是档案法？主要内容包括哪些？",
    "档案法的立法目的是什么？",
    "档案工作应该遵循什么原则？",
    "什么是电子档案？和纸质档案有什么区别？",
    "电子档案的法律效力如何？",
    "机关档案管理的基本要求是什么？",
    "企业档案管理规定的主要内容有哪些？",
    "城市社区档案管理办法适用于哪些范围？",
    "档案馆的职责是什么？",
    "档案开放利用有什么规定？",
    "档案信息化建设的要求是什么？",
    "违反档案法应承担什么法律责任？",
    "档案保密管理有什么规定？",
    "档案鉴定工作的主要内容是什么？",
    "档案销毁的程序和要求是什么？",
    "档案移交有什么规定？",
    "档案馆建筑有什么标准要求？",
    "档案库房温湿度标准是多少？",
    "数字档案馆建设评价标准包括哪些方面？",
    "档案安全管理的核心要求是什么？",

    # 第2轮：标准规范类 (21-40)
    "DA/T 22-2015 档案文件整理规则的主要内容是什么？",
    "DA/T 31-2017 档案数字化规范有哪些要求？",
    "档案著录规则 DA/T 18 的核心内容是什么？",
    "档案分类方案如何制定？",
    "档案保管期限表如何编制？",
    "文件材料归档范围是什么？",
    "档号编制规则是什么？",
    "全宗号如何设置和管理？",
    "档案目录数据规范有哪些？",
    "电子文件归档与电子档案管理规范是什么？",
    "PDF/A 格式在档案中的应用要求？",
    "OFD 版式文件在电子档案中的应用？",
    "档案元数据方案的核心要素？",
    "档案数字化扫描分辨率要求？",
    "档案数字化图像质量要求？",
    "电子档案存储格式要求？",
    "电子档案备份策略？",
    "档案管理系统功能要求？",
    "数字档案室建设指南要点？",
    "档案服务外包工作规范？",

    # 第3轮：业务操作类 (41-60)
    "如何进行档案收集工作？",
    "档案整理的基本步骤是什么？",
    "档案分类的方法有哪些？",
    "档案排列的原则是什么？",
    "档案编号的规则是什么？",
    "档案编目工作怎么做？",
    "档案检索的方法有哪些？",
    "档案统计的内容包括什么？",
    "档案鉴定的程序和方法？",
    "档案销毁如何组织实施？",
    "档案移交的手续和流程？",
    "档案借阅利用的管理规定？",
    "档案复制摘录的规定？",
    "档案展览利用的形式？",
    "档案编研工作的类型和方法？",
    "档案参考资料怎么编写？",
    "大事记如何编写？",
    "组织沿革怎么编写？",
    "基础数字汇编怎么做？",
    "档案专题研究报告怎么写？",

    # 第4轮：信息化/数字化类 (61-80)
    "档案数字化的流程是什么？",
    "档案扫描设备如何选择？",
    "OCR技术在档案数字化中的应用？",
    "档案数据库设计要注意什么？",
    "档案管理系统选型要点？",
    "电子文件捕获有哪些方式？",
    "电子文件归档的时机和条件？",
    "电子档案长期保存的策略？",
    "云计算在档案管理中的应用？",
    "区块链技术在档案中的运用？",
    "人工智能在档案中的应用前景？",
    "数字档案馆的功能架构？",
    "数字档案室的建设步骤？",
    "档案网站建设要注意什么？",
    "档案信息安全防护措施？",
    "档案数据备份与恢复？",
    "档案信息系统运维管理？",
    "档案信息化标准体系？",
    "智慧档案馆的概念和特征？",
    "档案数字化转型路径？",

    # 第5轮：专项业务类 (81-100)
    "科技档案管理有什么特点？",
    "会计档案管理有什么特殊要求？",
    "人事档案管理的规定是什么？",
    "照片档案怎么管理？",
    "音频视频档案管理规范？",
    "实物档案怎么整理？",
    "地方志和档案的关系？",
    "家谱档案的价值和管理？",
    "口述历史档案采集方法？",
    "项目档案管理（如水利工程）？",
    "精准扶贫档案归档范围？",
    "疫情档案怎么管理？",
    "重大活动档案管理？",
    "城建档案管理规定？",
    "不动产登记档案？",
    "环保档案管理？",
    "医疗档案管理？",
    "教学档案管理？",
    "科研档案管理？",
    "知识产权档案？",

    # 第6轮：解读/复习笔记类 (101-120)
    "机关档案管理规定第十三条令的总则部分讲了什么？",
    "机关档案管理规定的机构和人员要求？",
    "机关档案管理规定的基础设施要求？",
    "机关档案管理规定的信息化建设要求？",
    "电子档案管理办法第八条关于网络安全的要求？",
    "电子档案管理办法第十条关于单位职责的规定？",
    "企业档案管理规定的总则内容？",
    "档案法实施条例中档案利用和公布的规定？",
    "档案库房智能化建设规范的适用范围？",
    "综合档案馆业务建设评价办法中的档案资料排列要求？",
    "数字档案馆达标测评指标中的接收要求？",
    "数字档案馆达标测评指标中的利用要求？",
    "档案服务外包工作规范的制定背景？",
    "水利工程建设项目档案验收评分标准？",
    "档案库房空气质量检测技术规范？",
    "档案缩微品保管规范？",
    "陕西省数字档案室建设评价办法？",
    "国家档案局关于电子文件归档工作的通知？",
    "城市社区档案管理办法的具体条款？",
    "新版档案法的修订亮点？",

    # 第7轮：场景应用类 (121-140)
    "单位新来一名档案员，需要培训哪些基础知识？",
    "年底档案归档工作怎么组织？",
    "档案馆搬迁需要注意什么？",
    "档案突发灾害应急预案怎么制定？",
    "档案工作年度考核指标有哪些？",
    "档案达标升级验收怎么准备？",
    "档案数字化项目招标技术要求怎么写？",
    "档案服务外包怎么选择供应商？",
    "档案管理系统上线前要做什么准备？",
    "档案信息安全事件怎么处置？",
    "档案开放审核流程是什么？",
    "公民查阅档案需要什么手续？",
    "跨馆档案查询怎么实现？",
    "档案展览策划和组织方法？",
    "档案文化产品开发路径？",
    "档案微信公众号运营要点？",
    "档案短视频制作注意事项？",
    "档案知识竞赛题目设计？",
    "档案培训课程开发？",
    "档案工作十四五规划要点？",

    # 第8轮：细节/冷门知识类 (141-160)
    "档案装订用什么材料和线？",
    "档案盒的规格尺寸标准？",
    "档案柜架的排列要求？",
    "档案标签怎么粘贴？",
    "档案章怎么盖？",
    "案卷封面填写规范？",
    "卷内目录怎么编制？",
    "备考表怎么填写？",
    "档案移出清单格式？",
    "档案销毁清册格式？",
    "档案借阅登记簿格式？",
    "档案利用效果登记表？",
    "全宗卷怎么编制？",
    "指南怎么编写？",
    "档号章的使用规范？",
    "档案修复的基本方法？",
    "档案防虫防霉措施？",
    "档案防火防盗措施？",
    "档案库房照明要求？",
    "档案搬运注意事项？",

    # 第9轮：对比/分析类 (161-180)
    "文书档案和科技档案的区别？",
    "永久保管和定期保管的划分原则？",
    "综合档案馆和专业档案馆的区别？",
    "电子档案和纸质档案的优缺点比较？",
    "传统档案管理和现代档案管理的差异？",
    "档案室和档案馆的区别？",
    "归档和移交的区别？",
    "鉴定和销毁的关系？",
    "编目和著录的区别？",
    "目录和索引的区别？",
    "全宗和案卷的关系？",
    "原件和副本的法律效力？",
    "开放和控制使用的界限？",
    "档案保护和档案开发的平衡？",
    "集中统一管理和分级负责的关系？",
    "国家综合档案馆和部门档案馆的分工？",
    "档案行政管理部门和档案馆的关系？",
    "文件生命周期理论和档案管理？",
    "来源原则和全宗理论？",
    "档案价值鉴定的标准和方法？",

    # 第10轮：综合/挑战类 (181-200)
    "请全面介绍我国档案法律法规体系",
    "档案工作者需要具备哪些职业素养？",
    "当前档案工作面临的主要挑战是什么？",
    "档案工作如何更好地服务民生？",
    "档案工作如何支撑数字政府建设？",
    "档案文化建设的意义和途径？",
    "档案工作创新发展的方向？",
    "国外档案管理经验对我国的启示？",
    "档案工作未来五年的发展趋势？",
    "如果让你设计一个理想化的档案管理系统，你会怎么做？",
    "档案工作中最常见的错误有哪些？",
    "如何提高档案工作的效率和质量？",
    "档案工作如何实现标准化规范化？",
    "档案工作如何融入单位的整体管理？",
    "档案工作如何应对大数据时代的挑战？",
    "档案工作如何服务于决策支持？",
    "档案工作如何支持企业合规管理？",
    "档案工作在文化建设中的作用？",
    "档案工作如何助力智慧城市建设？",
    "用一句话概括档案工作的核心价值",
]

ROUND_NAMES = [
    "基础法规类", "标准规范类", "业务操作类", "信息化/数字化类", "专项业务类",
    "解读/复习笔记类", "场景应用类", "细节/冷门知识类", "对比/分析类", "综合/挑战类"
]


def evaluate_formatting(text):
    """评估排版质量，返回 (等级, 分数)"""
    if not text:
        return ("差", 0)
    
    score = 0
    # 检测分点列表（数字序号、项目符号等）
    has_numbered_list = bool(re.search(r'\d+[\.、．]\s', text))
    has_bullet_list = bool(re.search(r'[•·\-\*]\s', text))
    has_markdown_list = bool(re.search(r'^[\s]*[-*] ', text, re.MULTILINE))
    # 检测分段
    paragraphs = [p.strip() for p in text.split('\n') if p.strip()]
    has_paragraphs = len(paragraphs) >= 3
    # 检测表格
    has_table = '|' in text and text.count('|') >= 4
    # 检测标题
    has_heading = bool(re.search(r'^#{1,3}\s', text, re.MULTILINE))
    # 检测加粗
    has_bold = '**' in text or '__' in text
    
    if has_numbered_list or has_markdown_list:
        score += 3
    if has_bullet_list:
        score += 2
    if has_paragraphs:
        score += 2
    if has_table:
        score += 3
    if has_heading:
        score += 2
    if has_bold:
        score += 1
    
    if score >= 8:
        return ("优秀", score)
    elif score >= 5:
        return ("良好", score)
    elif score >= 2:
        return ("一般", score)
    else:
        return ("差", score)


def extract_reply(response_data):
    """从响应中提取回复文本"""
    if isinstance(response_data, dict):
        # 尝试常见字段
        for key in ['reply', 'answer', 'content', 'message', 'response', 'text', 'data']:
            if key in response_data and isinstance(response_data[key], str):
                return response_data[key]
        # 尝试嵌套
        for v in response_data.values():
            if isinstance(v, str) and len(v) > 20:
                return v
            if isinstance(v, dict):
                sub = extract_reply(v)
                if sub:
                    return sub
    elif isinstance(response_data, str):
        return response_data
    return ""


def run_test():
    results = []
    total = len(QUESTIONS)
    
    print(f"{'='*70}")
    print(f"  AI 档案问答系统压力测试 — {total} 道题")
    print(f"  API: {API_URL}")
    print(f"  开始时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"{'='*70}\n")
    
    for i, question in enumerate(QUESTIONS):
        round_num = i // 20 + 1
        q_num = i + 1
        
        try:
            start = time.time()
            resp = requests.post(
                API_URL,
                json={"message": question},
                timeout=TIMEOUT,
                headers={"Content-Type": "application/json"}
            )
            elapsed = time.time() - start
            
            status_code = resp.status_code
            
            try:
                data = resp.json()
            except:
                data = {"raw": resp.text[:500]}
            
            reply_text = extract_reply(data)
            
            # 判断是否有参考来源
            has_source = bool(reply_text and (
                '参考来源' in reply_text or 
                '参考资料' in reply_text or
                '来源' in reply_text or
                '引用' in reply_text or
                '文献' in reply_text
            ))
            
            # 排版评估
            fmt_level, fmt_score = evaluate_formatting(reply_text)
            
            # 准确性初步判断
            if not reply_text:
                accuracy = "空回复"
            elif status_code != 200:
                accuracy = f"HTTP错误({status_code})"
            elif len(reply_text) < 10:
                accuracy = "回复过短"
            else:
                accuracy = "正常"
            
            result = {
                "q_num": q_num,
                "round": round_num,
                "round_name": ROUND_NAMES[round_num - 1],
                "question": question,
                "status_code": status_code,
                "time_elapsed": round(elapsed, 3),
                "reply_length": len(reply_text),
                "has_source": has_source,
                "fmt_level": fmt_level,
                "fmt_score": fmt_score,
                "accuracy": accuracy,
                "reply_preview": reply_text[:150] if reply_text else "",
            }
            
            status_icon = "✅" if status_code == 200 and reply_text else "❌"
            print(f"[{q_num:>3}/200] R{round_num} | {status_icon} | "
                  f"{elapsed:.2f}s | {len(reply_text):>5}字 | {fmt_level} | {accuracy}")
            
        except requests.exceptions.Timeout:
            result = {
                "q_num": q_num, "round": round_num,
                "round_name": ROUND_NAMES[round_num - 1],
                "question": question,
                "status_code": 0, "time_elapsed": TIMEOUT,
                "reply_length": 0, "has_source": False,
                "fmt_level": "差", "fmt_score": 0,
                "accuracy": "超时", "reply_preview": "",
            }
            print(f"[{q_num:>3}/200] R{round_num} | ⏱️ 超时 ({TIMEOUT}s)")
            
        except Exception as e:
            result = {
                "q_num": q_num, "round": round_num,
                "round_name": ROUND_NAMES[round_num - 1],
                "question": question,
                "status_code": 0, "time_elapsed": 0,
                "reply_length": 0, "has_source": False,
                "fmt_level": "差", "fmt_score": 0,
                "accuracy": f"异常:{str(e)[:50]}", "reply_preview": "",
            }
            print(f"[{q_num:>3}/200] R{round_num} | 💥 异常: {str(e)[:60]}")
        
        results.append(result)
        
        # 间隔
        if i < total - 1:
            time.sleep(INTERVAL)
    
    print(f"\n{'='*70}")
    print(f"  测试完成！共 {total} 道题")
    print(f"  结束时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"{'='*70}")
    
    return results


def generate_report(results):
    """生成 Markdown 报告"""
    total = len(results)
    
    # 基本统计
    success = sum(1 for r in results if r['status_code'] == 200 and r['reply_length'] > 0)
    errors = [r for r in results if r['accuracy'] not in ('正常',)]
    avg_time = sum(r['time_elapsed'] for r in results) / total if total > 0 else 0
    avg_len = sum(r['reply_length'] for r in results) / total if total > 0 else 0
    source_count = sum(1 for r in results if r['has_source'])
    
    # 排版分布
    fmt_dist = {}
    for r in results:
        lvl = r['fmt_level']
        fmt_dist[lvl] = fmt_dist.get(lvl, 0) + 1
    
    # 每轮统计
    round_stats = []
    for rnd in range(1, 11):
        rnd_results = [r for r in results if r['round'] == rnd]
        n = len(rnd_results)
        rnd_success = sum(1 for r in rnd_results if r['accuracy'] == '正常')
        rnd_avg_time = sum(r['time_elapsed'] for r in rnd_results) / n if n > 0 else 0
        rnd_avg_len = sum(r['reply_length'] for r in rnd_results) / n if n > 0 else 0
        rnd_source = sum(1 for r in rnd_results if r['has_source'])
        round_stats.append({
            "round": rnd,
            "name": ROUND_NAMES[rnd - 1],
            "total": n,
            "success": rnd_success,
            "rate": f"{rnd_success/n*100:.1f}%",
            "avg_time": round(rnd_avg_time, 2),
            "avg_len": round(rnd_avg_len),
            "source": rnd_source,
        })
    
    # Top 10 最佳回答（按长度×格式分数排序）
    scored = [(r, r['reply_length'] * (r['fmt_score'] + 1)) for r in results if r['reply_length'] > 0]
    scored.sort(key=lambda x: x[1], reverse=True)
    top10_best = scored[:10]
    
    # Top 10 最差回答
    sorted_by_len = sorted(results, key=lambda r: (r['reply_length'], -r['status_code']))
    top10_worst = sorted_by_len[:10]
    
    lines = []
    lines.append("# AI 档案问答系统 — 200 道题压力测试报告\n")
    lines.append(f"> 测试时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    lines.append(f"> API 地址: `{API_URL}`")
    lines.append(f"> 超时设置: {TIMEOUT}s | 请求间隔: {INTERVAL}s\n")
    
    # 一、总体统计
    lines.append("---\n## 一、总体统计\n")
    lines.append(f"| 指标 | 数值 |")
    lines.append(f"|------|------|")
    lines.append(f"| 总题数 | **{total}** |")
    lines.append(f"| 成功回答 | **{success}** |")
    lines.append(f"| 成功率 | **{success/total*100:.1f}%** |")
    lines.append(f"| 平均响应时间 | **{avg_time:.2f}s** |")
    lines.append(f"| 平均回复长度 | **{avg_len:.0f} 字符** |")
    lines.append(f"| 含参考来源 | **{source_count}** ({source_count/total*100:.1f}%) |")
    lines.append(f"| 错误/异常 | **{len(errors)}** |\n")
    
    # 二、每轮统计
    lines.append("## 二、各轮次统计\n")
    lines.append("| 轮次 | 类别 | 总题数 | 成功数 | 成功率 | 平均耗时(s) | 平均字数 | 含来源 |")
    lines.append("|------|------|--------|--------|--------|-------------|---------|-------|")
    for rs in round_stats:
        lines.append(f"| 第{rs['round']}轮 | {rs['name']} | {rs['total']} | {rs['success']} | {rs['rate']} | {rs['avg_time']} | {rs['avg_len']} | {rs['source']} |")
    lines.append("")
    
    # 三、排版质量分布
    lines.append("## 三、排版质量分布\n")
    lines.append("| 等级 | 数量 | 占比 | 说明 |")
    lines.append("|------|------|------|------|")
    for level in ["优秀", "良好", "一般", "差"]:
        cnt = fmt_dist.get(level, 0)
        desc = {"优秀": "有分段+列表+标题/表格", "良好": "有列表或分段", 
                "一般": "少量结构", "差": "无结构化排版"}.get(level, "")
        lines.append(f"| **{level}** | {cnt} | {cnt/total*100:.1f}% | {desc} |")
    lines.append("")
    
    # 四、Top 10 最佳回答
    lines.append("## 四、Top 10 最佳回答（按质量排序）\n")
    lines.append("| 排名 | 编号 | 轮次 | 字数 | 排版 | 耗时 | 问题 |")
    lines.append("|------|------|------|------|------|------|------|")
    for idx, (r, score) in enumerate(top10_best, 1):
        q_short = r['question'][:30] + "..." if len(r['question']) > 30 else r['question']
        lines.append(f"| **{idx}** | #{r['q_num']} | 第{r['round']}轮 | {r['reply_length']} | {r['fmt_level']} | {r['time_elapsed']}s | {q_short} |")
    lines.append("")
    
    # 五、Top 10 最差回答
    lines.append("## 五、Top 10 最差回答\n")
    lines.append("| 排名 | 编号 | 轮次 | 字数 | 状态 | 问题 | 回复预览 |")
    lines.append("|------|------|------|------|------|------|----------|")
    for idx, r in enumerate(top10_worst, 1):
        q_short = r['question'][:25] + "..." if len(r['question']) > 25 else r['question']
        preview = r['reply_preview'][:40] if r['reply_preview'] else "(空)"
        lines.append(f"| **{idx}** | #{r['q_num']} | 第{r['round']}轮 | {r['reply_length']} | {r['accuracy']} | {q_short} | {preview} |")
    lines.append("")
    
    # 六、错误列表
    if errors:
        lines.append("## 六、错误/异常列表\n")
        lines.append("| 编号 | 轮次 | HTTP状态 | 耗时 | 错误类型 | 问题 |")
        lines.append("|------|------|----------|------|----------|------|")
        for r in errors:
            q_short = r['question'][:30] + "..." if len(r['question']) > 30 else r['question']
            lines.append(f"| #{r['q_num']} | 第{r['round']}轮 | {r['status_code'] or '-'} | {r['time_elapsed']}s | {r['accuracy']} | {q_short} |")
        lines.append("")
    else:
        lines.append("## 六、错误/异常列表\n")
        lines.append("> 🎉 全部 200 道题均无错误！\n")
    
    # 七、详细数据
    lines.append("## 七、全部测试数据明细\n")
    lines.append("| 编号 | 轮次 | 状态码 | 耗时(s) | 字数 | 排版 | 来源 | 准确性 |")
    lines.append("|------|------|--------|---------|------|------|------|--------|")
    for r in results:
        src = "✅" if r['has_source'] else "❌"
        lines.append(f"| #{r['q_num']:>3} | R{r['round']} | {r['status_code']} | {r['time_elapsed']} | {r['reply_length']} | {r['fmt_level']} | {src} | {r['accuracy']} |")
    lines.append("")
    
    # 八、改进建议
    lines.append("## 八、改进建议\n")
    
    suggestions = []
    if success / total < 0.95:
        suggestions.append(f"1. **提高成功率** — 当前成功率 {success/total*100:.1f}%，需排查失败原因（超时/报错/空回复）")
    if avg_time > 15:
        suggestions.append(f"2. **优化响应速度** — 平均响应 {avg_time:.1f}s，建议优化 RAG 检索效率或模型推理速度")
    if source_count / total < 0.5:
        suggestions.append(f"3. **增加参考来源** — 仅 {source_count/total*100:.1f}% 的回答包含来源引用，建议强制附加来源信息")
    if fmt_dist.get('差', 0) / total > 0.3:
        suggestions.append(f"4. **改善输出排版** — {fmt_dist.get('差',0)} 道题排版评级为「差」，建议优化 prompt 引导结构化输出")
    if fmt_dist.get('优秀', 0) / total < 0.2:
        suggestions.append(f"5. **提升结构化程度** — 仅 {fmt_dist.get('优秀',0)/total*100:.1f}% 达到优秀，建议在 system prompt 中要求分点作答")
    
    slow_responses = [r for r in results if r['time_elapsed'] > 20]
    if slow_responses:
        suggestions.append(f"6. **关注慢查询** — 有 {len(slow_responses)} 道题响应超过 20s，可能存在性能瓶颈")
    
    short_replies = [r for r in results if 0 < r['reply_length'] < 50]
    if short_replies:
        suggestions.append(f"7. **避免过短回复** — 有 {len(short_replies)} 道题回复少于 50 字，可能未有效利用知识库")
    
    if not suggestions:
        suggestions = [
            "1. 整体表现良好，可继续优化响应速度",
            "2. 建议定期更新知识库内容以保证时效性",
            "3. 可考虑增加多轮对话能力测试",
            "4. 建议添加并发压力测试场景",
        ]
    
    for s in suggestions:
        lines.append(f"- {s}")
    lines.append("")
    
    report = "\n".join(lines)
    return report


if __name__ == "__main__":
    import os
    
    # 运行测试
    results = run_test()
    
    # 生成报告
    report = generate_report(results)
    
    # 输出目录
    output_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs", "test-results")
    os.makedirs(output_dir, exist_ok=True)
    
    output_path = os.path.join(output_dir, "qa-stress-test-report.md")
    with open(output_path, 'w', encoding='utf-8') as f:
        f.write(report)
    
    print(f"\n📄 报告已保存到: {output_path}")
    
    # 打印摘要
    total = len(results)
    success = sum(1 for r in results if r['accuracy'] == 'normal')
    print(f"\n{'='*50}")
    print(f"  📊 测试摘要")
    print(f"{'='*50}")
    print(f"  总题数:   {total}")
    print(f"  成功率:   {sum(1 for r in results if r['status_code']==200 and r['reply_length']>0)/total*100:.1f}%")
    print(f"  平均耗时: {sum(r['time_elapsed'] for r in results)/total:.2f}s")
    print(f"  平均字数: {sum(r['reply_length'] for r in results)/total:.0f}")
