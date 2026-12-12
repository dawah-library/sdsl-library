#!/usr/bin/env python3
"""موزّع الخبراء (طلب المدير، ١٢ ديسمبر ٢٠٢٦): كل كتاب جديد في المكتبة يُعرض على سجل الخبراء (data/experts.json)
فيُعرف من يعنيه من الخبراء وأي الأقسام يغذيها، ثم يوضع في طابور الخدمة التي تخصه — بلا نموذج ولا حصة.

- التصنيف محلي: موجّه السجل نفسه (tools/experts.py scores، نظير lib/experts.js) على عنوان الكتاب وموضوعه وعناوين فهرسه.
- الإسناد: لكل خبير خدمته، ولا يُسند إلا ما له مهمة تعمل:
    radd (كتب الدعوة) ← طابور استخراج الشبهات data/shubuhat/queue.json (tools/shubuhat-mine.py)
    mumanhij / murabbi ← مرشَّح لمنهج «البداية» (data/bidaya/cand.json، تضيفه الإدارة إلى مصادر الدروس)؛ وكتاب «البداية» الرسمي يُقدَّم تلقائيًّا (bidaya.py --merge)
    faqih / aqadi / usuli / manhaji … ← الموسوعات (المطابقة اليومية mawsua-link، وجولة mawsua.yml)؛ يُسجَّل فقط
    sharih / muhaddith ← شرح السنة (sharh-mark يضعه enrich-new.py)؛ يُسجَّل فقط
- لا يضع شيئًا في طوابير خدمات الدراسة (التشجير والكراسات والاختصارات والصوت والاختبارات): هي بطلب بشري (طلب المدير، ١٢ ديسمبر).
السجل data/experts/dispatch.json (آخر ٣٠٠ إسناد) تعرضه صفحة #/experts. مفتاح الإيقاف: dispatch.

الاستعمال: python3 tools/dispatch.py [--days 14] [--only <معرف>] [--dry]"""
import datetime, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import experts as X  # noqa: E402

J = lambda p: json.load(open(p, encoding="utf-8"))
def W(p, o):
    os.makedirs(os.path.dirname(p), exist_ok=True); json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
SP = os.path.join(ROOT, "data", "experts", "dispatch.json")

# ميدان الخبير ← القسم الذي يغذيه (للعرض) ومهمته
FEED = {"radd": "shubuhat", "mumanhij": "bidaya", "murabbi": "bidaya", "faqih": "mawsua", "aqadi": "mawsua", "usuli": "mawsua",
        "manhaji": "mawsua", "muqarin": "mawsua", "athari": "mawsua", "sharih": "sharh", "muhaddith": "sharh", "mufassir": "tafsir",
        "khatib": "khutab", "muarrikh": "mawsua", "mutarjim": "mawsua", "nahwi": "lugha", "balaghi": "lugha", "muajami": "lugha", "adib": "adab"}
LABEL = {"shubuhat": "شبهات وردود", "bidaya": "منهج «البداية» للطلائع", "mawsua": "الموسوعات", "sharh": "شرح السنة", "tafsir": "التفسير",
         "khutab": "خطب الجمعة", "lugha": "العربية", "adab": "الأدب"}

def toc_text(bid, n=60):
    for f in (os.path.join(ROOT, "vols", bid + ".json"), os.path.join(ROOT, "data", "books", bid + ".json")):
        if os.path.exists(f):
            try: return " ".join(t.get("t", "") for t in (J(f).get("toc") or [])[:n])
            except Exception: return ""
    return ""

def addq(p, rec, key="id"):
    q = J(p) if os.path.exists(p) else {"q": []}
    L = q.setdefault("q", [])
    if any(x.get(key) == rec[key] for x in L): return False
    L.append(rec); W(p, q); return True

