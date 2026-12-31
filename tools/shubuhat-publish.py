#!/usr/bin/env python3
"""نشر الردود على الشبهات مباشرة (طلب المدير ٢٨ ديسمبر ٢٠٢٦): لا تنتظر البطاقة اعتمادًا، وتُعدَّل بعد نشرها من البطاقة نفسها — docs/shubuhat-publish.md
لكل مسودة (data/shubuhat/drafts.json، st=draft):
  ١) ما لم يصغه Gemini يُعاد صوغه من نص الشيخ وشواهده (صياغة المحرك المجاني كان فيها خطأ وقائع وتناقض).
  ٢) فحص آلي: اكتمال الأقسام والعزو.
  ٣) مراجعة مستقلة: أهي شبهة حقًّا؟ أكل واقعة في النص؟ أيناقض الرد نفسه؟ ومعها تحرير الدعوى وتصنيفها.
  ٤) النشر في data/shubuhat.json وترتيبها في order.json. وما لم يجتز يبقى st=held بسببه (h) ويُعاد بعد أسبوع مرتين.
البطاقة التي عدّلها المدير بيده (man) لا تمسها الآلة.
  python3 tools/shubuhat-publish.py [--check]    والمتغير PUB_MAX (٨)."""
import importlib.util, json, os, re, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
_s = importlib.util.spec_from_file_location("mine", os.path.join(HERE, "shubuhat-mine.py")); M = importlib.util.module_from_spec(_s); _s.loader.exec_module(M)
D, J, W, norm = M.D, M.J, M.W, M.norm
CARDS = os.path.join(M.ROOT, "data", "shubuhat.json"); DR = os.path.join(D, "drafts.json"); ORD = os.path.join(D, "order.json")
AX = ["سياسية", "سياسية شرعية", "فقهية", "منهجية", "عقدية", "منهجية عقدية", "علمية", "تاريخية", "شخصية"]
WHO = ["الدعوة السلفية", "حزب النور", "الشيخ ياسر برهامي", "الشيخ محمد إسماعيل المقدم", "الشيخ عبد المنعم الشحات", "الإسلام ومنهج السلف"]
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
MON = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
def today(): t = time.gmtime(); return ("%d %s %d" % (t.tm_mday, MON[t.tm_mon - 1], t.tm_year)).translate(AR)

JUDGE = """أنت مراجع أخير لبطاقة «شبهة ورد» تُنشر فورًا في موقع مكتبة الدعوة السلفية باسم مشايخها. راجعها على مصادرها وحدها.

البطاقة:
{card}

مصادرها:
{src}

ارفضها ("v":"reject") إن وُجد شيء من هذا:
١) ليست شبهة أو اتهامًا يقوله مخالف: سؤال مستفتٍ عادي، أو خبر، أو كلام الشيخ في غيره حُسب اتهامًا له. (اجعل "kind":"not")
٢) في الرد واقعة أو تاريخ أو اسم أو منصب لا يوجد في المصادر أو يخالف المعلوم يقينًا. وقابل كل واقعة واسم وعدد في البطاقة بالمصادر واحدًا واحدًا، ومنها ما يُذكر في سياق التعداد. وإن أمكن حذف ما لا مصدر له وبقي الرد تامًّا فاحذفه في "fix" ولا ترفض.
٢م) كلام منقول بين «» لا يُذكر قائله: أضف القائل في "fix" من المصدر.
٣) الرد يناقض نفسه، أو يسلّم بالاتهام وهو يظن أنه يرده، أو لا يجيب عن الدعوى نفسها.
٤) نُسب إلى الشيخ أو إلى الدعوة ما لم يقولوه، أو حُذف قيد مؤثر.
٥) النص مبتور لا يتم معناه.
وما كان خطأ لغويًّا أو عبارة ركيكة فأصلحه في "fix" ولا ترفض به: "old" نص البطاقة بحروفه و"new" بدله. ولا تمس الآيات والأحاديث وما بين «».
أخرج JSON وحده:
{{"v": "ok|reject", "kind": "shubha|not", "why": "السبب بإيجاز إن رُفضت", "fix": [{{"old": "", "new": ""}}],
 "claim": "تحرير الدعوى كما يقولها أصحابها بإنصاف في جملة أو جملتين، من المصدر وحده وبلا رد",
 "ax": "واحد من: {ax}", "g": "واحد من: {g}", "w": "من وُجهت إليه، واحد من: {w}", "y": سنة الحدث أو الاتهام إن نُص عليها في المصدر وإلا 0}}"""


