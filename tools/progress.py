#!/usr/bin/env python3
"""متابعة إنجاز الكتب من رفعها حتى اكتمال كل خدماتها، بنسبة مئوية ووقت متوقع (data/progress.json)، وتقديمها آليًا إلى الخدمات.

لكل كتاب من كتب مكتبة الدعوة مراحل بأوزان مجموعها ١٠٠ (المعايير المنضبطة، طلب المدير ١٢ ديسمبر ٢٠٢٦، ق-٢٢):
  (أ) سلامة النص ومطابقته للمصورة ٧٥: الرفع ٢ | التحويل ٨ | التدقيق على الصور بالنموذج الأساسي ٢٥ | صحة الألفاظ ١٥ |
      سلامة الصفحات وترتيبها ٧ | أرقام صفحات المطبوع ٦ | العناوين والفهرس ٦ | مواضع الشك ٣ | فحص الآيات ٣
      (المقاييس من الحصر الشامل tools/scan-qa.py، data/qa/scan-qa.json)
  (ب) الخدمات ٢٥: التشكيل الآلي ٦ | اعتماده ٢ | البطاقة ٢ | الفوائد ٣ | سؤال وجواب ٢ | التشجير ٤ | الفهارس ٢ | الصوتيات ٤
      ولا تُحتسب إلا بعد اعتماد النص (درجة الحصر ٩٠ فأكثر؛ ٧٥–٩٠ نصفها)، ونسبة الكتاب لا تتجاوز نسبة سلامة نصه.
والوقت المتوقع من سرعة تقدم الكتاب في الأيام الماضية (يُحفظ سجل يومي)، وإلا من سرعة التدقيق العامة.

التقديم الآلي (حين يكتمل تدقيق نص الكتاب): التشجير، والصوتيات بعد اعتماد الإدارة لتشكيله.
يكتب .progress-dispatch بأسماء المهام التي تحتاج تشغيلًا، فتشغّلها المهمة.
"""
import datetime, glob, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = lambda *p: os.path.join(ROOT, "data", *p)
TODAY = datetime.date.today().isoformat()


def jl(p, d):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return d


# ---------- جاهزية الرفع (طلب المدير، ٢١ نوفمبر ٢٠٢٦) ----------
# مؤشر يحدد ملاءمة رفع كتب مصورة وتفريغات جديدة بناءً على نسبة إنجاز المرفوع سابقًا: الصفحات المنتظرة للتدقيق، وسرعة التدقيق اليومية،
# وصندوق التحويل، وطوابير التفريغ، ونسبة الكتب المصورة المكتملة تدقيقًا. الحدود قابلة للضبط من data/switches.json ← ready.
READY_DEF = {"green_days": 3, "yellow_days": 10, "green_core": 85, "inbox_max": 3, "tf_max": 6, "horizon": 5, "green_pages": 1500, "min_speed": 150, "stall_days": 3}


