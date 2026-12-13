// تحويل docs/pipelines-guide.md إلى Word منسق للعربية (من اليمين إلى اليسار).
// الاستعمال: node tools/md2docx.js docs/pipelines-guide.md docs/pipelines-guide.docx
// يدعم: العناوين (## و### و####)، والفقرات، والقوائم النقطية والمرقمة، والاقتباس (>)، والجداول، و**الغامق** و`الرمز`.
// المحاذاة منطقية (start = اليمين في الفقرة العربية، both = ضبط الطرفين)، فيعرضها Word وLibreOffice وGoogle Docs صحيحة.
const fs = require("fs");
const D = require("docx");
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
  AlignmentType, HeadingLevel, LevelFormat, Footer, PageNumber, TableOfContents, VerticalAlign } = D;

const [src, out] = process.argv.slice(2);
const lines = fs.readFileSync(src, "utf8").split("\n");

// الطباعة: خط عربي متاح في Word على ويندوز وماك والهاتف، بأحجام واضحة (القيم بأنصاف النقاط)
const FONT = "Arial", CODEF = "Consolas";
const SZ = { body: 28, table: 24, small: 22, h1: 40, h2: 32, h3: 28, title: 60, sub: 34 };
const LINE = 360;                       // تباعد الأسطر ١٫٥
const PAGE_W = 11906, PAGE_H = 16838, MARG = 1247, TW = PAGE_W - 2 * MARG;   // A4 بهوامش ٢٫٢ سم
const ACC = "1F5C4A", LIGHT = "EAF3EF", ALT = "F6FAF8", CODE = "7A3E00", GRID = "AFC7BE";
const LANG = { value: "ar-EG", bidirectional: "ar-EG" };

function runs(text, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0, m;
  const size = base.size || SZ.body;
  const push = (t, o) => {
    if (!t) return;
    if (o.code) {   // الرمز اللاتيني (مسار، ملف، أمر): يُعزل باتجاه يسار-يمين حتى لا ينقلب داخل السطر العربي
      out.push(new TextRun({ text: "⁦" + t + "⁩", font: CODEF, size: size - 2, color: base.color === "FFFFFF" ? "FFFFFF" : CODE, rightToLeft: false }));
      return;
    }
    out.push(new TextRun({ text: t, font: FONT, rightToLeft: true, language: LANG, size, sizeComplexScript: size,
      bold: !!(o.bold || base.bold), boldComplexScript: !!(o.bold || base.bold), color: base.color }));
  };
  while ((m = re.exec(text))) {
    push(text.slice(last, m.index), {});
    const t = m[0];
    if (t.startsWith("**")) push(t.slice(2, -2), { bold: true });
    else push(t.slice(1, -1), { code: true });
    last = m.index + t.length;
  }
  push(text.slice(last), {});
  return out;
}
const para = (text, o = {}) => new Paragraph({ bidirectional: true, alignment: AlignmentType.BOTH,
  spacing: { after: 140, line: LINE }, ...o.p, children: runs(text, o.r || {}) });

function table(rows) {
  const cells = rows.map(r => r.replace(/^\|/, "").replace(/\|\s*$/, "").split("|").map(c => c.trim()));
  const n = cells[0].length;
  const small = /آخر تشغيل|متى تعمل/.test(cells[0].join(" ")) || n >= 5;   // جدول الملحق الكبير بخط أصغر قليلًا
  const fs_ = small ? SZ.small : SZ.table;
  // عرض الأعمدة بحسب طول النص، مع حد أدنى مقروء
  const len = Array.from({ length: n }, (_, i) => Math.max(...cells.map(r => Math.min((r[i] || "").length, 140)), 8));
  const tot = len.reduce((a, b) => a + b, 0);
  let w = len.map(l => Math.max(1300, Math.round(TW * l / tot)));
  const s = w.reduce((a, b) => a + b, 0); w = w.map(x => Math.round(x * TW / s)); w[n - 1] += TW - w.reduce((a, b) => a + b, 0);
  const border = { style: BorderStyle.SINGLE, size: 4, color: GRID };
  const borders = { top: border, bottom: border, left: border, right: border };
  return new Table({
    width: { size: TW, type: WidthType.DXA }, columnWidths: w, visuallyRightToLeft: true,
    rows: cells.map((r, ri) => new TableRow({
      tableHeader: ri === 0, cantSplit: true,
      children: r.map((c, ci) => new TableCell({
        width: { size: w[ci], type: WidthType.DXA }, borders, verticalAlign: VerticalAlign.CENTER,
        margins: { top: 90, bottom: 90, left: 120, right: 120 },
        shading: ri === 0 ? { type: ShadingType.CLEAR, fill: ACC, color: "auto" } : (ri % 2 === 0 ? { type: ShadingType.CLEAR, fill: ALT, color: "auto" } : undefined),
        children: [new Paragraph({ bidirectional: true, alignment: AlignmentType.START, spacing: { after: 0, line: 300 },
          children: runs(c, ri === 0 ? { bold: true, color: "FFFFFF", size: fs_ } : { size: fs_, bold: ci === 0 && n <= 4 ? false : false }) })],
      })),
    })),
  });
}

const kids = [];
let i = 0, numId = 0;
// صفحة الغلاف
const center = (text, size, color, after, bold) => new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER,
  spacing: { after, line: 420 }, children: runs(text, { size, color, bold }) });
