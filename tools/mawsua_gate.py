#!/usr/bin/env python3
"""بوابة نشر مواد الموسوعات (قرار المالك 88669411): النشر التلقائي للموقع الحي بعد ثلاث بوابات:
  1) فحوص آلية: كل اقتباس حرفي في صفحة مصدره، وأنواع المصادر مكتوبة فقط (لا صوتيات sv ولا تفريغات برهامي/المنهاج إلا الرحيق).
  2) مراجعة مستقلة من وكيل غير المؤلف: صياغة واقتباسات وأسلوب وسياق (تُسجل بأمر review).
  3) تدقيق نصي (يُسجل بأمر proof).
لا يُقلب ok=1 إلا باجتياز الثلاث على بصمة المحتوى الحالية؛ كل مرحلة تُسجل في data/mawsua/_audit.jsonl.
الاستثناءات الثابتة: حساس يبقى مسودة ويُصعَّد؛ لا حذف؛ نصوص الكتب مجمدة (البوابة تقرأ فقط)."""
import json, os, re, sys, hashlib, datetime, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIT = os.path.join(ROOT, "data", "mawsua", "_audit.jsonl")
LANES = {"tazkiya","quran","usra","siyasa","aqeeda","tafsir","dawa","adab","tarbiya"}
AUDIO_S = {"a", "f"}  # sv* = دروس صوت السلف الصوتية: ليست مصادر مكتوبة

def _j(p, default=None):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return default

def pages_of(bid):
    for base in ("data/books/", "vols/"):
        d = _j(os.path.join(ROOT, base + bid + ".json"))
        if d and isinstance(d.get("pages"), list): return d["pages"]
    return None

def flat(s): return re.sub(r"\s+", " ", s or "").strip()

