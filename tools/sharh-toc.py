#!/usr/bin/env python3
"""فهرس قراءة «شرح السنة» للزائر: data/sharh/toc.json
الأحاديث المشروحة مرتبة على كتب الصحيح وأبوابه، بلا المحجوب (hold) الذي ينتظر إعادة الشرح.
البنية: {n, h, b:[{b, t, c:[{c: اسم الكتاب, i:[[رقم الحديث, معرّف الشرح, ملفه, الطرف, الصحابي, الباب]]}]}]}
وbk/<كتاب>.json (وفيه سابع: رقم الموضع الأول إن تكرر الحديث في باب آخر) لسائر الكتب التسعة (طلب المدير ١ يناير ٢٠٢٧): الشرح نفسه على ترتيب كل كتاب رُويَ فيه الحديث، برقمه ولفظه فيه؛ وعدد كل كتاب في toc.json (k).
يستدعيه tools/sharh-ai.py بعد كل جولة، ويُشغَّل وحده: python3 tools/sharh-toc.py"""
import glob, json, os, re
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = os.path.join(R, "data", "sharh")
K = os.path.join(R, "data", "hadith", "k")
ORDER = ["bukhari", "muslim", "abudawud", "nasai", "tirmidhi", "ibnmajah", "musnadahmad", "muwatta", "darimi"]
jl = lambda p, d: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d

def tarf(x, any_=0):
    """طرف الحديث للعرض: بلا أقواس ولا أرقام؛ والإسناد وحده لا يصلح طرفًا."""
    t = re.sub(r"^[\s\d٠-٩/.\-–()]+", "", x[6] or ""); t = re.sub(r"[()«»\"]", "", t).strip(" .،:")
    return t if any_ or (len(t) > 12 and len(re.findall(r"(?:^|\s)عن\s", t)) < 2 and not re.match(r"(و?حدثن|اخبرن|أخبرن|انبان|تابعه|وقال)", t)) else ""

NRM = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه", "ؤ": "و", "ئ": "ي"})
def shown(m, t):
    """الطرف بنصه المشكول من المتن: يُعثر على أول كلمات الطرف المجرد في المتن ثم تؤخذ منه نحو ١٤ كلمة."""
    W = re.sub(r"[()«»\"]", " ", m or "").split(); N = [re.sub(r"[^ء-ي]", "", w).translate(NRM) for w in W]
    k = [x for x in (re.sub(r"[^ء-ي]", "", w).translate(NRM) for w in t.split()) if x]
    I = [i for i, x in enumerate(N) if x]; V = [N[i] for i in I]
    for z in (4, 3, 2):
        for off in (0, 1, 2):
            s = k[off:off + z]
            if len(s) < z: continue
            for a in range(len(V) - z + 1):
                if V[a:a + z] == s: 
                    s2 = " ".join(W[I[a]:I[a] + 18]); c = s2.find("ﷺ:")  # «قال رسول الله ﷺ:» مقدمة لا طرف
                    if 0 <= c < 60: s2 = s2[c + 2:]
                    return " ".join(s2.split()[:14]).strip(" .،:-")
    return t

DIA = re.compile(r"[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]")
def plain(t): return re.sub(r"\s+", " ", re.sub(r"[^ء-ي ]", " ", DIA.sub("", (t or "").replace("ﷺ", " "))).translate(NRM)).strip()

def sindex(C, IT, POS):
    """فهرس ألفاظ البحث لكل كتاب: sx/<كتاب>.json = {معرّف الشرح: ألفاظ الحديث برواياته كلها متصلةً، بلا تشكيل}."""
    MT, out = {}, {}
    for cid, fn in C.items():
        rec, seen, tx = jl(os.path.join(S, "c", fn + ".json"), {}).get(cid) or {}, set(), []
        for b, n in rec.get("riw") or rec.get("mem") or []:
            if n not in POS.get(b, {}): continue
            g = POS[b][n] // 500
            if (b, g) not in MT: MT[b, g] = jl(os.path.join(K, b, "m%d.json" % g), {})
            m = plain(MT[b, g].get(n))[:2500]; new = [w for w in m.split() if w not in seen]
            if tx and len(new) < 2: continue  # رواية لا تزيد لفظًا
            seen.update(new); tx.append(m)
        out.setdefault(cid.split(":")[0], {})[cid] = " | ".join(tx[:6])
    os.makedirs(os.path.join(S, "sx"), exist_ok=True)
    for b, d in out.items():
        with open(os.path.join(S, "sx", b + ".json"), "w", encoding="utf-8") as fh: json.dump(d, fh, ensure_ascii=False, separators=(",", ":"))

