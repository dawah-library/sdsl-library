// تحويل docs/pipelines-guide.md إلى Word منسق من اليمين إلى اليسار
const fs = require("fs");
const D = require("docx");
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
  AlignmentType, HeadingLevel, LevelFormat, Footer, PageNumber, TableOfContents } = D;

const [src, out] = process.argv.slice(2);
const lines = fs.readFileSync(src, "utf8").split("\n");
const FONT = "Arial", PAGE_W = 11906, MARG = 1134, TW = PAGE_W - 2 * MARG;
const ACC = "1F5C4A", LIGHT = "E8F1EE", ALT = "F7FAF9", CODE = "8A4B08";

function runs(text, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0, m;
  const push = (t, o) => t && out.push(new TextRun({ text: o.code ? "\u2066" + t + "\u2069" : t, font: FONT, rightToLeft: !o.code, size: base.size || 22, sizeComplexScript: base.size || 22,
    bold: !!(o.bold || base.bold), boldComplexScript: !!(o.bold || base.bold), color: o.color || base.color }));
  while ((m = re.exec(text))) {
    push(text.slice(last, m.index), {});
    const t = m[0];
    if (t.startsWith("**")) push(t.slice(2, -2), { bold: true });
    else push(t.slice(1, -1), { color: CODE, code: true });
    last = m.index + t.length;
  }
  push(text.slice(last), {});
  return out;
}
const P = (text, o = {}) => new Paragraph({ bidirectional: true, alignment: AlignmentType.RIGHT, spacing: { after: 100, line: 300 }, ...o.p, children: runs(text, o.r || {}) });

function table(rows) {
  const cells = rows.map(r => r.replace(/^\|/, "").replace(/\|\s*$/, "").split("|").map(c => c.trim()));
  const n = cells[0].length;
  // عرض الأعمدة بحسب طول النص
  const len = Array.from({ length: n }, (_, i) => Math.max(...cells.map(r => Math.min((r[i] || "").length, 160)), 6));
  const tot = len.reduce((a, b) => a + b, 0);
  let w = len.map(l => Math.max(1100, Math.round(TW * l / tot)));
  const s = w.reduce((a, b) => a + b, 0); w = w.map(x => Math.round(x * TW / s)); w[n - 1] += TW - w.reduce((a, b) => a + b, 0);
  const border = { style: BorderStyle.SINGLE, size: 4, color: "B7CCC4" };
  const borders = { top: border, bottom: border, left: border, right: border };
  return new Table({
    width: { size: TW, type: WidthType.DXA }, columnWidths: w, visuallyRightToLeft: true,
    rows: cells.map((r, ri) => new TableRow({
      tableHeader: ri === 0, cantSplit: true,
      children: r.map((c, ci) => new TableCell({
        width: { size: w[ci], type: WidthType.DXA }, borders,
        margins: { top: 60, bottom: 60, left: 100, right: 100 },
        shading: ri === 0 ? { type: ShadingType.CLEAR, fill: ACC, color: "auto" } : (ri % 2 === 0 ? { type: ShadingType.CLEAR, fill: ALT, color: "auto" } : undefined),
        children: [new Paragraph({ bidirectional: true, alignment: AlignmentType.RIGHT, spacing: { after: 0, line: 276 },
          children: runs(c, ri === 0 ? { bold: true, color: "FFFFFF", size: 20 } : { size: 20 }) })],
      })),
    })),
  });
}

const kids = [];
let i = 0, numId = 0;
// صفحة العنوان
kids.push(new Paragraph({ spacing: { before: 2400 }, children: [] }));
kids.push(P("الدليل الشامل لموقع مكتبة الدعوة السلفية الرقمية", { p: { alignment: AlignmentType.CENTER, spacing: { after: 300 } }, r: { size: 48, bold: true, color: ACC } }));
kids.push(P("التعريف والقصة، والخريطة والأقسام، والمنصات والحسابات، والتشغيل الآلي والبشري", { p: { alignment: AlignmentType.CENTER, spacing: { after: 600 } }, r: { size: 30, color: "444444" } }));
kids.push(P("الإصدار الثالث: لأي فريق برمجة أو إدارة جديد", { p: { alignment: AlignmentType.CENTER, spacing: { after: 1200 } }, r: { size: 26, color: "444444" } }));
kids.push(P("١٣ ديسمبر ٢٠٢٦", { p: { alignment: AlignmentType.CENTER }, r: { size: 24, color: "666666" } }));
kids.push(new Paragraph({ pageBreakBefore: true, bidirectional: true, children: runs("المحتويات", { size: 32, bold: true, color: ACC }) }));
kids.push(new TableOfContents("المحتويات", { hyperlink: true, headingStyleRange: "1-3" }));