def ehash(e):
    return hashlib.sha256(json.dumps(e, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]

def catalog():
    c = _j(os.path.join(ROOT, "data", "catalog.json")) or {}
    return {b["id"]: b for b in c.get("books", [])}

def audit(rec):
    rec = dict(rec); rec["at"] = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%MZ")
    with open(AUDIT, "a", encoding="utf-8") as f: f.write(json.dumps(rec, ensure_ascii=False) + "\n")

def audit_state(eid, h):
    st = {}
    if os.path.exists(AUDIT):
        for line in open(AUDIT, encoding="utf-8"):
            try: r = json.loads(line)
            except Exception: continue
            if r.get("id") == eid and r.get("hash") == h:
                st[r["stage"]] = r  # آخر سجل لكل مرحلة على هذه البصمة
    return st

_PGCACHE = {}
def page_text(bid, p):
    """نص صفحة بعينها: من المستودع إن وُجد، وإلا من الصفحة الحية (الكتب الكبيرة تُقدَّم من R2 ولا تكون في data/books)."""
    key = (bid, p)
    if key in _PGCACHE: return _PGCACHE[key]
    pgs = pages_of(bid)
    txt = None
    if pgs is not None:
        if isinstance(p, int) and 1 <= p <= len(pgs): txt = pgs[p - 1]
    elif isinstance(p, int) and p >= 1:
        import urllib.request
        try:
            rq = urllib.request.Request("https://dawahlibrary.org/book/%s/%d" % (bid, p), headers={"User-Agent": "Mozilla/5.0 (gate-check)"})
            h = urllib.request.urlopen(rq, timeout=25).read().decode("utf-8", "replace")
            t = flat(_strip_html(h))
            if "الصفحة غير موجودة" not in t: txt = t
        except Exception:
            txt = None
    _PGCACHE[key] = txt
    return txt

def check_entry(path, author):
    """المرحلة 1: الفحوص الآلية. يعيد (ok, problems)."""
    e = _j(path)
    if not e: return False, ["تعذر قراءة JSON"]
    probs = []
    for k in ("id", "t", "bab", "fasl", "lead", "s", "src", "q"):
        if k not in e: probs.append("حقل ناقص: " + k)
    if probs: return False, probs
    if e.get("ok") not in (0, None): probs.append("ok ليس 0 (المسودات فقط تدخل البوابة)")
    cat = catalog()
    src = e["src"]
    # كل وسم فقرة له مصدر، وكل مصدر مكتمل الحقول
    tags = {c for sec in e["s"] for p in sec.get("p", []) for c in (p.get("c") or [])}
    missing = tags - set(src)
    if missing: probs.append("أوسمة بلا مصدر: " + ",".join(sorted(missing)))
    for tg, s in src.items():
        for k in ("b", "t", "a", "p"):
            if k not in s: probs.append("مصدر %s ناقص %s" % (tg, k))
    # أنواع مكتوبة فقط + استثناء التفريغات
    for tg, s in src.items():
        bid = str(s.get("b", ""))
        if s.get("s") in AUDIO_S or bid.startswith("sv"):
            # مقال/فتوى مكتوبة على صوت السلف (s=a/f) تُقبل إن وجد نصها حيًا؛ الدرس الصوتي بلا نص مكتوب مرفوض
            if page_text(bid, s.get("p") if isinstance(s.get("p"), int) else 1) is None:
                probs.append("مصدر صوتي غير مكتوب: %s (%s)" % (tg, s.get("t", bid)))
        bt = (cat.get(bid) or {}).get("title", "")
        if "تفريغ" in bt and "الرحيق" not in bt:
            probs.append("تفريغ محظور: %s (%s)" % (tg, bt[:40]))
    # صفحات صحيحة + الاقتباسات حرفية (نص المستودع أو الصفحة الحية لكتب R2)
    for tg, s in src.items():
        bid = str(s.get("b", "")); p = s.get("p")
        pgs = pages_of(bid)
        if pgs is not None and (not isinstance(p, int) or not (1 <= p <= len(pgs))):
            probs.append("صفحة غير صحيحة: %s p=%s (الكتاب %d صفحة)" % (tg, p, len(pgs))); continue
        if not isinstance(p, int) or p < 1:
            probs.append("صفحة غير صحيحة: %s p=%s" % (tg, p)); continue
        if page_text(bid, p) is None:
            probs.append("لا نص للمصدر: %s (%s)" % (tg, bid))
    for qq in e["q"]:
        s = src.get(qq.get("c", ""))
        if not s: probs.append("اقتباس بوسم غير موجود: " + str(qq.get("c"))); continue
        t = page_text(str(s.get("b", "")), s.get("p"))
        if t is not None and unquote(flat(qq.get("t", ""))) not in unquote(flat(t)):
            probs.append("اقتباس غير حرفي: %s «%s…»" % (qq.get("c"), flat(qq.get("t", ""))[:40]))
    return not probs, probs

def _strip_html(h):
    import html as _h
    h = re.sub(r"<script.*?</script>|<style.*?</style>", " ", h, flags=re.S)
    return _h.unescape(re.sub(r"<[^>]+>", " ", h))

_QUOTES = '«»"„“”’\'`‘'
import unicodedata as _ud
def unquote(s):
    s = "".join(ch for ch in s if ch not in _QUOTES and ch != "ـ")
    s = "".join(c for c in s if not _ud.combining(c) and c not in "‌‍‎‏﻿")
    for a, b in (("أ","ا"),("إ","ا"),("آ","ا"),("ٱ","ا"),("ى","ي"),("ة","ه"),
                 ("٠","0"),("١","1"),("٢","2"),("٣","3"),("٤","4"),("٥","5"),("٦","6"),("٧","7"),("٨","8"),("٩","9"),("٪","%")):
        s = s.replace(a, b)
    return s

_SVCACHE = {}
def fatwa_text(bid):
    """نص الفتوى المكتوبة: من المستودع إن وجد وإلا من الصفحة الحية."""
    if bid in _SVCACHE: return _SVCACHE[bid]
    pgs = pages_of(bid)
    if pgs: txt = flat(" ".join(pgs))
    else:
        import urllib.request
        parts = []
        for pg in range(1, 9):
            try:
                rq = urllib.request.Request("https://dawahlibrary.org/book/%s/%d" % (bid, pg), headers={"User-Agent": "Mozilla/5.0 (gate-check)"})
                h = urllib.request.urlopen(rq, timeout=25).read().decode("utf-8", "replace")
                t = flat(_strip_html(h))
                if "الصفحة غير موجودة" in t: break
                parts.append(t)
            except Exception:
                break
        txt = " ".join(parts)
    _SVCACHE[bid] = txt
    return txt

FORBIDDEN = ["سواعد النصر"]

def check_shubuhat_card(card):
    """المرحلة 1 لبطاقات الشبهات: بنية + مصادر مكتوبة + اقتباسات حرفية + لا محظورات."""
    probs = []
    for k in ("id", "num", "q", "brief", "folds", "closing", "cites"):
        if k not in card: probs.append("حقل ناقص: " + k)
    if probs: return probs
    blob = json.dumps(card, ensure_ascii=False)
    for f in FORBIDDEN:
        if f in blob: probs.append("عبارة محظورة: " + f)
    nums = {c.get("n") for c in card["cites"]}
    for fold in card.get("folds", []):
        for p in fold.get("p", []):
            for m in re.findall(r"\[\[(\d+)\]\]", p):
                if int(m) not in nums: probs.append("إحالة [[%s]] بلا مصدر في cites" % m)
    for c in card["cites"]:
        kind = c.get("kind", "library")
        if not c.get("q"): probs.append("مصدر ناقص q: " + str(c.get("n"))); continue
        if kind != "library":
            if not c.get("t"): probs.append("مصدر %s (%s) بلا عنوان" % (c.get("n"), kind))
            continue  # الفيديو والمصادر الخارجية توثّق وقائع لا نصوصًا شرعية: فحص بنيوي فقط
        if not c.get("id"): probs.append("مصدر مكتبة بلا id: " + str(c.get("n"))); continue
        note = c.get("note") or ""
        if "ملخص" in note or "لم يُقتطف" in note or "لا حرفية" in note:
            continue  # مصرّح من المؤلف أنه تلخيص لا اقتباس حرفي
        txt = fatwa_text(str(c["id"]))
        if not txt:
            probs.append("تعذر جلب نص المصدر %s (مصدر %s)" % (c["id"], c.get("n"))); continue
        frags = [f.strip().rstrip(".،؛: ") for f in re.split(r"\.{3}|…", unquote(flat(c["q"]))) if len(f.strip()) >= 10]
        bad = [f.strip()[:40] for f in frags if f.strip() not in unquote(flat(txt))]
        if bad:
            probs.append("اقتباس غير حرفي في المصدر %s (مصدر %s): «%s…»" % (c["id"], c.get("n"), bad[0]))
    return probs

def main():
    args = sys.argv[1:]
    if not args: print(__doc__); return 2
    cmd = args[0]
    if cmd == "check":
        author = "library-agent"
        paths = []
        i = 1
        while i < len(args):
            if args[i] == "--author": author = args[i + 1]; i += 2
            else: paths.append(args[i]); i += 1
        rc = 0
        for path in paths:
            e = _j(path) or {}
            h = ehash(e)
            ok, probs = check_entry(path, author)
            audit({"id": e.get("id"), "mawsua": path.split("/")[-2], "hash": h, "stage": "auto", "agent": author, "result": "pass" if ok else "fail", "note": "؛ ".join(probs)[:400]})
            print(("✓" if ok else "✗"), e.get("id"), "—", "اجتاز الفحوص الآلية" if ok else " | ".join(probs))
            rc |= 0 if ok else 1
        return rc
    if cmd == "check-shubuhat":
        author = "shubuhat-agent"
        paths = []; only = None
        i = 1
        while i < len(args):
            if args[i] == "--author": author = args[i + 1]; i += 2
            elif args[i] == "--cards": only = set(args[i + 1].split(",")); i += 2
            else: paths.append(args[i]); i += 1
        rc = 0
        for path in paths:
            d = _j(path) or {}
            cards = d.get("items") or d.get("cards") or []
            if isinstance(cards, dict): cards = list(cards.values())
            for card in cards:
                if only and card.get("id") not in only: continue
                h = ehash(card)
                probs = check_shubuhat_card(card)
                audit({"id": card.get("id"), "mawsua": "shubuhat", "hash": h, "stage": "auto", "agent": author, "result": "pass" if not probs else "fail", "note": "؛ ".join(probs)[:400]})
                print(("✓" if not probs else "✗"), card.get("id"), (card.get("q") or "")[:40], "—", "اجتاز" if not probs else " | ".join(probs))
                rc |= 0 if not probs else 1
        return rc
    if cmd in ("review", "proof"):
        stage = {"review": "review", "proof": "proof"}[cmd]
        path = args[1]; agent = None; result = None; note = ""
        i = 2
        while i < len(args):
            if args[i] == "--agent": agent = args[i + 1]; i += 2
            elif args[i] == "--pass": result = "pass"; i += 1
            elif args[i] == "--fail": result = "fail"; i += 1
            elif args[i] == "--note": note = args[i + 1]; i += 2
        e = _j(path) or {}
        if not (agent and result): print("يلزم --agent و--pass/--fail"); return 2
        audit({"id": e.get("id"), "mawsua": path.split("/")[-2], "hash": ehash(e), "stage": stage, "agent": agent, "result": result, "note": note[:400]})
        print("سُجل", stage, result, "على", e.get("id"), "بواسطة", agent)
        return 0
    if cmd == "publish":
        # يقلب ok=1 لما اجتاز الثلاث على البصمة الحالية، ويحدّث الشجرة
        done, held = [], []
        for path in args[1:]:
            e = _j(path) or {}
            h = ehash(e); st = audit_state(e.get("id"), h)
            ok1, probs = check_entry(path, st.get("auto", {}).get("agent", "library-agent"))
            if not ok1: held.append((e.get("id"), "آلي: " + " | ".join(probs)[:200])); continue
            rev, prf = st.get("review"), st.get("proof")
            if not rev or rev.get("result") != "pass": held.append((e.get("id"), "بلا مراجعة مستقلة")); continue
            if rev.get("agent") == st.get("auto", {}).get("agent"): held.append((e.get("id"), "المراجع هو المؤلف نفسه")); continue
            if not prf or prf.get("result") != "pass": held.append((e.get("id"), "بلا تدقيق نصي")); continue
            e["ok"] = 1
            json.dump(e, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            audit({"id": e.get("id"), "mawsua": path.split("/")[-2], "hash": h, "stage": "publish", "agent": "library-agent", "result": "pass", "note": "قُلب ok=1 بعد الثلاث"})
            done.append(e.get("id"))
        for eid in done: print("نُشر:", eid)
        for eid, why in held: print("احتُجز:", eid, "—", why)
        return 0 if not held else 1
    if cmd == "digest":
        since = args[1] if len(args) > 1 else datetime.datetime.utcnow().strftime("%Y-%m-%d")
        pub, held_ = [], []
        if os.path.exists(AUDIT):
            for line in open(AUDIT, encoding="utf-8"):
                try: r = json.loads(line)
                except Exception: continue
                if r.get("at", "")[:10] >= since:
                    if r["stage"] == "publish": pub.append(r)
                    if r["stage"] in ("auto", "review", "proof") and r["result"] == "fail": held_.append(r)
        print(json.dumps({"since": since, "published": len(pub), "failures": len(held_),
                          "pub_ids": [r["id"] for r in pub],
                          "held": [{"id": r["id"], "stage": r["stage"], "note": r.get("note", "")[:120]} for r in held_]}, ensure_ascii=False, indent=1))
        return 0
    print("أوامر: check | review | proof | publish | digest")
    return 2

if __name__ == "__main__":
    sys.exit(main())