def readiness(books, out, inbox, pending, speed, prev, hist=None):
    cfg = dict(READY_DEF, **((jl(D("switches.json"), {}) or {}).get("ready") or {}))
    ocr = [b for b in books if b.get("ocr")]
    pages = sum(max(1, int(b.get("n") or 1)) for b in ocr) or 1
    done_books = sum(1 for b in ocr if not int(b.get("unrev") or 0) and not int(b.get("lite") or 0))
    core = round(100.0 * (1 - pending / pages), 1)  # نسبة صفحات الكتب المصورة المدققة
    avg = round(sum(r["pct"] for r in out.values()) / max(1, len(out)), 1)  # متوسط إنجاز الكتب بكل خدماتها
    tq = len((jl(D("transcribe", "_queue.json"), {}) or {}).get("items") or []) + len((jl(D("tfedit", "_queue.json"), {}) or {}).get("items") or [])
    # السرعة الفعلية: متوسط الانخفاض اليومي في آخر ٧ أيام مع تجاهل الأيام التي ارتفع فيها المنتظر بسبب رفع جديد (لا تصير سالبة)
    h = [x for x in (hist or []) if len(x) == 2][-8:]
    drops = [max(0, h[i - 1][1] - h[i][1]) for i in range(1, len(h))]
    sp = round(sum(drops) / len(drops), 1) if drops and sum(drops) > 0 else None
    stall = 0  # الأيام المتتالية الأخيرة بلا انخفاض يُذكر
    for i in range(len(h) - 1, 0, -1):
        if h[i - 1][1] - h[i][1] >= 20: break
        stall += 1
    # حظر Gemini (data/gemini-budget.json): التدقيق على صور الصفحات يعتمد Gemini، فسرعته الفعلية الآن صفر لا متوسط الأسبوع السابق للحظر
    banned = bool(jl(D("gemini-budget.json"), {}).get("ban"))
    sp_week = sp
    if banned and pending: sp = 0
    days = round(pending / sp, 1) if sp else (0 if not pending else None)
    # مسار التجهيز المجاني (tesseract) والكتب المخفية: خارج حساب المنتظر أعلاه فيُعرضان منفصلين
    pq_n = pq_done = pq_books = 0
    for f in glob.glob(os.path.join(ROOT, "prep-queue", "*.json")):
        j = jl(f, {})
        if j.get("excluded") or not j.get("n"): continue
        pq_books += 1; pq_n += int(j["n"]); pq_done += min(int(j.get("ocr_done") or 0), int(j["n"]))
    hidden_books = sum(1 for b in books if b.get("hidden"))
    reasons = []
    stalled = (stall >= cfg["stall_days"] or banned) and pending > cfg["green_pages"]
    if banned and pending > cfg["green_pages"]: reasons.append("التدقيق على صور الصفحات متوقف حاليًا بحظر Gemini (السرعة صفر لا متوسط الأسبوع الماضي %s صفحة/يوم)" % (sp_week or "—"))
    elif stalled: reasons.append("متوقف: لا انخفاض يُذكر في المنتظر منذ %d أيام (غالبًا نفاد حصص النماذج اليومية أو توقف جولات التدقيق)" % stall)
    elif days is not None and days > cfg["yellow_days"]: reasons.append("الصفحات المنتظرة تحتاج نحو %s يومًا بالسرعة الحالية" % days)
    if len(inbox) > cfg["inbox_max"]: reasons.append("%d كتابًا في صندوق التحويل لم يبدأ" % len(inbox))
    if tq > cfg["tf_max"]: reasons.append("%d تفريغًا في طابور التجهيز" % tq)
    queues_ok = len(inbox) <= cfg["inbox_max"] and tq <= cfg["tf_max"]
    if queues_ok and not stalled and (pending <= cfg["green_pages"] or (days is not None and days <= cfg["green_days"])): lv = "green"
    elif not stalled and len(inbox) <= cfg["inbox_max"] * 2 and ((sp or 0) >= cfg["min_speed"] or (days is not None and days <= cfg["yellow_days"])): lv = "yellow"
    else: lv = "red"
    # السعة المقترحة: ما يمكن للتدقيق إنجازه في الأفق (horizon أيام) بعد المنتظر
    cap = max(0, int((sp or 0) * cfg["horizon"] - pending)) if lv != "red" else 0
    msg = {"green": "مناسب لرفع كتب مصورة وتفريغات جديدة", "yellow": "رفع محدود: يُرفع ما لا يتجاوز السعة المقترحة، والأولوية لإكمال المرفوع",
           "red": ("تنبيه فقط: تدقيق الكتب المصورة المرفوعة على صور صفحاتها متوقف الآن بحظر Gemini. الرفع يعمل بلا قيود ولن يتأخر بسببه" if banned else
                   "تنبيه فقط: تدقيق الكتب المصورة المرفوعة بطيء الآن (نحو %s يومًا لو استمرت السرعة). الرفع يعمل بلا قيود ولن يتأخر بسببه" % days if (days and not stalled) else
                   "تنبيه فقط: تدقيق الكتب المصورة المرفوعة متوقف الآن. الرفع يعمل بلا قيود ولن يتأخر بسببه")}[lv]
    r = {"lv": lv, "advisory": True, "blocks_upload": False, "msg": msg, "pending": pending, "speed": sp, "days": days, "core": core, "avg": avg, "ocr_books": len(ocr), "done_books": done_books,
         "inbox": len(inbox), "tf_queue": tq, "cap_pages": cap, "cap_books": cap // 250, "stall_days": stall, "why": reasons, "since": prev.get("since") if prev.get("lv") == lv else TODAY, "cfg": cfg,
         "banned": banned, "speed_week": sp_week, "prep": {"books": pq_books, "pages": pq_n, "ocr_done": pq_done}, "hidden_books": hidden_books}
    if prev.get("lv") and prev.get("lv") != lv:  # تغيّر المستوى: إشعار للإدارة (progress.yml يرسله)
        icon = {"green": "🟢", "yellow": "🟡", "red": "🔴"}[lv]
        open(os.path.join(ROOT, ".ready-change"), "w", encoding="utf-8").write("%s <b>جاهزية الرفع: %s</b>\nالمنتظر للتدقيق %d صفحة • السرعة %s صفحة/يوم • نحو %s يومًا\nتدقيق المصورات %s%% • متوسط إنجاز الكتب %s%%%s%s" % (
            icon, msg, pending, sp or "—", days if days is not None else "—", core, avg, ("\nالسعة المقترحة: نحو %d صفحة (%d كتابًا تقريبًا)" % (cap, cap // 250)) if cap else "", ("\n" + "؛ ".join(reasons)) if reasons else ""))
    return r


def main():
    cat = jl(D("catalog.json"), {"books": []})
    tk = jl(D("tashkeel", "_list.json"), {})
    fw = jl(D("fawaid.json"), {"items": [], "done": {}})
    qa = jl(D("qa", "_index.json"), {"items": []})
    tj = jl(D("tashjir", "_list.json"), {})
    tjq = jl(D("tashjir", "_queue.json"), {"items": []})
    au = jl(D("audio", "_list.json"), {})
    auq = jl(D("audio", "_queue.json"), {"items": []})
    idx = jl(D("idx", "_list.json"), {})
    qc = jl(D("quran-check", "_list.json"), {})
    paths = jl(D("paths.json"), {"paths": []})
    old = jl(D("progress.json"), {"books": {}})
    # الحصر الشامل للجودة (tools/scan-qa.py): النسبة تتبع الجودة الحقيقية لا مجرد مرور الصفحات بمراحل التحويل (طلب المدير ١٢ ديسمبر)
    sqa = {r["id"]: r for r in (jl(D("qa", "scan-qa.json"), {}) or {}).get("books", [])}
    qa_books = {}
    for it in qa.get("items", []):
        if len(it) > 2:
            qa_books[it[2]] = qa_books.get(it[2], 0) + 1
    in_paths = {b for p in paths.get("paths", []) for b in p.get("books", [])}
    fw_n = {}
    for it in fw.get("items", []):
        fw_n[it.get("b")] = fw_n.get(it.get("b"), 0) + 1

    books = [b for b in cat["books"] if (b.get("col", "dawah") == "dawah" or b.get("upl")) and b.get("type", "book") == "book" and not b.get("demo")]
    out, dispatch = {}, set()
    # بوابة ظهور النص (ق-٣٠، اقتراح المدير ١٣ ديسمبر ٢٠٢٦): الكتاب المصور لا يظهر نصه للزائر حتى يُدقَّق ٨٠٪ منه على صوره
    # (معيار «مرور الصفحات بالتدقيق على صورها» المحدود بصحة الألفاظ، لا التشكيل)؛ وقبل ذلك تُعرض المصورة وحدها. الإدارة ترى النص دائمًا.
    gate_old = jl(D("text-gate.json"), {}) or {}
    GATE_TH = float(gate_old.get("th") or 80)
    GATE_TEXT = float(gate_old.get("min_text") or 70)
    gate_allow = set(gate_old.get("allow") or [])  # كتب فتحها المدير يدويًّا رغم النسبة
    tgate = {}
    sw = (jl(D("switches.json"), {}) or {}).get("s") or {}
    au_only = set(jl(D("audio", "_settings.json"), {}).get("only") or [])
    tj_off = sw.get("tashjir") is False or sw.get("all_jobs") is False  # الموقوف لا يُضاف إلى طابوره فلا تتكدس الطلبات
    tj_have = set(tj) | {x.get("id") if isinstance(x, dict) else x for x in tjq.get("items", [])}
    au_have = set(au) | {x.get("id") if isinstance(x, dict) else x for x in auq.get("items", [])}

    for b in books:
        bid, n = b["id"], max(1, int(b.get("n") or 1))
        unrev, lite, unc = int(b.get("unrev") or 0), int(b.get("lite") or 0), int(b.get("unc") or 0)
        ocr = bool(b.get("ocr"))
        st = []

        def add(key, label, w, frac, note=""):
            frac = max(0.0, min(1.0, frac))
            st.append({"k": key, "t": label, "w": w, "f": round(frac, 3), "note": note})

        # ===== المعايير المنضبطة (طلب المدير ١٢ ديسمبر ٢٠٢٦، ق-٢٢) =====
        # (أ) سلامة النص ومطابقته للمصورة: ٧٥ نقطة، وهي الإنجاز الحقيقي. (ب) الخدمات: ٢٥ نقطة، ولا تُحتسب إلا بعد اعتماد النص،
        # فالتشكيل الآلي والصوت والتشجير على نص فيه أخطاء ليست إنجازًا. ونسبة الكتاب لا تتجاوز نسبة سلامة نصه.
        g = sqa.get(bid) or {}
        P_ = g.get("parts") or {}
        img_only = g.get("kind") == "image"
        scanned = g.get("kind") in ("text", "image")  # كتاب له مصورة (tools/scan-qa.py)؛ وغيره: نص إلكتروني (digital) أو تفريغ صوتي (tafrigh)
        tfa = g.get("kind") == "tafrigh" or bool(b.get("tfauto"))
        NA = "لا مصورة يُطابَق عليها"
        add("up", "الرفع والظهور في القسم", 2, 1.0)
        add("ocr", "التحويل إلى نص بنموذج ذكاء اصطناعي", 8, 0.0 if img_only else ((n - unrev) / n if ocr else 1.0),
            "مصورة فقط بلا نص" if img_only else (("%d صفحة لم تُقرأ من صورتها" % unrev) if unrev else ""))
        add("rev", "مراجعة التفريغ الآلي على الصوت" if tfa else "مرور الصفحات بالتدقيق على صورها", 15,
            0.0 if img_only else ((n - lite - unrev) / n if (ocr or unrev or lite) else (0.0 if g.get("raw") else 1.0)),
            "لا نص يُدقَّق" if img_only else ("نص خام لم يُدقَّق على الصور" if g.get("raw") and not ocr else (("بقي %d صفحة" % (lite + unrev)) if (lite or unrev) else "")))
        if P_ and P_.get("text", 1) < st[-1]["f"]:  # المرور بالمراحل لا يعني التدقيق: لا يتجاوز صحة الألفاظ المقيسة
            st[-1].update(f=round(P_["text"], 3), note=(st[-1]["note"] + "؛ " if st[-1]["note"] else "") + "محدود بصحة الألفاظ المقيسة")
        # المطابقة المقيسة (ق-٢٣): لا تُفترض من مرور الصفحات بالمراحل، بل تُقاس بعينة على الصور (tools/scan-verify.py)
        vv = g.get("ver")
        add("ver", "المطابقة المقيسة للمصورة (عينة بالنموذج الأساسي)" if scanned else "موثوقية مصدر النص", 10, 0.0 if img_only else P_.get("ver", 0.0 if scanned else 0.7),
            ("%s خطأ لكل ألف كلمة في عينة %d صفحة%s" % (vv["rate"], vv["n"], "، أُصلحت صفحات وينتظر إعادة القياس" if vv.get("stale") else "")) if vv else
            ("لم تُقس بعد: المرور بمراحل التحويل لا يثبت المطابقة" if scanned else ("نص مركب أو مفرغ آليًّا لم يُطابَق على أصل" if P_.get("ver", 0.7) < 0.7 else "نسخة منضدة من طبعة، لم تُطابَق على مصورة")))
        add("words", "صحة الألفاظ (مقيسة بمعجم المكتبة الموثوق)", 15, 0.0 if img_only else P_.get("text", 1.0),
            ("الكلمات غير المعروفة %s٪" % g.get("unk")) if g.get("unk") is not None else ("" if scanned else NA))
        add("pages", "سلامة الصفحات وترتيبها (لا تشوه ولا تكرار ولا سقط)", 7, 0.0 if img_only else P_.get("pages", 1.0),
            "؛ ".join(x for x in ("%d مشوهة" % len(g["bad"]) if g.get("bad") else "", "%d تكرر سابقتها" % len(g["dup"]) if g.get("dup") else "", "%d فارغة" % len(g["empty"]) if g.get("empty") else "") if x) if P_ else ("" if scanned else NA))
        add("num", "مطابقة أرقام الصفحات للطبعة المطبوعة", 6, 0.0 if img_only else P_.get("num", 1.0),
            ("الترقيم المعروض ترتيب المصورة لا رقم المطبوع" if g.get("pl_default") and P_.get("num", 1) < 1 else ("%d موضعًا غير تصاعدي" % len(g["pl_nonmono"]) if g.get("pl_nonmono") else "")) if P_ else ("" if scanned else NA))
        add("toc", "العناوين والفهرس مطابقة لصفحاتها", 6, 0.0 if img_only else P_.get("toc", 1.0 if not scanned else 0.0),
            ("%d عنوانًا معيبًا من %d" % (g.get("toc_bad", 0), g.get("toc_n", 0)) if g.get("toc_bad") else ("لا فهرس" if P_ and not g.get("toc_n") else "")) if P_ else ("" if scanned else NA))
        add("unc", "مواضع الشك", 3, 1.0 if not unc else max(0.0, 1 - unc / max(10.0, n * 0.3)), ("%d موضعًا" % unc) if unc else "")
        q = qc.get(bid)
        add("quran", "فحص الآيات", 3, 0.0 if q is None else (1.0 if not q.get("bad") else max(0.0, 1 - q["bad"] / max(1, q.get("n", 1)))),
            "لم يُفحص بعد" if q is None else ("%d آية، %d موضع خلل" % (q.get("n", 0), q.get("bad", 0))))
        text_w = sum(x["w"] for x in st); text_pts = sum(x["w"] * x["f"] for x in st)
        text_pct = 100.0 * text_pts / text_w
        # سقف ٦٠٪ لما لم تثبت مطابقته: كتاب مصور لم تُقس عينته، أو نص مركب/مفرغ آليًّا (طلب المدير ١٢ ديسمبر، ق-٢٣)
        unproven = (scanned and not img_only and not g.get("verified")) or (not scanned and P_.get("ver", 0.7) < 0.7 and not b.get("verified"))
        text_raw = text_pct  # الدرجة المقيسة قبل السقف: عليها بوابة ظهور النص (ق-٥٧)
        if unproven: text_pct = min(text_pct, 60.0)
        # بوابة الخدمات: درجة الحصر ٩٠ فأكثر (جاهز للإطلاق) ← تُحتسب كاملة؛ ٧٥–٩٠ ← نصفها؛ دون ذلك ← لا شيء
        sc = g.get("score")
        gate = 1.0 if not g else (0.0 if img_only or g.get("raw") or sc is None else (1.0 if sc >= 90 else 0.5 if sc >= 75 else 0.0))
        gnote = "" if gate >= 1 else ("نصف القيمة حتى يُعتمد النص (درجة %s من ٩٠)" % sc if gate else "لا تُحتسب حتى يُعتمد النص")
        def svc(key, label, w, frac, note=""):
            add(key, label, w, frac * gate, "؛ ".join(x for x in (note, gnote if frac > 0 else "") if x))
        t = tk.get(bid) or {}
        svc("tash", "التشكيل (آلي، لا يدل على صحة النص)", 6, (t.get("n", 0) / max(1, t.get("of", n))) if t else 0.0, ("%d من %d صفحة" % (t.get("n", 0), t.get("of", n))) if t else "يبدأ بعد اكتمال التدقيق")
        svc("tashok", "اعتماد التشكيل من الإدارة", 2, 1.0 if t.get("ok") else 0.0, "" if t.get("ok") else "ينتظر «اعتماد العرض»")
        svc("card", "بطاقة التعريف", 2, 1.0 if b.get("card") else 0.0, "" if b.get("card") else "البطاقة لم تُعدّ بعد")
        done_fw = fw.get("done", {}).get(bid, 0)
        svc("fawaid", "انتقاء فوائد المشايخ", 3, done_fw / n, ("%d فائدة" % fw_n.get(bid, 0)) if done_fw else "")
        text_ready = (not ocr) or (unrev == 0 and lite == 0)
        svc("qa", "سؤال وجواب", 2, 1.0 if (qa_books.get(bid) or text_ready) else 0.0, ("%d سؤالًا" % qa_books.get(bid, 0)) if qa_books.get(bid) else ("لا أسئلة صريحة في نص الكتاب" if text_ready else "بعد اكتمال التدقيق"))
        j = tj.get(bid) or {}
        svc("tashjir", "التشجير", 4, 1.0 if j.get("ok") else (0.7 if j else 0.0), "معتمد" if j.get("ok") else ("جاهز ينتظر الاعتماد" if j else ("في الطابور" if bid in tj_have else "")))
        svc("idx", "الفهارس الفنية", 2, 1.0 if bid in idx else 0.0)
        a = au.get(bid) or {}
        svc("audio", "الصوتيات", 4, (a.get("n", 0) / max(1, a.get("of", n)) * (1.0 if a.get("ok") else 0.8)) if a else 0.0,
            ("%d من %d صفحة" % (a.get("n", 0), a.get("of", n))) if a else "بعد اعتماد التشكيل")
        pct = round(min(sum(s["w"] * s["f"] for s in st), text_pct), 1)  # لا تتجاوز نسبة الكتاب نسبة سلامة نصه
        nxt = next((s for s in st if s["f"] < 1.0), None)

        hist = [h for h in (old.get("books", {}).get(bid, {}).get("h") or []) if h[0] != TODAY][-20:] + [[TODAY, pct]]
        eta = None
        if len(hist) >= 2:
            d0, p0 = hist[max(0, len(hist) - 8)]
            days = max(1, (datetime.date.fromisoformat(TODAY) - datetime.date.fromisoformat(d0)).days)
            rate = (pct - p0) / days
            if rate > 0.05:
                eta = round((100 - pct) / rate, 1)
        rv = next((x["f"] for x in st if x["k"] == "rev"), 1.0)
        # الشرطان (ق-٥٧): التدقيق على الصور دون th (٨٠)، أو سلامة النص المقيسة دون min_text (٧٠) ولو كانت المقابلة صفحةً بصفحة ملغاة (nomatch)
        if g.get("kind") == "text" and b.get("pdf") and bid not in gate_allow:
            low = [rv * 100] if not b.get("nomatch") and rv * 100 < GATE_TH else []
            if text_raw < GATE_TEXT: low.append(text_raw)
            if low: tgate[bid] = round(min(low))
        elif img_only and b.get("pdf") and bid not in gate_allow: tgate[bid] = 0  # مصورة بلا نص: تُعرض بصورها
        out[bid] = {"t": b.get("setTitle") or b.get("title"), "a": b.get("authorId"), "topic": b.get("topicId"), "added": b.get("added"), "n": n,
                    "pct": pct, "text": round(text_pct, 1), "q": sc, "grade": g.get("grade") or ("" if scanned else "نص بلا مصورة"), "ver": (g.get("ver") or {}).get("rate"), "unproven": unproven, "next": nxt["t"] if nxt else "اكتمل", "eta": eta, "st": st, "h": hist, "path": bid in in_paths}

        # (أُلغي التقديم الآلي إلى طابوري التشجير والصوتيات بقرار المدير ٢٠ نوفمبر: تُضاف الكتب إليهما من الإدارة يدويًّا)

    # الكتب المرفوعة التي لم تُحوَّل بعد (صندوق التحويل)
    inbox = []
    for f in sorted(glob.glob(os.path.join(ROOT, "ocr-inbox", "*.json"))):
        cfg = jl(f, {})
        base = f[:-5]
        # رفع غير مكتمل (أجزاء بلا علامة اكتمال): لا يدخل التحويل أبدًا، فلا يُعرض كتابًا ينتظر (كان يظهر مكررًا عند ٣٪)
        if not any(os.path.exists(base + x) for x in (".pdf", ".ready", ".store", ".url")): continue
        if cfg.get("title"):
            inbox.append({"t": cfg["title"], "f": os.path.basename(f)[:-5], "pct": 3, "next": "ينتظر التحويل إلى نص"})

    # سرعة التدقيق العامة (صفحات في اليوم) من مجموع الصفحات الخفيفة عبر الأيام
    tot = sum(int(b.get("lite") or 0) + int(b.get("unrev") or 0) for b in books)
    th = [h for h in (old.get("lite_h") or []) if h[0] != TODAY][-20:] + [[TODAY, tot]]
    speed = None
    if len(th) >= 2:
        d0, v0 = th[max(0, len(th) - 8)]
        days = max(1, (datetime.date.fromisoformat(TODAY) - datetime.date.fromisoformat(d0)).days)
        speed = round((v0 - tot) / days, 1)
    for bid, r in out.items():
        if r["eta"] is None and speed and speed > 0:
            b = next(x for x in books if x["id"] == bid)
            left = int(b.get("lite") or 0) + int(b.get("unrev") or 0)
            if left:
                r["eta"] = round(left / speed + 2, 1)  # + يومان تقريبًا للتشكيل والخدمات
    ready = readiness(books, out, inbox, tot, speed, old.get("ready") or {}, th)
    # net_daily_delta = صافي تغيّر الصفحات المتبقية في اليوم (قد يكون سالبًا عند التقدّم)، لا سرعة.
    # معدل التدقيق الموجب هو ready.speed. (سمّاه المالك 2027-01-02: الحقل «speed» كان مضلِّلًا للمستهلك الخارجي.)
    res = {"upd": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M"), "net_daily_delta": speed, "pending_pages": tot, "lite_h": th,
           "ready": ready, "books": out, "inbox": inbox}
    json.dump(res, open(D("progress.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump({"th": GATE_TH, "min_text": GATE_TEXT, "allow": sorted(gate_allow), "b": dict(sorted(tgate.items())),
               "note": "ق-٣٠: الكتب المصورة التي لم يبلغ تدقيقها على صورها الحد (th٪): يُعرض للزائر المصورة وحدها. allow: كتب يفتحها المدير يدويًّا."},
              open(D("text-gate.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    open(os.path.join(ROOT, ".progress-dispatch"), "w").write("\n".join(sorted(dispatch)))
    for bid, r in sorted(out.items(), key=lambda kv: -kv[1]["pct"]):
        print("%5.1f%%  %s  ← %s%s" % (r["pct"], r["t"], r["next"], ("  (≈%s يوم)" % r["eta"]) if r["eta"] else ""))


if __name__ == "__main__":
    main()
