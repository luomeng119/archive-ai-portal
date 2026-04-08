/**
 * 档案标准规范数据导入脚本
 * Run: npx tsx scripts/seed-standards.ts
 * Or directly via: node -e "require('./scripts/seed-standards.js')"
 */

import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', 'data', 'knowledge.db');

const STANDARDS_DATA = [
  // 国标
  {
    stdNumber: 'GB/T 11821-2002',
    stdName: '照片档案管理规范',
    stdType: '国标',
    issueDate: new Date('2002-12-04'),
    effectiveDate: new Date('2003-05-01'),
    department: '国家档案局',
    contentSummary: '规定了照片档案的收集、整理、保管和利用等管理要求。适用于各级各类档案馆、机关、团体、企事业单位的照片档案管理。',
    isCurrent: true,
  },
  {
    stdNumber: 'GB/T 18894-2016',
    stdName: '电子文件归档与电子档案管理规范',
    stdType: '国标',
    issueDate: new Date('2016-08-29'),
    effectiveDate: new Date('2017-03-01'),
    department: '国家档案局',
    contentSummary: '规定了电子文件归档与电子档案管理的基本要求、方法和技术规范。适用于机关、团体、企事业单位在电子政务和业务活动中产生的电子文件的归档与电子档案管理。',
    isCurrent: true,
  },
  {
    stdNumber: 'GB/T 39336-2020',
    stdName: '档案服务外包工作规范',
    stdType: '国标',
    issueDate: new Date('2020-11-19'),
    effectiveDate: new Date('2021-06-01'),
    department: '国家档案局',
    contentSummary: '规定了档案服务外包工作中的服务提供方资质、服务内容、服务流程、质量要求、安全要求等。适用于档案馆、机关、团体、企事业单位的档案服务外包工作。',
    isCurrent: true,
  },
  {
    stdNumber: 'GB/T 17678.1-1999',
    stdName: 'CAD电子文件光盘存储、归档与档案管理要求 第一部分：电子文件归档与档案管理',
    stdType: '国标',
    issueDate: new Date('1999-02-26'),
    effectiveDate: new Date('1999-10-01'),
    department: '国家档案局',
    contentSummary: '规定了CAD电子文件光盘存储、归档与档案管理的基本要求。适用于CAD电子文件的光盘存储、归档与档案管理。',
    isCurrent: false,
    supersededBy: 'GB/T 18894-2016',
  },
  {
    stdNumber: 'GB/T 20163-2006',
    stdName: '中国档案机读目录格式',
    stdType: '国标',
    issueDate: new Date('2006-01-23'),
    effectiveDate: new Date('2006-05-01'),
    department: '国家档案局',
    contentSummary: '规定了中国档案机读目录的格式结构、字段设置和数据录入规则。适用于档案目录数据的计算机处理和交换。',
    isCurrent: true,
  },
  {
    stdNumber: 'GB/T 33854-2017',
    stdName: '基于云计算的电子档案管理服务规范',
    stdType: '国标',
    issueDate: new Date('2017-05-31'),
    effectiveDate: new Date('2017-12-01'),
    department: '国家档案局',
    contentSummary: '规定了基于云计算的电子档案管理服务的基本要求、服务模式、服务内容、服务质量评估等。适用于提供电子档案管理服务的云计算服务提供商。',
    isCurrent: true,
  },
  // 行业标准 DA/T
  {
    stdNumber: 'DA/T 1-2000',
    stdName: '档案工作基本术语',
    stdType: '行标',
    issueDate: new Date('2000-12-14'),
    effectiveDate: new Date('2001-01-01'),
    department: '国家档案局',
    contentSummary: '规定了档案工作的基本术语及其定义。包括档案、档案工作、档案管理、档案馆、档案人员等基本概念。适用于档案工作领域。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 22-2015',
    stdName: '归档文件整理规则',
    stdType: '行标',
    issueDate: new Date('2015-10-25'),
    effectiveDate: new Date('2016-06-01'),
    department: '国家档案局',
    contentSummary: '规定了归档文件的整理规则，包括装订、分类、排列、编号、编目等。适用于各级机关、团体、企事业单位的归档文件整理。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 13-2022',
    stdName: '档案分类标引规则',
    stdType: '行标',
    issueDate: new Date('2022-11-04'),
    effectiveDate: new Date('2023-04-01'),
    department: '国家档案局',
    contentSummary: '规定了档案分类标引的规则和方法，包括分类原则、分类方法、标引深度等。适用于档案的分类标引工作。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 18-2022',
    stdName: '档案著录规则',
    stdType: '行标',
    issueDate: new Date('2022-09-30'),
    effectiveDate: new Date('2023-01-01'),
    department: '国家档案局',
    contentSummary: '规定了档案著录的基本规则、格式和要求。适用于档案目录数据库的建立和档案著录工作。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 25-2022',
    stdName: '档案修补技术规范',
    stdType: '行标',
    issueDate: new Date('2022-09-30'),
    effectiveDate: new Date('2023-01-01'),
    department: '国家档案局',
    contentSummary: '规定了档案修补的基本要求、技术方法、质量要求等。适用于纸质档案的修补工作。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 28-2018',
    stdName: '建设项目档案管理规范',
    stdType: '行标',
    issueDate: new Date('2018-09-11'),
    effectiveDate: new Date('2019-01-01'),
    department: '国家档案局',
    contentSummary: '规定了建设项目档案管理的基本要求、各阶段档案管理要求、竣工档案编制要求等。适用于各类建设项目的档案管理。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 31-2017',
    stdName: '纸质档案数字化规范',
    stdType: '行标',
    issueDate: new Date('2017-08-31'),
    effectiveDate: new Date('2018-01-01'),
    department: '国家档案局',
    contentSummary: '规定了纸质档案数字化的工作流程、技术要求、成果质量要求等。适用于各级各类档案馆的纸质档案数字化工作。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 45-2021',
    stdName: '档案馆应急预案编制规范',
    stdType: '行标',
    issueDate: new Date('2021-07-06'),
    effectiveDate: new Date('2022-01-01'),
    department: '国家档案局',
    contentSummary: '规定了档案馆应急预案的编制原则、主要内容、编制程序等。适用于各级各类档案馆应急预案的编制。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 50-2014',
    stdName: '数码照片归档与管理规范',
    stdType: '行标',
    issueDate: new Date('2014-12-31'),
    effectiveDate: new Date('2015-06-01'),
    department: '国家档案局',
    contentSummary: '规定了数码照片的收集、整理、归档和管理要求。适用于机关、团体、企事业单位数码照片档案的管理。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 58-2014',
    stdName: '电子档案管理基本术语',
    stdType: '行标',
    issueDate: new Date('2014-12-31'),
    effectiveDate: new Date('2015-06-01'),
    department: '国家档案局',
    contentSummary: '规定了电子档案管理的基本术语及其定义。包括电子档案、电子文件、元数据、电子档案管理系统等基本概念。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 62-2017',
    stdName: '档案登记备份工作规范',
    stdType: '行标',
    issueDate: new Date('2017-08-31'),
    effectiveDate: new Date('2018-01-01'),
    department: '国家档案局',
    contentSummary: '规定了档案登记备份工作的基本原则、备份范围、备份方式、登记要求等。适用于各级档案馆的档案登记备份工作。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 63-2017',
    stdName: '档案开放利用审核规则',
    stdType: '行标',
    issueDate: new Date('2017-08-31'),
    effectiveDate: new Date('2018-01-01'),
    department: '国家档案局',
    contentSummary: '规定了档案开放利用审核的基本原则、审核内容、审核程序、审核要求等。适用于各级各类档案馆的档案开放审核工作。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 67-2019',
    stdName: '档案保护横式转换技术规范',
    stdType: '行标',
    issueDate: new Date('2019-05-24'),
    effectiveDate: new Date('2019-12-01'),
    department: '国家档案局',
    contentSummary: '规定了档案保护中横式转换的基本要求、技术方法、质量要求等。适用于档案保护中的横式转换工作。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 68.1-2020',
    stdName: '档案服务外包工作规范 第1部分：总则',
    stdType: '行标',
    issueDate: new Date('2020-11-19'),
    effectiveDate: new Date('2021-06-01'),
    department: '国家档案局',
    contentSummary: '规定了档案服务外包工作的通用要求，是档案服务外包标准的统领性标准。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 69-2018',
    stdName: '纸质档案捐赠、交换与征调工作规范',
    stdType: '行标',
    issueDate: new Date('2018-09-11'),
    effectiveDate: new Date('2019-01-01'),
    department: '国家档案局',
    contentSummary: '规定了纸质档案捐赠、交换与征调工作的基本原则、工作程序、质量要求等。',
    isCurrent: true,
  },
  {
    stdNumber: 'DA/T 71-2019',
    stdName: '档案虫霉防治一般规则',
    stdType: '行标',
    issueDate: new Date('2019-05-24'),
    effectiveDate: new Date('2019-12-01'),
    department: '国家档案局',
    contentSummary: '规定了档案虫霉防治的基本原则、一般方法和质量要求。适用于档案虫霉的预防和治理工作。',
    isCurrent: true,
  },
  // 部令/法规
  {
    stdNumber: '中华人民共和国档案法（2020修订）',
    stdName: '中华人民共和国档案法',
    stdType: '部令',
    issueDate: new Date('2020-06-20'),
    effectiveDate: new Date('2021-01-01'),
    department: '全国人大常委会',
    contentSummary: '是我国档案工作的基本法，规定了档案的范围、档案工作的原则、档案机构及其职责、档案的管理、档案的利用和公布、法律责任等。',
    isCurrent: true,
  },
  {
    stdNumber: '中华人民共和国档案法实施办法（2017修订）',
    stdName: '中华人民共和国档案法实施办法',
    stdType: '部令',
    issueDate: new Date('2017-03-01'),
    effectiveDate: new Date('2017-03-01'),
    department: '国务院',
    contentSummary: '是对《档案法》的具体实施细则，对档案法的规定进行了细化和补充。',
    isCurrent: true,
  },
  {
    stdNumber: '机关档案管理规定（国家档案局令第13号）',
    stdName: '机关档案管理规定',
    stdType: '部令',
    issueDate: new Date('2018-12-24'),
    effectiveDate: new Date('2019-01-01'),
    department: '国家档案局',
    contentSummary: '规定了各级机关档案工作的组织制度、管理要求、档案安全、档案信息化等。适用于各级机关的档案工作。',
    isCurrent: true,
  },
  {
    stdNumber: '档案行政处罚程序暂行规定',
    stdName: '档案行政处罚程序暂行规定',
    stdType: '部令',
    issueDate: new Date('1998-12-11'),
    effectiveDate: new Date('1998-12-11'),
    department: '国家档案局',
    contentSummary: '规定了档案行政处罚的管辖、程序、处罚决定、执行等。适用于档案行政处罚工作。',
    isCurrent: true,
  },
];