let first = true;
while (i < lines.length) {
  const L = lines[i];
  if (/^# /.test(L)) { i++; continue; } // العنوان في صفحة الغلاف
  if (/^---\s*$/.test(L) || !L.trim()) { i++; continue; }
  let m;
  if ((m = L.match(/^(#{2,4}) (.*)/))) {
    const lv = m[1].length;
    const h = [null, null, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][lv];
    kids.push(new Paragraph({ heading: h, bidirectional: true, alignment: AlignmentType.RIGHT,
      pageBreakBefore: lv === 2, children: runs(m[2].replace(/\*\*/g, ""), { size: [0, 0, 34, 28, 24][lv], bold: true, color: ACC }) }));
    if (lv === 2 && first) first = false;
    i++; continue;
  }
  if (/^>/.test(L)) {
    const t = L.replace(/^>\s?/, "");
    if (t.trim()) kids.push(new Paragraph({ bidirectional: true, alignment: AlignmentType.RIGHT, spacing: { after: 80, line: 300 },
      shading: { type: ShadingType.CLEAR, fill: LIGHT, color: "auto" }, border: { right: { style: BorderStyle.SINGLE, size: 18, color: ACC, space: 6 } },
      children: runs(t, { color: "333333" }) }));
    i++; continue;
  }
  if (/^\|/.test(L)) {
    const rows = [];
    while (i < lines.length && /^\|/.test(lines[i])) { if (!/^\|[\s\-:|]+\|\s*$/.test(lines[i])) rows.push(lines[i]); i++; }
    kids.push(table(rows)); kids.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
    continue;
  }
  if ((m = L.match(/^(\s*)- (.*)/))) {
    kids.push(new Paragraph({ bidirectional: true, alignment: AlignmentType.RIGHT, numbering: { reference: "bul", level: m[1].length ? 1 : 0 },
      spacing: { after: 60, line: 300 }, children: runs(m[2]) }));
    i++; continue;
  }
  if ((m = L.match(/^(\d+)\. (.*)/))) {
    if (m[1] === "1") numId++;
    kids.push(new Paragraph({ bidirectional: true, alignment: AlignmentType.RIGHT, numbering: { reference: "num", level: 0, instance: numId },
      spacing: { after: 60, line: 300 }, children: runs(m[2]) }));
    i++; continue;
  }
  kids.push(P(L.trim()));
  i++;
}

const hd = (size) => ({ run: { font: FONT, size, bold: true, color: ACC }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true } });
const doc = new Document({
  creator: "مكتبة الدعوة", title: "دليل خطوط العمل الآلية",
  styles: {
    default: { document: { run: { font: FONT, size: 22 }, paragraph: { bidirectional: true } },
      heading1: hd(34), heading2: hd(28), heading3: hd(24) },
  },
  numbering: { config: [
    { reference: "bul", levels: [
      { level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.RIGHT, style: { paragraph: { indent: { right: 500, hanging: 260 } } } },
      { level: 1, format: LevelFormat.BULLET, text: "◦", alignment: AlignmentType.RIGHT, style: { paragraph: { indent: { right: 1000, hanging: 260 } } } }] },
    { reference: "num", levels: [
      { level: 0, format: LevelFormat.ARABIC_ABJAD === undefined ? LevelFormat.DECIMAL : LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.RIGHT, style: { paragraph: { indent: { right: 500, hanging: 300 } } } }] },
  ] },
  features: { updateFields: true },
  sections: [{
    properties: { page: { size: { width: PAGE_W, height: 16838 }, margin: { top: MARG, bottom: MARG, left: MARG, right: MARG } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18, color: "666666" })] })] }) },
    children: kids,
  }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(out, b); console.log("ok", out); });