def classify(b, topics):
    """العنوان والموضوع وزنهما ضعف الفهرس؛ ويُبقى من يقارب الأول (٦٠٪) فلا تُسند كتب النحو إلى الفقيه لكلمة في فهرسها."""
    tt = " ".join([b.get("setTitle") or b.get("title", ""), topics.get(b.get("topicId"), "")])
    sc = {}
    for w, text in ((2, tt), (1, toc_text(b["id"], 30))):
        for s, i, _ in X.scores(text): sc[i] = sc.get(i, 0) + w * s
    L = sorted(((s, i) for i, s in sc.items() if s >= 3), reverse=True)
    if not L: return []
    return [{"id": i, "s": round(s, 1)} for s, i in L[:3] if s >= .6 * L[0][0]]

def main():
    a = sys.argv[1:]
    days = int(a[a.index("--days") + 1]) if "--days" in a else 14
    only = a[a.index("--only") + 1] if "--only" in a else None
    dry = "--dry" in a
    c = J(os.path.join(ROOT, "data", "catalog.json")); topics = {t["id"]: t["name"] for t in c.get("topics", [])}
    st = J(SP) if os.path.exists(SP) else {}
    seen = set(st.get("seen") or [])
    if not st:  # أول تشغيل: يُوزَّع ما أضيف في آخر «days» يومًا، وما قبله يُعد قديمًا قد خدمته الأقسام من قبل
        lim = (datetime.date.today() - datetime.timedelta(days=days)).isoformat()
        seen = {b["id"] for b in c["books"] if (b.get("added") or "") < lim}
    log, made = st.get("log") or [], 0
    sets = set()
    for b in sorted(c["books"], key=lambda b: b.get("added") or ""):
        if (only and b["id"] != only) or (not only and b["id"] in seen) or b.get("type") == "article": continue
        seen.add(b["id"])
        g = b.get("set") or re.sub(r"-v\d+$", "", b["id"])
        if g in sets and not only: continue  # المجلد الثاني فما بعده من المجموعة نفسها يتبع الأول
        sets.add(g)
        xs = classify(b, topics); feeds, acts = [], []
        for x in xs:
            f = FEED.get(x["id"])
            if x["id"] == "sharih" and not any(y["id"] == "muhaddith" for y in xs): f = None  # شروح النحو والأدب ليست من شرح السنة
            if f and f not in feeds: feeds.append(f)
        if b.get("col") == "dawah" and "shubuhat" not in feeds: feeds.append("shubuhat")  # كتب الدعوة كلها تُمسح بحثًا عن الشبهات وأجوبتها
        if not dry:
            if "shubuhat" in feeds and b.get("col") == "dawah" and addq(os.path.join(ROOT, "data", "shubuhat", "queue.json"), {"id": b["id"], "at": datetime.date.today().isoformat()}):
                acts.append("طابور استخراج الشبهات")
            if "bidaya" in feeds and addq(os.path.join(ROOT, "data", "bidaya", "cand.json"), {"id": b["id"], "t": b.get("title", ""), "x": [x["id"] for x in xs], "at": datetime.date.today().isoformat()}):
                acts.append("مرشَّح لمنهج البداية")
        rec = {"id": b["id"], "t": b.get("title", ""), "col": b.get("col", ""), "added": b.get("added", ""), "at": datetime.date.today().isoformat(),
               "x": xs, "feeds": [{"k": f, "t": LABEL.get(f, f)} for f in feeds], "acts": acts}
        log.insert(0, rec); made += 1
        print("- %s «%s»: %s ← %s" % (b["id"], rec["t"][:50], "، ".join(x["id"] for x in xs) or "—", "، ".join(LABEL.get(f, f) for f in feeds) or "—"), flush=True)
    if dry: print("وُزِّع (تجربة):", made); return
    W(SP, {"note": "سجل موزّع الخبراء (tools/dispatch.py): لكل كتاب جديد خبراؤه والأقسام التي يغذيها وما وُضع له في الطوابير.",
           "at": datetime.date.today().isoformat(), "seen": sorted(seen), "log": log[:300]})
    print("وُزِّع:", made)

if __name__ == "__main__":
    main()
