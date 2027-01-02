#!/usr/bin/env python3
"""«السراج في بيان غريب القرآن» (د. محمد بن عبد العزيز الخضيري، دار المنهاج ١٤٣٥هـ) للمصحف الرقمي:
الكتاب جدول في كل صفحة: رقم الآية | الكلمة | معناها، وترويسة السورة أعلى الصفحة. تُقرأ صفحاته من المصورة الخاصة (R2) بـ Gemini
قراءة جدولية (٣ صفحات في الطلب)، ويُتحقق من كل سطر: رقم الآية داخل السورة، والكلمة موجودة في نص الآية من المصحف (بلا تشكيل).
المخرج: data/quran/tafsir/siraj/<سورة>.json = {"آية": [[الكلمة، معناها]...]} و_meta.json (المصدر وما لم يُطابَق).
المتغيرات: SIRAJ_ID (معرّف الكتاب في الفهرس)، SIRAJ_FROM/SIRAJ_TO (نطاق الصفحات)، والعمل يُستأنف من data/quran/tafsir/siraj/_work.json."""
import json, os, re, sys, time, base64, subprocess, tempfile, glob, urllib.request, urllib.error, importlib.util
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); Q = os.path.join(ROOT, "data", "quran"); OUT = os.path.join(Q, "tafsir", "siraj")
from gkeys import keys as _gkeys  # noqa: E402  (tools/gkeys.py)
KEYS = _gkeys("bulk")
MODELS = [m for m in os.environ.get("SIRAJ_MODELS", "gemini-flash-latest,gemini-3.5-flash,gemini-flash-lite-latest").split(",") if m]
DEAD = set(); DEADLINE = time.time() + 60 * float(os.environ.get("SIRAJ_MINUTES", "200"))
PROMPT = ("هذه صفحات من كتاب «السراج في بيان غريب القرآن». كل صفحة جدول من ثلاثة أعمدة (من اليمين): رقم الآية، والكلمة القرآنية بين ﴿ ﴾، ومعناها؛ "
          "وفي أعلى الصفحة اسم السورة (في الصفحة الفردية غالبًا) أو اسم الكتاب. انقل الجدول كله بدقة حرفًا حرفًا، بالتشكيل كما في الصورة، "
          "وأخرج JSON فقط: {\"pages\": [{\"sura\": \"اسم السورة في الترويسة إن وُجد وإلا \\\"\\\"\", \"start\": \"اسم سورة تبدأ داخل الصفحة إن وُجد عنوانها\", "
          "\"rows\": [{\"a\": رقم الآية, \"w\": \"الكلمة بلا الأقواس\", \"m\": \"المعنى\", \"s\": \"اسم السورة إن بدأت سورة جديدة قبل هذا السطر وإلا \\\"\\\"\"}]}]} "
          "بترتيب الصفحات المعطاة. السطر الذي يكمل معنى السطر السابق يُضم إليه. لا تضف شيئًا من عندك، ولا تنقل المقدمات والفهارس.")
DIA = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]")
AR = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
def nz(s): s = DIA.sub("", s or ""); s = re.sub("[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي"); return re.sub(r"[^ء-ي ]", " ", s).split()
def jl(p, d):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d
def js(p, o): os.makedirs(os.path.dirname(p), exist_ok=True); json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
def gem(imgs):
    parts = [{"text": PROMPT}] + [{"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(open(i, "rb").read()).decode()}} for i in imgs]
    body = json.dumps({"contents": [{"parts": parts}], "generationConfig": {"temperature": 0, "responseMimeType": "application/json"}}).encode()
    for m in MODELS:
        for k in KEYS:
            if (m, k) in DEAD: continue
            try:
                req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % m, data=body, headers={"content-type": "application/json", "x-goog-api-key": k})
                j = json.load(urllib.request.urlopen(req, timeout=300))
                t = "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"])
                return json.loads(t[t.find("{"): t.rfind("}") + 1])
            except urllib.error.HTTPError as e:
                if e.code in (429, 403, 404): DEAD.add((m, k))
            except Exception: pass
    return None
