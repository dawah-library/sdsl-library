#!/usr/bin/env python3
"""يبني data/hadith/jawami.json (قسم «جوامع الكلم») من نص «الأربعون النووية مع زيادات ابن رجب» في المكتبة، بلا نموذج ذكاء اصطناعي.
كل عنصر: n الرقم، title العنوان (من الكتاب)، rawi الراوي، matn نص الحديث كما في الكتاب، tk العزو المختصر، fn هوامش التخريج، page صفحة الكتاب، src المصدر.
الاستعمال: python3 tools/jawami_build.py"""
import json, re, os
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
b = json.load(open(D + "/data/books/arbain.json")); pg = b["pages"]
U = ["", "الحادي", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع"]
O = {"الأول": 1, "الثاني": 2, "الثالث": 3, "الرابع": 4, "الخامس": 5, "السادس": 6, "السابع": 7, "الثامن": 8, "التاسع": 9, "العاشر": 10, "الحادي عشر": 11, "الثاني عشر": 12, "الثالث عشر": 13, "الرابع عشر": 14, "الخامس عشر": 15, "السادس عشر": 16, "السابع عشر": 17, "الثامن عشر": 18, "التاسع عشر": 19, "العشرون": 20, "الثلاثون": 30, "الأربعون": 40, "الخمسون": 50}
for t, n in (("العشرون", 20), ("الثلاثون", 30), ("الأربعون", 40)):
    for u in range(1, 10): O[U[u] + " و" + t] = n + u
sh = lambda s: s.replace("\u0651", "")
best = {}
for i, p in enumerate(pg):
    m = re.match(r"# الحديث ([^:\n\[]+?)\s*(?::\s*\[(.*?)\])?\s*\n", p)
    if not m: continue
    n = O.get(sh(m.group(1).strip()))
    if not n or p[m.end():].lstrip().startswith("- "): continue
    body = p[m.end():].strip(); main, fn = (body.split("\n____", 1) + [""])[:2] if "\n____" in body else (body, "")
    x = dict(n=n, title=(m.group(2) or "").strip(), main=re.sub(r"^[\s\)\(\d٠-٩]+(?=\u0639)", "", main.strip()).strip(), fn=fn.strip(), page=i + 1)
    if n not in best or len(x["main"]) > len(best[n]["main"]) and x["title"]: best[n] = x
out = []
for n in sorted(best):
    x = best[n]; mn = x["main"]
    r = re.match(r"\u0639\u064e?\u0646\u0652?\s*(.+?)\s*[\ufd40-\ufd43\ufdfa﵁﵂﵄﵃﵅]", mn.replace("\n", " "))
    rawi = r.group(1).strip() if r else ""
    rawi = re.split(r"[\s،:]+(?:قَالَ|قَالَتْ|قال|أَنَّ|أَنَّهُ|أنه|سَأَلْتُ|سَمِعْتُ|جَاءَ)(?=[\s:])", rawi)[0]
    rawi = re.split(r"\s+أ[\u064b-\u0652]*ن[\u064b-\u0652]*ه[\u064b-\u0652]*\s", rawi + " ")[0]
    rawi = re.sub(r"[\s،]*رَضِيَ عَنْهُ[\s،]*$|^[\u064b-\u0652\s]+|[\s:«\-]+$", "", rawi).strip()
    last = mn.rfind("»"); tail = mn[last + 1:].strip() if last > 0 else ""
    tk = re.sub(r"\s*\([\d٠-٩]+\)", "", tail.split("\n")[0]).strip(" .")
    if not tk:
        z = re.search(r"((?:رَوَاهُ|رواه|أَخْرَجَهُ|أخرجه|رويناه|رَوَيْنَاهُ)[^\n]*)", mn)
        tk = re.sub(r"\s*\([\d٠-٩]+\)", "", z.group(1)).strip(" .") if z else ""
    matn = mn[:last + 1].strip() if last > 0 else mn
    if len(tk) > 160:
        fl = [l for l in x["fn"].split("\n") if l.strip()]
        z = re.sub(r"^\([\d٠-٩]+\)\s*", "", fl[-1]).strip() if fl else ""
        tk = ("رواه " + z) if z else tk[:160] + "…"
    out.append({"n": n, "title": x["title"], "rawi": rawi, "matn": matn, "tk": tk, "fn": x["fn"], "page": x["page"], "src": "الأربعون النووية" if n <= 42 else "تتمة ابن رجب"})
json.dump(out, open(D + "/data/hadith/jawami.json", "w"), ensure_ascii=False, indent=1)
print(len(out), "حديثًا", "بلا عنوان:", [x["n"] for x in out if not x["title"]], "بلا راوٍ:", [x["n"] for x in out if not x["rawi"]], "بلا عزو:", [x["n"] for x in out if not x["tk"]])

# ===== الشرح من «جامع العلوم والحكم» لابن رجب: اقتباسات حرفية بصفحاتها، بلا نموذج ذكاء اصطناعي =====
J = json.load(open(D + "/data/books/jamiulum.json")); jp = J["pages"]; jpl = J["pl"]
tc = [e for e in J["toc"] if e["t"].startswith("الحديث ")]
ND = lambda x: re.sub(r"[\u064b-\u0652\u0670\u0640]", "", x)
def clean(p): return re.sub(r"\s*\(\^[\d٠-٩]+\)", "", p.split("\n____")[0])
JAM = re.compile(r"جوامع الكلم|أحد الأحاديث|الأحاديث التي يدور|يدور (?:الدين|الإسلام|عليه)|مدار (?:الإسلام|الدين)|ثلث (?:الإسلام|العلم|الدين)|نصف (?:الإسلام|الدين|العلم)|أصل (?:عظيم|من أصول)|قاعدة (?:عظيمة|كلية|جليلة|من قواعد)|حديث عظيم|من أجمع|كلمة جامعة|جمع (?:فيه|النبي)|ربع (?:الإسلام|الدين)|عليه مدار|جامع (?:لأحكام|لها|لكل)")
QW = re.compile(r"^(?:و|ف)?(?:قوله|قولُه)\b"); EXP = re.compile(r"أي\b|يعني|معناه|إشارة|المراد|المعنى|يدل|فيه")
for x in out:
    k = x["n"] - 1; a = tc[k]["p"] - 1; z = (tc[k + 1]["p"] - 1) if k + 1 < len(tc) else len(jp)
    jam, qw = [], []
    for i in range(a, z):
        for t in re.split(r"(?<=[\.؟!])\s+|\n", clean(jp[i])):
            t = t.strip(); nt = ND(t)
            if i < a + 12 and 40 <= len(t) <= 480 and JAM.search(nt) and not t.startswith("#"): jam.append({"t": t, "p": jpl[i]})
            if QW.match(nt) and 60 <= len(t) <= 420 and not t.endswith("؟") and "﴿" not in t[:40]: qw.append({"t": t, "p": jpl[i]})
    x["sb"] = (jam[:2] or qw[:1]); x["sd"] = qw[:8]; x["jp"] = a + 1; x["jr"] = [a + 1, z]
    x["jbook"] = "جامع العلوم والحكم لابن رجب"
json.dump(out, open(D + "/data/hadith/jawami.json", "w"), ensure_ascii=False, indent=1)
print("شرح موجز:", sum(1 for x in out if x["sb"]), "من", len(out), "| تفصيلي (≥3 فقرات):", sum(1 for x in out if len(x["sd"]) >= 3))
