#!/usr/bin/env python3
"""إسناد مقيس لدروس «شرح فقه السنة» إلى مجلدات وأبواب طبعة فقه السنة (توجيه 56748236/56749740).

الطبعة المعتمدة كنص أساس: vols/fiqhsunna-v01..v03.json (ثلاثة مجلدات — مقيس من الفهرس).
يبني data/fq-index.json: عناوين '#' لكل مجلد مع أرقام الصفحات (مستخرجة من نص الطبعة نفسه).

طريقة الإسناد (بلا تخمين؛ كل درجة بمصدرها):
  secExact : عنوان الدرس (من منشور anasalafy المحفوظ في trsrc/fn أو سلاج المنشور) يساوي عنوانًا في الطبعة بعد التطبيع.
  secIn    : عنوان واحد فقط من الطبعة يحتويه عنوان الدرس أو يحتويه (تطبيعًا) — فريد بلا التباس.
  babOnly  : باب الدرس معلوم من مجلد CDN أو وسما «(باب X- فقه السنة)»، والباب يطابق عنوانًا في مجلد بعينه — فيُسند المجلد والباب وتُترك الفقرة.
  none     : لا مطابقة مؤكدة — يُترك بلا إسناد ويُسجَّل في data/fq-review.json للمراجعة (لا يوضع في موضع غير مؤكد).

يكتب في بطاقة الكتاب بالفهرس: edvol (١-٣)، bab (باب الطبعة)، sec (فقرة الطبعة إن ثبتت)، babpg/secpg (صفحة الدليل).
الاستعمال: python3 tools/fq-assign.py [--set trmwanw2x7] [--rebuild-index]   (لا يحذف شيئًا؛ idempotent)
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
EDVOLS = ["fiqhsunna-v01", "fiqhsunna-v02", "fiqhsunna-v03"]  # عدد المجلدات مقيس من vols/
IDX = os.path.join(D, "fq-index.json")
REVIEW = os.path.join(D, "fq-review.json")
CAT = os.path.join(D, "catalog.json")
BABS = ["الطهارة", "الصلاة", "الزكاة", "الصيام", "الحج", "البيوع", "النكاح", "الطلاق",
        "الجنايات", "الحدود", "الجهاد", "الأطعمة", "الجنائز", "الأيمان", "القضاء", "الفرائض"]
FOLDER_BAB = {"00-mokadema": "مقدمة", "01-altahara": "الطهارة", "001-altahara": "الطهارة",
              "002-alsalah": "الصلاة", "02-alsalah": "الصلاة", "003-alzzakah": "الزكاة"}


def norm(s):
    s = re.sub(r"[ً-ْٰـ]", "", s or "")
    s = re.sub(r"[أإآ]", "ا", s)
    s = s.replace("ة", "ه").replace("ى", "ي")
    s = re.sub(r"[^ء-غف-ي٠-٩0-9 ]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def build_index():
    idx = {"edition": "فقه السنة — السيد سابق", "vols": []}
    for vi, v in enumerate(EDVOLS, 1):
        b = json.load(open(os.path.join(ROOT, "vols", "%s.json" % v), encoding="utf-8"))
        hs = []
        for i, pg in enumerate(b["pages"]):
            for l in str(pg).split("\n"):
                l = l.strip()
                if re.match(r"^#\s", l):
                    hs.append({"pg": i + 1, "h": l[1:].strip()})
        # حدود الباب: أول عنوان يساوي اسم باب معروف تطبيعًا
        babs = []
        seen = set()
        for h in hs:
            n = norm(h["h"])
            for bb in BABS:
                if n == norm(bb) and bb not in seen:
                    babs.append({"bab": bb, "pg": h["pg"]}); seen.add(bb)
        idx["vols"].append({"v": vi, "id": v, "pages": len(b["pages"]), "babs": babs, "heads": hs})
    json.dump(idx, open(IDX, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return idx


def assign(idx, folder, topic):
    """يرجع (edvol, bab, sec, babpg, secpg, how) أو None."""
    tn = norm(topic)
    best = None
    for vol in idx["vols"]:
        heads = vol["heads"]
        # ١) مطابقة تامة لعنوان فقرة
        if tn:
            for h in heads:
                if norm(h["h"]) == tn and len(tn) > 4:
                    return (vol["v"], None, h["h"], None, h["pg"], "secExact")
            # ٢) احتواء فريد
            cand = [h for h in heads if len(norm(h["h"])) > 4 and (norm(h["h"]) in tn or (tn in norm(h["h"]) and len(tn) > 6))]
            if len(cand) == 1:
                return (vol["v"], None, cand[0]["h"], None, cand[0]["pg"], "secIn")
    # ٢٫٥) مقدمة الكتاب: عنوان الدرس يصرّح بها (سلسلة anasalafy للمقدمة = مطلع المجلد الأول قبل أول باب — مقيس)
    if tn and "مقدمه الكتاب" in tn:
        return (1, "مقدمة الكتاب", None, 1, None, "babOnly")
    # ٣) باب فقط
    if folder:
        bb = FOLDER_BAB.get(folder)
        if bb == "مقدمة":
            return (1, "مقدمة الكتاب", None, 1, None, "babOnly")
        if bb:
            for vol in idx["vols"]:
                for b in vol["babs"]:
                    if b["bab"] == bb:
                        return (vol["v"], bb, None, b["pg"], None, "babOnly")
    return None


def main():
    setid = "trmwanw2x7"
    for a in sys.argv[1:]:
        if a == "--rebuild-index":
            build_index(); return
        if a.startswith("--set"):
            setid = a.split("=")[-1] if "=" in a else setid
    idx = json.load(open(IDX, encoding="utf-8")) if os.path.exists(IDX) else build_index()
    cat = json.load(open(CAT, encoding="utf-8"))
    tf = os.path.join(D, "fq-titles.json")
    titles = json.load(open(tf, encoding="utf-8")) if os.path.exists(tf) else {}
    rev = []
    n = {"secExact": 0, "secIn": 0, "babOnly": 0, "none": 0}
    for b in cat["books"]:
        if b.get("set") != setid or not b.get("vol"):
            continue
        src = (b.get("trsrc") or [""])[0]
        folder = src.split("feqh-alsonnah/")[-1].split("/")[0] if "feqh-alsonnah/" in src else ""
        if folder.endswith(".mp3"):
            folder = ""  # ملفات بلا مجلد فرعي (الدروس الأولى)
        # عنوان الدرس الموضوعي: من بطاقته، وإلا من سجل العناوين الموثق بمنشوره (data/fq-titles.json) — لا يُخمَّن
        topic = b.get("trt") or (titles.get(b["id"], {}).get("t") if titles else "") or ""
        r = assign(idx, folder, topic)
        if r:
            v, bb, sec, babpg, secpg, how = r
            # اشتقاق الباب من موضع الفقرة المطابقة: آخر باب يبدأ قبلها (أو المقدمة إن سبقت أول باب) — مقيس من حدود الفهرس
            if sec and not bb:
                vb = [x for x in idx["vols"] if x["v"] == v][0]
                prev = [x for x in vb["babs"] if x["pg"] <= secpg]
                bb = prev[-1]["bab"] if prev else "مقدمة الكتاب"
                babpg = prev[-1]["pg"] if prev else 1
            b["edvol"] = v
            if bb: b["bab"] = bb; b["babpg"] = babpg
            if sec: b["sec"] = sec; b["secpg"] = secpg
            b["edhow"] = how
            n[how] += 1
        else:
            b.pop("edvol", None); b.pop("bab", None); b.pop("sec", None); b.pop("edhow", None)
            if not b.get("hidden"):
                rev.append({"id": b["id"], "vol": b["vol"], "why": "no measured match"})
            n["none"] += 1
    json.dump(cat, open(CAT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(rev, open(REVIEW, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(setid, n, "review:", len(rev))


if __name__ == "__main__":
    main()