kids.push(new Paragraph({ spacing: { before: 2600 }, children: [] }));
kids.push(center("الدليل الشامل لموقع مكتبة الدعوة السلفية الرقمية", SZ.title, ACC, 400, true));
kids.push(center("التعريف والقصة، والخريطة والأقسام، والمنصات والحسابات، والتشغيل الآلي والبشري", SZ.sub, "333333", 900));
kids.push(center("الإصدار الثالث: لأي فريق برمجة أو إدارة جديد", 30, "444444", 1400));
kids.push(center("١٣ ديسمبر ٢٠٢٦", 30, "555555", 0));
kids.push(new Paragraph({ pageBreakBefore: true, bidirectional: true, alignment: AlignmentType.START, spacing: { after: 240 },
  children: runs("المحتويات", { size: SZ.h1, bold: true, color: ACC }) }));
kids.push(new TableOfContents("المحتويات", { hyperlink: true, headingStyleRange: "1-3" }));

while (i < lines.length) {
  const L = lines[i];
  if (/^# /.test(L)) { i++; continue; }                 // العنوان في صفحة الغلاف
  if (/^---\s*$/.test(L) || !L.trim()) { i++; continue; }
  let m;
  if ((m = L.match(/^(#{2,4}) (.*)/))) {
    const lv = m[1].length;
    const h = { 2: HeadingLevel.HEADING_1, 3: HeadingLevel.HEADING_2, 4: HeadingLevel.HEADING_3 }[lv];
    const size = { 2: SZ.h1, 3: SZ.h2, 4: SZ.h3 }[lv];
    kids.push(new Paragraph({ heading: h, bidirectional: true, alignment: AlignmentType.START, pageBreakBefore: lv === 2,
      border: lv === 2 ? { bottom: { style: BorderStyle.SINGLE, size: 12, color: ACC, space: 6 } } : undefined,
      children: runs(m[2].replace(/\*\*/g, ""), { size, bold: true, color: ACC }) }));
    i++; continue;
  }
  if (/^>/.test(L)) {
    const t = L.replace(/^>\s?/, "");
    if (t.trim()) kids.push(new Paragraph({ bidirectional: true, alignment: AlignmentType.BOTH, spacing: { after: 100, line: LINE },
      indent: { start: 200, end: 200 },
      shading: { type: ShadingType.CLEAR, fill: LIGHT, color: "auto" },
      border: { right: { style: BorderStyle.SINGLE, size: 24, color: ACC, space: 8 } },
      children: runs(t, { color: "222222" }) }));
    i++; continue;
  }
  if (/^\|/.test(L)) {
    const rows = [];
    while (i < lines.length && /^\|/.test(lines[i])) { if (!/^\|[\s\-:|]+\|\s*$/.test(lines[i])) rows.push(lines[i]); i++; }
    kids.push(table(rows)); kids.push(new Paragraph({ spacing: { after: 200 }, children: [] }));
    continue;
  }
  if ((m = L.match(/^(\s*)- (.*)/))) {
    kids.push(new Paragraph({ bidirectional: true, alignment: AlignmentType.BOTH, numbering: { reference: "bul", level: m[1].length ? 1 : 0 },
      spacing: { after: 80, line: LINE }, children: runs(m[2]) }));
    i++; continue;
  }
  if ((m = L.match(/^(\d+)\. (.*)/))) {
    if (m[1] === "1") numId++;
    kids.push(new Paragraph({ bidirectional: true, alignment: AlignmentType.BOTH, numbering: { reference: "num", level: 0, instance: numId },
      spacing: { after: 80, line: LINE }, children: runs(m[2]) }));
    i++; continue;
  }
  kids.push(para(L.trim()));
  i++;
}

const hd = (size, before) => ({ run: { font: FONT, size, bold: true, color: ACC },
  paragraph: { spacing: { before, after: 160, line: 360 }, keepNext: true, keepLines: true } });
const lvl = (level, text, start) => ({ level, format: LevelFormat.BULLET, text, alignment: AlignmentType.START,
  style: { paragraph: { indent: { start, hanging: 360 } }, run: { font: FONT, size: SZ.body } } });
const doc = new Document({
  creator: "مكتبة الدعوة", title: "الدليل الشامل لموقع مكتبة الدعوة السلفية الرقمية",
  styles: {
    default: {
      document: { run: { font: FONT, size: SZ.body, sizeComplexScript: SZ.body, language: LANG }, paragraph: { bidirectional: true } },
      heading1: hd(SZ.h1, 120), heading2: hd(SZ.h2, 320), heading3: hd(SZ.h3, 240),
    },
  },
  numbering: { config: [
    { reference: "bul", levels: [lvl(0, "●", 540), lvl(1, "○", 1080)] },
    { reference: "num", levels: [{ level: 0, format: LevelFormat.HINDI_NUMBERS || LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.START,
      style: { paragraph: { indent: { start: 600, hanging: 420 } }, run: { font: FONT, size: SZ.body } } }] },
  ] },
  features: { updateFields: true },
  sections: [{
    properties: { page: { size: { width: PAGE_W, height: PAGE_H }, margin: { top: MARG, bottom: MARG, left: MARG, right: MARG } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 22, color: "555555" })] })] }) },
    children: kids,
  }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(out, b); console.log("ok", out); });