def perbook(C, IT, POS):
    """لكل كتاب غير البخاري: مواضع كل حديث مشروح فيه، على كتبه وأبوابه. وإن تكرر في الكتاب ظهر في كل باب رُوي فيه (ق-١٠٣)،
    ومعه رقم موضعه الأول؛ ولا يُكرر في الباب الواحد لاختلاف الطرق. والعدد (k) بالشروح لا بالمواضع."""
    K_ = []; os.makedirs(os.path.join(S, "bk"), exist_ok=True)
    for b in ORDER[1:]:
        D = jl(os.path.join(K, b + ".json"), {}); M = jl(os.path.join(S, "map", b + ".json"), {}); ch, seen, MT, kt, at = [], {}, {}, 0, set()
        for i, x in enumerate(D.get("items") or []):
            bab = "" if b == "musnadahmad" else x[4] or ""  # المسند على الصحابة لا على الأبواب
            kt = kt or bool(x[3]); e = M.get(str(x[0]))
            if not e or e[0] not in C or (e[0], x[3], bab) in at: continue
            g = i // 500
            if g not in MT: MT[g] = jl(os.path.join(K, b, "m%d.json" % g), {})
            m = MT[g].get(str(x[0]))
            if not plain(m): continue
            at.add((e[0], x[3], bab)); name = (x[3] or "").strip(" .") or ("المقدمة" if not kt and any(y[3] for y in D["items"]) else "")
            if not ch or ch[-1]["c"] != name: ch.append({"c": name, "i": []})
            ch[-1]["i"].append([str(x[0]), e[0], C[e[0]], shown(m, tarf(x) or tarf(x, 1)), x[5] or "", bab] + ([seen[e[0]]] if e[0] in seen else [])); seen.setdefault(e[0], str(x[0]))
        with open(os.path.join(S, "bk", b + ".json"), "w", encoding="utf-8") as fh: json.dump({"b": b, "t": D.get("t") or b, "c": ch}, fh, ensure_ascii=False, separators=(",", ":"))
        if seen: K_.append([b, D.get("t") or b, len(seen)])
    return K_

def main():
    C, held = {}, 0
    for f in sorted(glob.glob(os.path.join(S, "c", "*.json"))):
        fn = os.path.basename(f)[:-5]
        for cid, c in jl(f, {}).items():
            if c.get("hold"): held += 1
            elif c.get("s"): C[cid] = fn
    seen, out, IT, POS, MT = set(), [], {}, {}, {}
    for b in ORDER:
        D = jl(os.path.join(K, b + ".json"), {}); M = jl(os.path.join(S, "map", b + ".json"), {}); ch = []; IT[b] = {str(y[0]): y for y in D.get("items") or []}; POS[b] = {str(y[0]): i for i, y in enumerate(D.get("items") or [])}
        for x in D.get("items") or []:
            e = M.get(str(x[0]))
            if not e or e[0] in seen or e[0] not in C: continue
            seen.add(e[0]); name = (x[3] or ("بدء الوحي" if b == "bukhari" else D.get("t") or b)).strip(" .")
            ys = [y for y in [x] + [IT[b].get(n) for n in M if M[n][0] == e[0]] if y]
            y = next((y for y in ys if tarf(y)), x); g = POS[b][str(y[0])] // 500
            if (b, g) not in MT: MT[b, g] = jl(os.path.join(K, b, "m%d.json" % g), {})
            tr = shown(MT[b, g].get(str(y[0])), tarf(y) or tarf(y, 1))
            if not ch or ch[-1]["c"] != name: ch.append({"c": name, "i": []})
            ch[-1]["i"].append([str(x[0]), e[0], C[e[0]], tr, x[5] or "", x[4] or ""])
        if ch: out.append({"b": b, "t": D.get("t") or b, "c": ch})
    o = {"n": len(seen), "h": held, "k": perbook(C, IT, POS), "b": out}
    with open(os.path.join(S, "toc.json"), "w", encoding="utf-8") as fh: json.dump(o, fh, ensure_ascii=False, separators=(",", ":"))
    sindex(C, IT, POS)
    print("فهرس شرح السنة: %d شرحًا منشورًا، %d محجوبًا لإعادة الشرح، %d بلا موضع" % (len(seen), held, len(set(C) - seen)))
    return o
if __name__ == "__main__": main()
