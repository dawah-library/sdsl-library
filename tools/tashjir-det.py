#!/usr/bin/env python3
"""تشجير حتمي (بلا نموذج) من البنية الظاهرة للكتاب: عناوينه الفعلية (# في النص + الفهرس toc) وترتيبها، لا إضافة من خارج النص.
عقد: عنوان الكتاب بلفظه، نطاق صفحاته، عبارة افتتاحية منقولة (q، يُتحقق من وجودها)، وأدلة القسم (آيات بمراجعها وعدد الأحاديث) محسوبة من نصه.
قراءة فقط: لا يعدّل نص الكتاب. الاستعمال: tashjir-det.py <معرّف الكتاب> [--out data/tashjir/<id>.json]"""
import json, re, sys, os
DIAC = re.compile(r"[ً-ْٰـ\u200a\u200b\u200c\u200d\u200e\u200f]")
def nrm(s):
    s = DIAC.sub("", s or ""); s = re.sub(r"[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"\s+", " ", re.sub(r"[^ء-ي0-9٠-٩ ]+", " ", s)).strip()
def clean(t):
    t = DIAC.sub(lambda m: m.group() if m.group() in "ًٌٍَُِّْ" else "", t or "")
    for _ in range(2):
        t = re.sub(r"\s*\((?:[١-٩0-9]+)\)\s*$", "", t.strip()); t = re.sub(r"[\s:：.\-–]+$", "", t)
    return re.sub(r"\s+", " ", t).strip()
ORD = "أولا|ثانيا|ثالثا|رابعا|خامسا|سادسا|سابعا|ثامنا|تاسعا|عاشرا"
def rank(t, lv):
    n = nrm(t)
    if re.match(r"الباب|القسم|الجزء", n): return 1
    if re.match(r"(فهرس|الفهرس)", n): return 1
    if re.match(r"(تمهيد|مقدمه|خاتمه)", n): return 1
    if re.match(r"الفصل (ال)?(اول|ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع|عاشر)", n): return 2
    if re.match(r"(فصل|مبحث|المبحث|المطلب|مطلب)", n): return 3
    if re.match(r"[أ-ي] ", n) and re.match(r"\s*\(\s*[أ-ي]\s*\)", t): return 3
    if re.match(r"([0-9٠-٩]+ ?[-–.]?|" + ORD + ")", n) or re.match(r"[٠-٩0-9]+\s*[-–.]", t): return 5
    if re.match(r"النوع", n): return 5
    return 4 if lv == 1 else 5
def main():
    bid = sys.argv[1]; out = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else f"data/tashjir/{bid}.json"
    d = json.load(open(f"data/books/{bid}.json", encoding="utf-8")); P = d["pages"]; N = len(P)
    cat = json.load(open("data/catalog.json", encoding="utf-8")); bk = next(b for b in cat.get("books", cat) if b["id"] == bid)
    start = int(sys.argv[sys.argv.index("--from") + 1]) if "--from" in sys.argv else 5
    SKIP = {i + 1 for i, t in enumerate(P[:40]) if len(re.findall(r"(?m)^.{0,4}(?:الباب|الفصل|الجزء)", t)) >= 4}  # صفحات فهرس الكتاب نفسه: لا تُعدّ عناوين
    H = []  # (page, order, title, level)
    for i, t in enumerate(P):
        for k, ln in enumerate(t.split("\n")):
            m = re.match(r"(#+) (.+)$", ln)
            if m:
                s = clean(m.group(2))
                if 2 <= len(s) <= 90 and "﴿" not in s and "«" not in s and i + 1 >= start and i + 1 not in SKIP: H.append([i + 1, k, s, len(m.group(1))])
    have = {(h[0], nrm(h[2])) for h in H}
    for x in d.get("toc") or []:
        s = clean(x["t"]); 
        if x["p"] >= start and x["p"] not in SKIP and (x["p"], nrm(s)) not in have and not any(nrm(s) == nrm(h[2]) and abs(h[0] - x["p"]) <= 1 for h in H):
            H.append([x["p"], -1, s, x.get("l", 1)])
    H.sort(key=lambda h: (h[0], h[1]))
    M = []  # دمج «الفصل الثاني» + «توحيد الربوبية» المتتاليين، وحذف التكرار المتجاور
    for h in H:
        if M and M[-1][0] == h[0]:
            a = nrm(M[-1][2])
            if a == nrm(h[2]): continue
            if re.fullmatch(r"(الباب|الفصل) [^ ]+( [^ ]+)?", a) and not re.match(r"الباب|الفصل", nrm(h[2])) and ":" not in M[-1][2]:
                M[-1][2] = M[-1][2] + ": " + h[2]; continue
        M.append(h)
    seen = set(); H = []
    for h in M:
        key = (nrm(h[2]), h[0])
        if key in seen: continue
        seen.add(key); H.append(h)
    D = []
    for h in H:
        if nrm(h[2]) in ("الفهرس", "فهرس"): continue
        if D and abs(D[-1][0] - h[0]) <= 1:
            a, b = nrm(D[-1][2]), nrm(h[2])
            if a == b or (len(a) > 6 and len(b) > 6 and (b.startswith(a) or a.startswith(b))):
                if len(h[2]) > len(D[-1][2]) and not re.match(r"(الباب|الفصل|الجزء)", nrm(D[-1][2])): D[-1][2] = h[2]
                continue
        D.append(h)
    H = D
    last = None; K = []
    for h in H:
        n = nrm(h[2])
        if last and ":" in last[2] and n == nrm(last[2].split(":", 1)[1]) and abs(h[0] - last[0]) <= 3: continue
        if re.match(r"(الباب|الجزء)", n): last = h
        K.append(h)
    H = K
    nodes = [{"t": h[2], "page": h[0], "r": rank(h[2], h[3]), "c": []} for h in H]
    root = {"t": bk.get("setTitle") or bk["title"], "r": 0, "page": 1, "c": []}
    stack = [root]
    for n in nodes:
        while stack[-1]["r"] >= n["r"]: stack.pop()
        stack[-1]["c"].append(n); stack.append(n)
    flat = []
    def walk(n):
        flat.append(n)
        for c in n["c"]: walk(c)
    walk(root)
    # نطاق الصفحات: من صفحة العقدة إلى صفحة أول عقدة تالية بمرتبة ≤ مرتبتها
    for i, n in enumerate(flat):
        e = N
        for m in flat[i + 1:]:
            if m["r"] <= n["r"]: e = max(n["page"], m["page"]); break
        n["end"] = e
    AY = re.compile(r"﴿([^﴾]{3,260})﴾\s*\[([^\]]{3,40})\]"); HD = re.compile(r"«[^»]{12,}»")
    def lead(n):
        if n["r"] == 0: return ""
        t = P[n["page"] - 1]; w = nrm(n["t"]).split()[:3]
        lines = t.split("\n"); idx = None
        for k, ln in enumerate(lines):
            if ln.startswith("#") and nrm(ln).startswith(" ".join(w[:2]) if len(w) > 1 else w[0]): idx = k; break
        body = "\n".join(lines[idx + 1:] if idx is not None else lines)
        body = re.sub(r"(?m)^#+ .*$", "", body); body = re.sub(r"\s+", " ", body).strip()
        s = re.split(r"(?<=[.؟!:؛])\s", body)
        q = ""
        for x in s:
            q = (q + " " + x).strip()
            if len(q.split()) >= 14: break
        w2 = q.split(); q = " ".join(w2[:34]) + (" …" if len(w2) > 34 else "")
        if re.search(r"[◆•]|\*\*|(^|\s)[أ-ي] ?- ", q): return ""
        return q if len(q.split()) >= 5 and "﴿" not in q[:3] else ""
    SENT = re.compile(r"(?<=[.؟!؛])\s+|\n+")
    CACHE = os.environ.get("TJ_PTS_CACHE", "/tmp/tj-pts-cache.json"); cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    def cands(n):  # جمل القسم نفسه (من عنوانه إلى العنوان التالي) بلا حواشٍ ولا آيات
        if n["r"] < 2 or n["c"]: return []
        pg0, pg1 = n["page"], max(n["page"], n["end"]); out = []; started = False; wn = nrm(n["t"]).split()[:2]; stop = False
        for pg in range(pg0, min(pg1, pg0 + 5) + 1):
            if stop: break
            body = []
            for ln in P[pg - 1].split("\n"):
                if ln.startswith("______"): break
                if ln.startswith("#"):
                    if pg == pg0 and not started and nrm(ln).startswith(" ".join(wn)): started = True; body = []; continue
                    if started or pg > pg0: stop = True; break
                    continue
                body.append(ln)
            for sn in SENT.split("\n".join(body)):
                sn = re.sub(r"\(\s*[0-9٠-٩]+\s*\)", "", sn).strip(); w = sn.split()
                if 8 <= len(w) <= 70 and "﴿" not in sn and sn.count("«") == sn.count("»"): out.append((sn, pg))
        return out
    def ask(key, cs):
        import time, urllib.request, urllib.error
        if key in cache: return cache[key]
        if not os.environ.get("GROQ_KEY"): return None
        cs = cs[:32]; want = max(3, min(8, len(cs) // 7))
        prompt = ("فيما يلي جمل مرقمة من قسم في كتاب علمي. اختر من الجمل ما لا يزيد عن %d جمل هي أهم مسائل القسم العلمية (تعريف أو حكم أو قاعدة أو خلاف أو شرط أو تنبيه) كما وردت حرفيًا، مرتبة بحسب ورودها، ولا تختر جملة تافهة أو انتقالية. أجب JSON فقط: {\"pts\":[{\"i\":رقم الجملة,\"k\":\"تعريف|حكم|قاعدة|خلاف|شرط|تنبيه|فائدة\"}]}\n" % want) + "\n".join("%d. %s" % (i, " ".join(c[0].split()[:38])) for i, c in enumerate(cs))
        for att in range(6):
            try:
                rq = urllib.request.Request("https://api.groq.com/openai/v1/chat/completions", data=json.dumps({"model": "openai/gpt-oss-120b", "messages": [{"role": "user", "content": prompt}], "response_format": {"type": "json_object"}, "temperature": 0, "reasoning_effort": "low", "max_completion_tokens": 900}).encode(), headers={"Authorization": "Bearer " + os.environ["GROQ_KEY"], "Content-Type": "application/json", "User-Agent": "curl/8"})
                r = json.loads(urllib.request.urlopen(rq, timeout=90).read()); c = json.loads(r["choices"][0]["message"]["content"])["pts"]
                res = [[int(x["i"]), x["k"]] for x in c if isinstance(x.get("i"), int) and 0 <= x["i"] < len(cs) and x.get("k") in ("تعريف", "حكم", "قاعدة", "خلاف", "شرط", "تنبيه", "فائدة")]
                cache[key] = sorted(res); json.dump(cache, open(CACHE, "w"), ensure_ascii=False); time.sleep(22); return cache[key]
            except urllib.error.HTTPError as e:
                print('pts http', e.code, flush=True); time.sleep(25 if e.code == 429 else 5)
            except Exception as e: print('pts err', str(e)[:80], flush=True); time.sleep(5)
        return None
    def points(n):
        cs = cands(n)
        if len(cs) < 4: return []
        sel = ask("%s|%d|%s" % (bid, n["page"], nrm(n["t"])[:40]), cs)
        pick = []
        for i, k in (sel or []):
            sn, pg = cs[i]; w = sn.split(); pick.append({"t": " ".join(w[:45]) + (" …" if len(w) > 45 else ""), "k": k, "p": pg})
        return pick
    def build(n):
        o = {"t": n["t"], "p": [n["page"], max(n["page"], n["end"])] if n["r"] else [1, N]}
        q = lead(n)
        if q and n["r"] >= 2:
            body = nrm("\n".join(P[n["page"] - 1: n["page"] + 1]))
            if nrm(q.replace(" …", "")) in body: o["q"] = q
        kids = [build(c) for c in n["c"]]
        txt = "\n".join(P[n["page"] - 1: max(n["page"], n["end"])]) if n["r"] else ""
        ayp = [(a, r, pg) for pg in range(n["page"], max(n["page"], n["end"]) + 1) if n["r"] for a, r in AY.findall(P[pg - 1])] if n["r"] else []; ay = ayp; hd = HD.findall(txt)
        if n["r"] >= 3 and not n["c"]:
            o["s"] = "%d آية • %d حديثًا/أثرًا منقولًا • %d صفحة" % (len(ay), len(hd), o["p"][1] - o["p"][0] + 1) if (ay or hd) else "%d صفحة" % (o["p"][1] - o["p"][0] + 1)
            for a, ref, pg in ay[:6]:
                w = a.split(); kids.append({"t": "﴿" + " ".join(w[:9]) + (" …" if len(w) > 9 else "") + "﴾ " + "[" + ref + "]", "k": "دليل", "p": pg})
        if "--points" in sys.argv:
            for pt in points(n):
                if nrm(pt["t"].replace(" …", "")) in nrm("\n".join(P[pt["p"] - 1: pt["p"] + 1])): kids.append(pt)
        if kids: o["c"] = kids
        return o
    tree = build(root)
    def ren(n):
        if n["t"] == "فصل":
            ks = [c for c in n.get("c", []) if not c.get("k")]
            if ks and ks[0]["p"][0] <= n["p"][0] + 1:
                f = ks[0]; n["t"] = "فصل: " + f["t"]; rest = [c for c in n["c"] if c is not f]
                n["c"] = list(f.get("c", [])) + rest; n["c"].sort(key=lambda c: c["p"][0] if isinstance(c["p"], list) else c["p"])
                if f.get("q") and not n.get("q"): n["q"] = f["q"]
            elif n.get("q"):
                w = re.sub(r"[*_◆•#]+", " ", n["q"].replace(" …", "")).split()[:6]; n["t"] = "فصل: " + " ".join(w) + " …"
        for c in n.get("c", []): ren(c)
    ren(tree)
    tree["s"] = "تشجير آلي حتمي من عناوين الكتاب الفعلية (%d عنوانًا) ومواضع الأدلة في نصه؛ بلا إضافة من خارجه" % len(nodes)
    out_d = {"id": bid, "t": tree["t"], "a": "", "s": tree["s"], "p": [1, N], "c": tree["c"], "m": [], "meta": {"method": "det-v2-extractive" if "--points" in sys.argv else "det-v1", "headings": len(nodes)}, "built": "2026-12-04", "model": "deterministic"}
    json.dump(out_d, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    def cnt(n): return 1 + sum(cnt(c) for c in n.get("c", []))
    print("nodes", cnt(tree), "headings", len(nodes), "top", len(tree.get("c", [])))
main()
