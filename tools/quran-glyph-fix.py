#!/usr/bin/env python3
"""إصلاح حتمي (بلا Gemini) لآيات مشوَّهة برموز خط المصحف (ڄ ڃ ک گ…) في النصوص الآلية.
القاعدة: [رموز غير عربية…] ثم عزو [السورة: رقم] أو [السورة: ١٦، ١٧] ← ﴿نص الآية من data/quran/quran.json﴾ ثم العزو كما هو.
لا يستبدل إلا إذا حُلّ العزو إلى سورة وآيات موجودة، وعدد كلمات الآية معقول. كتب الشيخ ياسر برهامي مستثناة (قرار المالك).
الاستعمال: quran-glyph-fix.py [--apply] [--book ID]؛ يسجّل كل تغيير في qgfix داخل الكتاب."""
import json, os, re, sys, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "data")
JUNKC = "\u0679-\u06d3\ue000-\uf8ff\ufb50-\ufdff"
RUN = re.compile(r"[\[(﴿]\s*((?:[%s]|[\u064b-\u065f\u0670\u06d6-\u06ed\s])*[%s](?:[%s]|[\u064b-\u065f\u0670\u06d6-\u06ed\s])*)\s*[\])﴾]" % (JUNKC, JUNKC, JUNKC))
DIA = re.compile("[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]")
AR = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")
def nz(s):
    s = DIA.sub("", s or ""); s = re.sub("[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه"); return re.sub(r"\s+", " ", s).strip()
Q = json.load(open(os.path.join(D, "quran", "quran.json"), encoding="utf-8"))["suras"]
NAMES = {}
for s in Q:
    n = re.sub(r"^سوره\s+", "", nz(s["name"])); NAMES[n] = s["n"]; NAMES[re.sub(r"^ال", "", n)] = s["n"]
for k, v in {"الاسراء": 17, "بني اسرائيل": 17, "المؤمن": 40, "غافر": 40, "فصلت": 41, "التوبه": 9, "براءه": 9, "الدهر": 76}.items(): NAMES.setdefault(k, v)
CITE = re.compile(r"^\s*([\[(])\s*(?:سورة\s+|سوره\s+)?([ء-يً-ْ ]{2,22}?)\s*:\s*(?:الآية|الاية|الآيات|الايات|آية|اية)?\s*([\d٠-٩۰-۹]{1,3}(?:\s*(?:[-–—،,]|و)\s*[\d٠-٩۰-۹]{1,3})*)\s*([\])])")
def verses(book_pages):
    pass
def fix_page(pg):
    out, last, n, log = [], 0, 0, []
    for m in RUN.finditer(pg):
        c = CITE.match(pg[m.end():])
        if not c: continue
        sn = NAMES.get(nz(c.group(2))) or NAMES.get(re.sub(r"^ال", "", nz(c.group(2))))
        if not sn: continue
        nums = [int(x) for x in re.findall(r"\d+", c.group(3).translate(AR))]
        if len(nums) == 2 and re.search(r"[-–—]", c.group(3)) and nums[1] > nums[0]: nums = list(range(nums[0], nums[1] + 1))
        ay = Q[sn - 1]["ayat"]
        if not nums or any(a < 1 or a > len(ay) for a in nums) or len(nums) > 8: continue
        txt = " ".join(ay[a - 1] for a in nums)
        # تحقق عمق: عدد الرموز المشوهة يقارب عدد كلمات الآية (الرموز حرف لكل كلمة تقريبًا)
        gl = len(re.findall(r"[%s]" % JUNKC, m.group(1)))
        w = len(txt.split())
        if gl < max(2, w // 3): continue
        out.append(pg[last:m.start()]); out.append("﴿" + txt + "﴾"); last = m.end(); n += 1; log.append([sn, nums[0], nums[-1]])
    out.append(pg[last:])
    return "".join(out), n, log
def main():
    apply = "--apply" in sys.argv; only = sys.argv[sys.argv.index("--book") + 1] if "--book" in sys.argv else None
    cat = json.load(open(os.path.join(D, "catalog.json"), encoding="utf-8"))
    skip = {b["id"] for b in cat["books"] if b.get("authorId") == "a2" or b.get("burhami")}
    tot = pgs = bks = 0; per = {}
    for f in sorted(glob.glob(os.path.join(D, "books", "*.json"))):
        bid = os.path.basename(f)[:-5]
        if bid in skip or (only and bid != only): continue
        try: d = json.load(open(f, encoding="utf-8"))
        except Exception: continue
        pages = d.get("pages") or []; ch = 0; lg = []
        for i, p in enumerate(pages):
            if not p or not RUN.search(p): continue
            np_, n, log = fix_page(p)
            if n:
                ch += n; pgs += 1; lg.append({"p": i + 1, "n": n, "v": log})
                if apply: pages[i] = np_
        if ch:
            bks += 1; tot += ch; per[bid] = ch
            if apply:
                d["pages"] = pages; d["qgfix"] = (d.get("qgfix") or []) + lg
                json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(json.dumps({"verses": tot, "pages": pgs, "books": bks, "top": sorted(per.items(), key=lambda x: -x[1])[:8]}, ensure_ascii=False))
main()