def source_text(s, claim=""):
    """نص المصدر في موضع الشبهة وما بعده (ومنه الصفحة التالية، فلا يُبتر الجواب)."""
    if s["k"] == "w": return ""
    pg = [(M.fb_posts().get(s["id"]) or ("",))[0]] if s["k"] == "f" else M.pages_of(s["id"]) if s["k"] == "b" else M.art_pages(s["id"])
    p = int(s.get("p") or 1); L = pg[p - 1:p + 1] if s["k"] == "b" else pg[max(0, p - 1):p + 2]
    t = M.plain("\n".join(re.sub(r"\n_{3,}[\s\S]*$", "", x) for x in L if isinstance(x, str))); i = t.find(claim[:40]) if claim else 0
    return t[max(0, i):max(0, i) + 5200]


def cand(x):
    s, cl = x["src"], x["item"].get("claim") or x["item"]["q"]; c = {"src": {k: s[k] for k in ("k", "id", "p")}, "claim": cl[:900], "kw": x.get("kw") or M.keyterms(cl), "ans": "", "corner": x.get("corner") or "islam"}
    if s["k"] == "w": return c
    for y in M.mine_source(s["k"], s["id"]):
        if norm(y["claim"])[:60] == norm(cl)[:60]: c["claim"] = y["claim"]
    t = source_text(s, c["claim"]); c["ans"] = (t[len(c["claim"]):] if t.startswith(c["claim"][:40]) else t)[:4200]; return c


def card_of(x, num):
    """من صيغة المسودة إلى صيغة البطاقة المنشورة: العزو [[n]]، والمراجع المستعملة وحدها."""
    it = json.loads(json.dumps(x["item"])); ns = {str(c["n"]) for c in it.get("cites") or []}
    def z(v):
        if isinstance(v, str): return re.sub(r"\s*\[+(\d+)\]+", lambda m: " [[%s]]" % m.group(1) if m.group(1) in ns else "", v).replace(" .", ".").strip()
        if isinstance(v, list): return [z(y) for y in v]
        return {k: z(y) for k, y in v.items()} if isinstance(v, dict) else v
    det = next((f["p"] for f in it["folds"] if f["t"] == "الرد التفصيلي"), [])
    o = {"id": "s%d" % num, "num": num, "q": re.sub(r"[.\s]+$", "", it["q"]), "brief": z(it.get("brief") or ""), "flaws": z(it.get("flaws") or []), "folds": [{"t": "الرد التفصيلي", "open": True, "p": z([p for p in det if str(p).strip()])}]}
    L, seen = [], set()
    for c in it.get("cites") or []:
        a = "#/book/%s/%s" % (c["id"], c.get("p") or 1) if c.get("kind") == "library" else c.get("l")
        if not a or a in seen: continue
        seen.add(a); L.append({"t": "%s%s:" % (c.get("t") or "", "، " + c["a"] if c.get("a") else ""), "a": a, "l": "افتح الموضع"})
    if L: o["folds"].append({"t": "الروابط والشواهد", "p": L})
    o.update(cites=it.get("cites") or [], corner=x.get("corner") or it.get("corner") or "islam", relx=[], auto=1, upd=today()); return o


def gate(o):
    """الفحص الآلي قبل المراجعة."""
    det = " ".join(p for p in o["folds"][0]["p"] if isinstance(p, str)); t = json.dumps(o, ensure_ascii=False)
    if not 15 <= len(o["q"]) <= 220: return "صيغة الشبهة غير مضبوطة"
    if len(o["brief"]) < 60: return "لا رد موجز"
    if len(det) < 220: return "الرد التفصيلي ناقص"
    if "[[" not in o["brief"] + det: return "الرد بلا عزو"
    if re.search(r"لم يرد في النصوص|لا يوجد دليل نصي|النصوص المرسلة|الشواهد المرسلة|\[\[(?:S|E\d)", t): return "يتكلم عن النصوص لا عن الشبهة"
    return ""