def main():
    names = {}
    for s in json.load(open(os.path.join(Q, "quran.json"), encoding="utf-8"))["suras"]:
        n = " ".join(nz(s["name"])).replace("سوره ", ""); names[n] = s["n"]; names[re.sub(r"^ال", "", n)] = s["n"]
    ayat = {s["n"]: s["ayat"] for s in json.load(open(os.path.join(Q, "quran.json"), encoding="utf-8"))["suras"]}
    sid = lambda x: names.get(" ".join(nz(x)).replace("سوره ", "")) or names.get(re.sub(r"^ال", "", " ".join(nz(x)).replace("سوره ", ""))) if x else None
    W = jl(os.path.join(OUT, "_work.json"), {"pages": {}})
    # الطريق الأول بلا حصة: نص الكتاب المحوَّل المدقق (جداول «الآية | الكلمة | معناها» وعناوين «# سورة …»)
    cat0 = jl(os.path.join(ROOT, "data", "catalog.json"), {"books": []})
    bk = next((x for x in cat0["books"] if "غريب" in (x.get("title") or "") and "السراج" in (x.get("title") or "") and x.get("ocr")), None)
    txt = jl(os.path.join(ROOT, "data", "books", (bk or {}).get("id", "_") + ".json"), {}).get("pages") if bk else None
    if txt and not os.environ.get("SIRAJ_PDF") and not (bk.get("unrev") or 0):
        W = {"pages": {}, "src": "text"}
        for i, pg in enumerate(txt):
            if not isinstance(pg, str): continue
            heads = [re.sub(r"^[@#*\s]+|[@*\s]+$", "", l) for l in pg.split("\n") if "|" not in l and re.match(r"^\s*سوره ", " ".join(nz(l)))]
            rows = []
            for l in pg.split("\n"):
                c = [x.strip() for x in l.strip().strip("|").split("|")]
                if len(c) < 3 or not re.search(r"[\d٠-٩]", c[0]) or re.match(r"^:?-+", c[0]): continue
                a = re.sub(r"[^\d٠-٩]", "", c[0]).translate(AR)
                if a: rows.append({"a": int(a), "w": c[1].strip(" ﴿﴾"), "m": " | ".join(c[2:]).strip(), "s": ""})
            if rows or heads: W["pages"][str(i + 1)] = {"sura": heads[0] if heads else "", "start": heads[-1] if heads else "", "rows": rows, "heads_all": heads}
        # السورة لكل سطر: إذا رجع رقم الآية إلى ما دونه بدأت السورة التالية من عناوين الصفحة
        prev = None
        for k in sorted(W["pages"], key=int):
            pg = W["pages"][k]; H = list(pg.get("heads_all") or [])
            for r in pg["rows"]:
                if (prev is None or r["a"] < prev) and H: r["s"] = H.pop(0)
                prev = r["a"]
            pg["sura"] = pg["start"] = ""  # العناوين نُقلت إلى الأسطر
        print("من نص الكتاب:", len(W["pages"]), "صفحة،", sum(len(v["rows"]) for v in W["pages"].values()), "سطرًا")
        txt_mode = True
    else: txt_mode = False
    with tempfile.TemporaryDirectory() as tmp:
      if not txt_mode:
          bid = os.environ.get("SIRAJ_ID", "")
          if not bid and not os.environ.get("SIRAJ_PDF"):  # يُعرف الكتاب بعنوانه بعد رفعه من «الإدارة ← كتاب مصور»
              cat = jl(os.path.join(ROOT, "data", "catalog.json"), {"books": []})
              b = next((x for x in cat["books"] if "غريب" in (x.get("title") or "") and "السراج" in (x.get("title") or "") and x.get("pdf")), None)
              if not b: print("لم يُرفع كتاب السراج بعد"); return
              bid = b["id"]
              if jl(os.path.join(OUT, "_meta.json"), {}).get("done"): print("اكتمل استخراج السراج"); return
          if os.environ.get("SIRAJ_PDF"): pdf = os.environ["SIRAJ_PDF"]
          else:
              spm = importlib.util.spec_from_file_location("pm", os.path.join(ROOT, "tools", "pdf-match.py")); pm = importlib.util.module_from_spec(spm); spm.loader.exec_module(pm)
              pdf = pm.get_pdf(bid, tmp)
          n = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout).group(1))
          a0, z0 = int(os.environ.get("SIRAJ_FROM", "1")), int(os.environ.get("SIRAJ_TO", str(n)))
          todo = [p for p in range(a0, z0 + 1) if str(p) not in W["pages"]]
          for k in range(0, len(todo), 3):
              if time.time() > DEADLINE or (KEYS and len(DEAD) >= len(KEYS) * len(MODELS)): break
              grp = todo[k:k + 3]; imgs = []
              for p in grp:
                  base = os.path.join(tmp, "p%d" % p); subprocess.run(["pdftoppm", "-f", str(p), "-l", str(p), "-r", "130", "-jpeg", "-singlefile", pdf, base], check=True); imgs.append(base + ".jpg")
              r = gem(imgs)
              if not r: print("  تعذّر", grp, flush=True); continue
              for p, pg in zip(grp, (r.get("pages") or []) + [{}] * 3): W["pages"][str(p)] = pg
              js(os.path.join(OUT, "_work.json"), W); print("  ص", grp, sum(len((W["pages"][str(p)] or {}).get("rows") or []) for p in grp), "سطرًا", flush=True)
    # الطريق من نص الكتاب: سور كل صفحة من فهرس المطبوع، والآية برقمها، فإن أخطأ الرقم فأقرب آية بعد ما سبق فيها الكلمة
    out, cur, miss, okn = {}, None, [], 0
    sk = lambda x: re.sub("[ءاوي]", "", x)  # هيكل الحروف: الرسم العثماني يحذف الألف والواو والياء والهمزة أحيانًا
    def has(s_, a_, w_):
        if s_ not in ayat or not 1 <= a_ <= len(ayat[s_]): return False
        Y = nz(ayat[s_][a_ - 1]); J_ = sk(" ".join(Y)); H = {sk(y) for y in Y}; N = [sk(x) for x in nz(w_)[:2]]; G = [x for x in N if len(x) > 1]
        return all(x in J_ for x in G) if G else bool(N) and all(x in H for x in N)
    if txt_mode:
        toc = [(sid(x["t"]), x["p"]) for x in jl(os.path.join(ROOT, "data", "books", bk["id"] + ".json"), {}).get("toc") or [] if sid(x["t"])]
        idx = [(int(n.translate(AR)), int(q.translate(AR))) for pg in txt[-8:] if isinstance(pg, str) for n, q in re.findall(r"\|\s*([٠-٩\d]+)\s*\|\s*(?:سُ?ورَ?ةُ?)[^|]*\|\s*([٠-٩\d]+)\s*(?=\|)", pg)]  # فهرس السور المطبوع آخر الكتاب: رقم السورة وصفحتها
        st = {s: q for s, q in idx if 1 <= s <= 114}; [st.setdefault(s, p) for s, p in toc]; print("سور الفهرس:", len(st), [s for s in range(1, 115) if s not in st], [s for s in range(2, 115) if s in st and s - 1 in st and st[s] < st[s - 1]])
        prev = (1, 0); fixed = 0
        for p in sorted(W["pages"], key=int):
            P = int(p); S = [s for s in sorted(st) if st[s] <= P and all(st[z] >= P for z in st if z == s + 1)]
            for row in W["pages"][p].get("rows") or []:
                a, w, m = int(row["a"]), str(row["w"]).strip(" ﴿﴾()"), str(row["m"]).strip()
                if not w or not m or re.match(r"\[?[آا]ياتها|سور[ةه] ", DIA.sub("", w)): continue
                C = [(s, a) for s in S if has(s, a, w) and (s, a) >= (prev[0], prev[1] - 1)]
                if not C: C = [(s, k) for s in S for k in range(1, len(ayat[s]) + 1) if prev <= (s, k) and (s > prev[0] or k <= prev[1] + 12) and len(sk("".join(nz(w)))) > 2 and has(s, k, w)][:1]; fixed += bool(C)
                if not C: miss.append([P, prev[0], a, w]); continue
                s, k = C[0]; prev = max(prev, (s, k)); out.setdefault(s, {}).setdefault(str(k), []).append([w, m]); okn += 1
        print("رُدّ رقمها إلى موضع الكلمة:", fixed)
    else:
      for p in sorted(W["pages"], key=int):
        pg = W["pages"][p] or {}
        if sid(pg.get("start") or ""): pass
        elif sid(pg.get("sura") or ""): cur = cur if cur and cur > sid(pg["sura"]) else sid(pg["sura"])
        for row in pg.get("rows") or []:
            if sid(row.get("s") or "") : cur = sid(row["s"])
            elif sid(pg.get("start") or "") and cur and sid(pg["start"]) > cur and int(str(row.get("a") or 0).translate(AR) or 0) == 1: cur = sid(pg["start"])
            try: a = int(str(row.get("a")).translate(AR))
            except Exception: continue
            w, m = str(row.get("w") or "").strip(" ﴿﴾()"), str(row.get("m") or "").strip()
            if not cur or not w or not m: continue
            s = cur
            if not has(s, a, w) and has(s + 1, a, w): s = cur = s + 1  # لعل السورة تغيّرت
            if not has(s, a, w): miss.append([p, s, a, w]); continue
            out.setdefault(s, {}).setdefault(str(a), []).append([w, m]); okn += 1
    for s, d in out.items(): js(os.path.join(OUT, "%d.json" % s), d)
    js(os.path.join(OUT, "_meta.json"), {"src": "السراج في بيان غريب القرآن، د. محمد بن عبد العزيز الخضيري، دار المنهاج، الرياض، ط١ ١٤٣٥هـ", "rows": okn, "suras": len(out), "miss": miss[:500], "pages": len(W["pages"]), "done": 1 if W.get("src") == "text" or len(W["pages"]) >= int(n) - 2 else 0, "via": W.get("src", "images")})
    print("السور:", len(out), "الأسطر المطابقة:", okn, "غير المطابقة:", len(miss))
if __name__ == "__main__":
    main()