async function seed() {
  console.log('📦 开始导入标准规范数据...');
  console.log(`📂 数据库路径: ${DB_PATH}`);

  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');

  // 确保表存在
  db.exec(`
    CREATE TABLE IF NOT EXISTS standards (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      std_number      TEXT NOT NULL,
      std_name        TEXT NOT NULL,
      std_type        TEXT NOT NULL,
      issue_date      DATETIME,
      effective_date  DATETIME,
      department      TEXT,
      content_summary TEXT,
      full_text       TEXT,
      is_current      INTEGER DEFAULT 1,
      superseded_by   TEXT,
      created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 清空现有数据
  db.exec('DELETE FROM standards');
  console.log('🗑️ 已清空现有标准数据');

  // 插入数据
  const insert = db.prepare(`
    INSERT INTO standards (std_number, std_name, std_type, issue_date, effective_date, department, content_summary, is_current, superseded_by)
    VALUES (@stdNumber, @stdName, @stdType, @issueDate, @effectiveDate, @department, @contentSummary, @isCurrent, @supersededBy)
  `);

  const insertMany = db.transaction((items: typeof STANDARDS_DATA) => {
    for (const item of items) {
      insert.run({
        stdNumber: item.stdNumber,
        stdName: item.stdName,
        stdType: item.stdType,
        issueDate: item.issueDate ? item.issueDate.toISOString() : null,
        effectiveDate: item.effectiveDate ? item.effectiveDate.toISOString() : null,
        department: item.department,
        contentSummary: item.contentSummary,
        isCurrent: item.isCurrent ? 1 : 0,
        supersededBy: item.supersededBy || null,
      });
    }
  });

  insertMany(STANDARDS_DATA);

  const count = db.prepare('SELECT COUNT(*) as cnt FROM standards').get() as { cnt: number };
  console.log(`✅ 成功导入 ${count.cnt} 条标准规范`);
  console.log('\n类型分布:');
  const stats = db.prepare('SELECT std_type, COUNT(*) as cnt FROM standards GROUP BY std_type').all() as any[];
  for (const s of stats) {
    console.log(`  ${s.std_type}: ${s.cnt} 条`);
  }

  db.close();
}

seed().catch(console.error);