def main():
    chk = "--check" in sys.argv; dr = J(DR); P = J(CARDS); O = J(ORD); now = time.strftime("%Y-%m-%d"); mx = int(os.environ.get("PUB_MAX", "8"))
    def ripe(x):
        if x["st"] == "draft" and not x.get("of"): return True
        return x["st"] == "held" and x.get("n", 0) < 3 and time.time() - time.mktime(time.strptime(x.get("ha", now), "%Y-%m-%d")) > 7 * 86400
    have = [M.keyterms(i.get("q", ""), 10) for i in P["items"]]
    L = [x for x in dr["items"] if ripe(x)]
    # المرفوض مفتوح للإعادة آخرًا؛ والأولى ما صاغه Gemini، ثم ما يخص الدعوة
    L.sort(key=lambda x: (x["st"] == "held", x["eng"] != "gemini", x.get("corner") != "dawah", x.get("at", "")))
    print("تنتظر النشر:", len(L), "• صاغها Gemini:", sum(x["eng"] == "gemini" for x in L))
    if chk:
        for x in L:
            o = card_of(x, 0); print("-", x["did"], x["eng"], gate(o) or "سليمة آليًّا", "|", o["q"][:80], "| نص المصدر", len(source_text(x["src"], x["item"].get("claim") or "")))
        return
    sw = {}
    try: sw = J(os.path.join(M.ROOT, "data", "switches.json")).get("s") or {}
    except Exception: pass
    if sw.get("all_jobs") is False or sw.get("shubuhat_mine") is False: print("موقوف من المفاتيح"); return
    import tashjir as T
    GR = importlib.util.spec_from_file_location("gr", os.path.join(HERE, "gemini-review.py")); G = importlib.util.module_from_spec(GR); GR.loader.exec_module(G)
    os.environ["AIGW_PRIMARY"] = "0"; os.environ["SDSL_EXPERT"] = "radd"; L = L[:mx]
    redo = [x for x in L if x["eng"] != "gemini" or x["st"] == "held" or gate(card_of(x, 0))]; C = {x["did"]: cand(x) for x in redo}
    if C: M.witnesses(list(C.values()), float(os.environ.get("SHB_SCAN_MIN", "20")))
    pub, rep, brk = 0, [], ""
    def hold(x, why, st="held"): x.update(st=st, h=why, ha=now, n=x.get("n", 0) + 1); rep.append("- لم تُنشر «%s»: %s" % (x["item"]["q"][:70], why)); print(rep[-1], flush=True)
    for x in L:
        ev = []
        if x["did"] in C:
            c = C[x["did"]]; s = c["src"]; t, au = M.label(s["k"], s["id"]); refs = {"S": ("%s — ص %d" % (t, s["p"]), (s["k"], s["id"], s["p"]), au)}
            for i, e in enumerate(c.get("ev", [])[:5]): et, ea = M.label(e["k"], e["id"]); refs["E%d" % (i + 1)] = (et if e["k"] == "f" else "%s — ص %d" % (et, e["p"]), (e["k"], e["id"], e["p"]), ea)
            if s["k"] != "w" and len(c["ans"]) < 200: hold(x, "نص الجواب في المصدر غير كافٍ"); continue
            out, warn = M.draft(c, refs)
            if not out: 
                if len(T.EXH) >= max(1, len(T.KEYS) // 2): brk = "ضاقت حصة Gemini (نفدت مفاتيح الصياغة)"; print(brk); break
                hold(x, "؛ ".join(warn)[:160] or "لم يُصغ لها رد"); continue
            if M.eng_of() != "gemini": brk = "أجاب المحرك المجاني ولم تُصغ Gemini (حصة)"; print(brk); break
            x["item"] = M.to_item(c, out, refs); x["eng"] = "gemini"; ev = [e["q"] for e in c.get("ev", [])[:5]]
        o = card_of(x, max(i["num"] for i in P["items"]) + 1); why = gate(o)
        if why: hold(x, why); continue
        if any(M.jacc(M.keyterms(o["q"], 10), h) >= .6 for h in have): hold(x, "سبق نشر بطاقة فيها", "skip"); continue
        src = "المصدر: " + str(x["src"].get("t")) + " — " + str(x["src"].get("a")) + "\n" + (source_text(x["src"], x["item"].get("claim") or "") or x["item"].get("claim", ""))
        src += "\n\n" + "\n\n".join("شاهد [%s] %s — %s: %s" % (c["n"], c.get("t", ""), c.get("a", ""), next((e for e in ev if norm(c["q"])[:50] in norm(e)), c["q"])[:1800]) for c in o["cites"][1:])
        r = T.gemini(JUDGE.format(card=json.dumps({k: o[k] for k in ("q", "brief", "flaws", "folds")}, ensure_ascii=False), src=src[:22000], ax="، ".join(AX), g="، ".join("%s (%s)" % tuple(g) for g in O["g"]), w="، ".join(WHO)))
        if r is None or T.LAST_ENG[0] != "gemini": brk = "تعذرت مراجعة Gemini (حصة أو قاطع ميزانية)"; print(brk); break
        if not isinstance(r, dict) or r.get("v") not in ("ok", "reject"): hold(x, "رد المراجعة غير صالح"); continue
        if r["v"] == "reject": hold(x, str(r.get("why") or "")[:260], "skip" if r.get("kind") == "not" else "held"); continue
        cites = o.pop("cites"); G.apply_fixes(o, r.get("fix")); o["cites"] = cites  # الاقتباسات تبقى بحروف مصادرها
        if gate(o): hold(x, gate(o)); continue
        cl = str(r.get("claim") or "").strip()
        if 20 <= len(cl) <= 420: o["claim"] = cl
        o["ax"] = [r["ax"] if r.get("ax") in AX else "منهجية"]; g = str(r.get("g") or "").split(" ")[0]; w = r.get("w"); y = r.get("y")
        O["i"][o["id"]] = {k: v for k, v in (("g", g if g in dict(O["g"]) else ""), ("w", w if w in WHO else ""), ("y", y if isinstance(y, int) and 1900 < y <= time.gmtime().tm_year else 0)) if v}
        P["items"].append(o); P["updated"] = today(); have.append(M.keyterms(o["q"], 10)); x.update(st="pub", id=o["id"], pa=now); x.pop("h", None); pub += 1
        W(DR, dr); W(ORD, O); open(CARDS, "w", encoding="utf-8").write(json.dumps(P, ensure_ascii=False, indent=2) + "\n"); rep.append("- نُشرت «%s» https://dawahlibrary.org/shubuhat/%s" % (o["q"][:90], o["id"])); print(rep[-1], flush=True)
    W(DR, dr); print("نُشر:", pub)
    _rp = os.path.join(M.ROOT, ".shubuhat-report.txt")
    if pub:
        open(_rp, "w", encoding="utf-8").write("🛡️ <b>شبهات وردود</b>: نُشرت %d بطاقة، وتعديلها من البطاقة نفسها\n%s" % (pub, "\n".join(r for r in rep if "نُشرت" in r)[:3000]))
    elif L:  # لم يُنشر شيء: يُكتب السبب صريحًا فتصل الرسالة بدل التوقف الصامت
        _why = brk or ("لم تجتز أي مسودة: " + (rep[-1][2:] if rep else "بلا سبب مسجل"))
        open(_rp, "w", encoding="utf-8").write("⚠️ <b>شبهات وردود</b>: لم يُنشر شيء هذه الجولة — %s. المسودات المنتظرة: %d\n%s" % (_why, len(L), "\n".join(rep[-5:])[:1200]))
        print("سبب التوقف:", _why, flush=True)


if __name__ == "__main__": main()
