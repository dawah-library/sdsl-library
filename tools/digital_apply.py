#!/usr/bin/env python3
"""نص كتاب مصور من نسخته الإلكترونية الموثقة في «تراث» (نص المكتبة الشاملة)، موزَّعًا على صفحات مصورتنا، بلا نموذج ولا حصة.

  python3 tools/digital_apply.py <معرّفنا>:<رقم الكتاب في turath>[:<المجلد فيه>] …      (--dry للعرض بلا كتابة)

تُكتب الصفحة التي وافقت نصنا المستخرج من صورتها (hit ≥ MIN_HIT)، وتخرج من طابور القراءة على الصور (lite وunrev)؛
وما لم يوافق يبقى كما هو وينتظر القراءة. ويُرد الكتاب كله إن كانت الموافقة العامة ضعيفة: طبعة أخرى أو كتاب آخر.
الظهور بعد ذلك لـtools/textgate.py وحده. والأصل محفوظ في تاريخ المستودع، والصفحات المكتوبة في dverified.
التوزيع: tools/digital_place.py. التشغيل: digital-match.yml بمدخل replace."""
import html, json, os, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); sys.path.insert(0, HERE)
MIN_HIT, MIN_ALL, MAX_LOST = 0.5, 0.75, 0.03
UA = {"User-Agent": "Mozilla/5.0 (compatible; DawahLibraryBot/1.0; +https://dawahlibrary.org)"}
# رموز الثناء في «تراث» لا ترسمها خطوط الأجهزة كلها
HON = {"\ufd40": "رحمه الله", "\ufd41": "رضي الله عنه", "\ufd42": "رضي الله عنها", "\ufd43": "رضي الله عنهم", "\ufd44": "رضي الله عنهما", "\ufd45": "رضي الله عنهن",
       "\ufd47": "عليه السلام", "\ufd48": "عليهم السلام", "\ufd49": "عليهما السلام", "\ufd4a": "عليه الصلاة والسلام", "\ufd4c": "صلى الله عليه وآله وسلم",
       "\ufd4d": "عليها السلام", "\ufd4e": "تبارك وتعالى", "\ufd4f": "رحمهم الله", "\ufdfe": "سبحانه وتعالى", "\ufdff": "عز وجل"}

# عبارة دخيلة وضعها ناسخ النص مكان غيرها، ثبتت بمقابلة صفحاتنا: {رقم تراث: [(الدخيل، الصواب)]}
FIX = {"36157": [("سدد خطاكم", "رضي الله عنه")]}


def fetch(tid):
    def one(pg):
        for i in range(6):
            try: return json.loads(urllib.request.urlopen(urllib.request.Request("https://api.turath.io/page?book_id=%s&pg=%d" % (tid, pg), headers=UA), timeout=30).read())
            except urllib.error.HTTPError as e:
                if e.code == 404: return {}
            except Exception: pass
            time.sleep(1.5 * (i + 1))
        raise SystemExit("::error::تعذر جلب الصفحة %d من %s: لا يُكتب نص ناقص" % (pg, tid))
    out, pg = [], 1
    with ThreadPoolExecutor(6) as ex:
        while pg < 6000:
            L = list(ex.map(one, range(pg, pg + 60))); pg += 60
            for d in L:
                m = json.loads(d.get("meta") or "{}")
                if (d.get("text") or "").strip(): out.append({"text": d["text"], "page": m.get("page"), "vol": str(m.get("vol") or "")})
            if not any((d.get("text") or "").strip() for d in L): return out
    return out


def prep(t):
    """نص الصفحة الرقمية بصيغة الموقع: العنوان سطر بـ#، بلا وسوم، ورموز الثناء بألفاظها."""
    t = re.sub(r"<span[^>]*data-type=['\"]title['\"][^>]*>(.*?)</span>", lambda m: "\n# " + re.sub(r"<[^>]+>", "", m.group(1)).strip().strip("[]").strip() + "\n", t, flags=re.S)
    t = html.unescape(re.sub(r"<[^>]+>", "", re.sub(r"<br\s*/?>", "\n", t)))
    for k, v in HON.items(): t = t.replace(k, " " + v + " ")
    t = re.sub(r"(\[([^\]\[]{3,40})\])\s*\(([^()]{3,40})\)", lambda m: m.group(1) if _k(m.group(2)) == _k(m.group(3)) else m.group(0), t)  # العزو مكرر في الأصل
    return re.sub(r"\n{2,}", "\n", re.sub(r"[ \t]+", " ", t)).strip()


_k = lambda s: re.sub(r"[^\w]", "", s)


def dedup(t):
    """العناوين يكررها الأصل في أول الكلام بعدها: يُرفع المكرر وحده، بلفظه وترتيبه."""
    from digital_place import key
    L, out = t.split("\n"), []; i = 0
    while i < len(L):
        h = []
        while i < len(L) and L[i].startswith("# "): h.append(L[i]); i += 1
        if not h: out.append(L[i]); i += 1; continue
        out += h
        for H in ([x for y in h for x in y[2:].split()], h[-1][2:].split()):
            want = [key(w) for w in H if key(w)]; j, k, got = i, 0, 0; rest = None
            while j < len(L) and got < len(want) and not L[j].startswith("____"):
                W = L[j].split(); k = 0
                while k < len(W) and got < len(want) and key(W[k]) in ("", want[got]): got += bool(key(W[k])); k += 1
                if got == len(want): rest = " ".join(W[k:]).lstrip(" .:،-"); break
                if k < len(W): break
                j += 1
            if want and rest is not None:
                i = j + 1
                if rest: out.append(rest)
                break
    return "\n".join(out)


def tidy(T):
    """العنوان الواقع آخر الصفحة بلا نص بعده هو أول الصفحة التالية."""
    for i in range(len(T) - 1):
        body, sep, notes = T[i].partition("\n____")
        L = body.rstrip().split("\n"); up = []
        while len(L) > 1 and L[-1].lstrip().startswith("# "): up.insert(0, L.pop())
        if up:
            j = next((j for j in range(i + 1, len(T)) if T[j].strip()), None)
            if j is not None: T[j] = "\n".join(up) + "\n" + T[j]; T[i] = "\n".join(L) + sep + notes
    return [re.sub(r" +([،؛:.؟!])", r"\1", re.sub(r" {2,}", " ", t)).strip() for t in T]


def garbled(run, b, least=0.5):
    """هل العبارة قراءة مشوهة لكلام موجود؟ أعلى محاذاة مرتبة لكلماتها في موضع واحد من النص الإلكتروني (قيس الحد على ثلاثة كتب)."""
    from digital_place import sim
    R = [w for w in run if len(w) > 2]; w = len(run) + 2; V = {x: [sim(r, x) for r in R] for x in set(b)}
    for j, x in enumerate(b):
        if not any(V[x]): continue
        W = b[j:j + w]; S = [0.0] * (len(W) + 1)
        for i in range(len(R)):
            p = S[:]
            for q, y in enumerate(W): S[q + 1] = max(p[q + 1], S[q], p[q] + V[y][i])
        if S[-1] >= least * len(R): return True
    return False


def missing(old, near, known, n=5):
    """كلام سليم متصل في صفحتنا (n كلمات فأكثر يعرفها المعجم) لا يوجد في النص الإلكتروني: سقط أو طبعة أخرى. → أول عبارة منه."""
    from digital_place import key
    a = [k for k in map(key, (old or "").split()) if len(k) > 1]; b = [k for k in map(key, near.split()) if len(k) > 1]; V = set(b); run = []
    G = {tuple(b[i:i + 2]) for i in range(len(b) - 1)}
    for i, w in enumerate(a + [""]):
        hit = w in V and (tuple(a[i:i + 2]) in G or tuple(a[max(0, i - 1):i + 1]) in G)
        if w and not hit and w in known: run.append(w); continue
        if len(run) >= n and sum(len(w) > 2 for w in run) >= n and not garbled(run, b): return " ".join(run)
        run = []
    return ""


def grams(T):
    import collections; from digital_place import key
    return collections.Counter(g for t in T for w in [[k for k in map(key, (t or "").split()) if k]] for g in zip(w, w[1:]))


def strange(new, old, least=8):
    """عبارات تكررت في النص الإلكتروني ولا تكاد توجد في صفحاتنا ولا في سائر الكتب: استبدال آلي أفسد الأصل («سدد خطاكم» مكان «رضي الله عنه»)."""
    a, b = grams(new), grams(old); L, R = {}, {}
    for (x, y), c in a.items(): L[x] = L.get(x, 0) + c; R[y] = R.get(y, 0) + c
    # والدخيل كلمتاه متلازمتان لا تفترقان، بخلاف تجاور كلمات الكتاب نفسه
    C = {g for g, c in a.items() if c >= least and b[g] <= c // 20 and c >= 0.8 * max(L[g[0]], R[g[1]])}
    for t in corpus() if C else ():
        C -= set(grams([t]))
        if not C: break
    return sorted((" ".join(g), a[g]) for g in C)


def corpus(books=70):
    """صفحات الكتب الإلكترونية (بلا مصورة)."""
    n = 0
    for b in json.load(open(os.path.join(ROOT, "data", "catalog.json"), encoding="utf-8"))["books"]:
        f = os.path.join(ROOT, "data", "books", b["id"] + ".json")
        if b.get("pdf") or b.get("ocr") or b.get("lite") or not os.path.exists(f): continue
        yield from json.load(open(f, encoding="utf-8")).get("pages") or []; n += 1
        if n >= books: return


def lex(min_n=12):
    """ألفاظ شائعة في الكتب الإلكترونية وحدها، فلا يدخلها تشويه القراءة الآلية."""
    import collections; from digital_place import key
    c = collections.Counter(w for t in corpus() for w in re.sub("[\u0610-\u061a\u064b-\u065f\u0670\u0640]", "", t).split())
    k = collections.Counter()
    for w, x in c.items(): k[key(w)] += x
    return {w for w, x in k.items() if x >= min_n}


def merge(sh, rows, tid, known=(), log=None):
    """يكتب في الكتاب ما وافق بلا سقط. → أرقام الصفحات المكتوبة من الصفر"""
    P = sh["pages"]; wait = set(sh.get("lite") or []) | set(sh.get("unrev") or []); done = []
    new = [dedup(t) for t in tidy([r["text"] for r in rows])]
    for i, r in enumerate(rows):
        if i in wait and r["n"] >= 15 and r["hit"] >= MIN_HIT:
            m = missing(P[i], " ".join(x["text"] for x in rows[max(0, i - 1):i + 2]), known)
            if m: (log if log is not None else []).append((i + 1, m)); continue
            P[i] = new[i]; done.append(i)
        elif i in wait and not (P[i] or "").strip() and r["n"] == 0: done.append(i)  # صفحة بيضاء في المطبوع
    S = set(done)
    for k in ("lite", "unrev", "focus"):
        if isinstance(sh.get(k), list): sh[k] = [i for i in sh[k] if i not in S]
    dv = sh.setdefault("dverified", {})
    for i in done: dv[str(i)] = {"t": str(tid), "cov": rows[i]["hit"]}
    if not sh.get("toc"): sh["toc"] = [{"t": l[2:].strip(), "p": i + 1} for i in done for l in P[i].split("\n") if l.startswith("# ") and len(l) > 4]
    return done


def main():
    from digital_place import place
    dry = "--dry" in sys.argv; got, K = {}, None; cp = os.path.join(ROOT, "data", "catalog.json"); bad = 0
    for a in [x for x in sys.argv[1:] if not x.startswith("--")]:
        bid, tid, vol = (a.split(":") + [""])[:3]; p = os.path.join(ROOT, "data", "books", bid + ".json"); sh = json.load(open(p, encoding="utf-8"))
        dig = [{**d, "text": prep(d["text"])} for d in got.setdefault(tid, got.get(tid) or fetch(tid)) if not vol or d["vol"] == vol]
        for x, y in FIX.get(tid, []):
            for d in dig: d["text"] = re.sub(r"\s+".join(map(re.escape, x.split())), y, d["text"])
        if not dig: print("::error::%s: لا نص في تراث %s %s" % (bid, tid, vol)); bad = 1; continue
        rows, lost, st = place(sh["pages"], dig); R = [r for r in rows if r["n"] >= 25]
        ok = sum(r["hit"] >= MIN_HIT for r in R) / max(1, len(R)); al = st["aligned"] / max(1, st["digital_words"])
        print("%s ← تراث %s: صفحات موافقة %.0f٪، كلمات موافقة %.0f٪، حواشٍ لم توضع %d" % (bid, a, 100 * ok, 100 * al, len(lost)))
        if ok < MIN_ALL or al < 0.6: print("::error::%s: الموافقة ضعيفة (طبعة أخرى أو كتاب آخر)، فلم يُكتب شيء" % bid, flush=True); bad = 1; continue
        odd = strange([r["text"] for r in rows], sh["pages"])
        if odd: print("::error::%s: عبارات دخيلة متكررة في النص الإلكتروني، تُراجع وتُضاف إلى FIX: %s؛ لم يُكتب شيء" % (bid, odd[:12]), flush=True); bad = 1; continue
        K = K or lex(); lost = []; done = merge(sh, rows, tid, K, lost)
        print("صفحات فيها عندنا ما ليس في النص الإلكتروني (لم تُمس): %d\n  %s" % (len(lost), "\n  ".join("ص %d: %s" % x for x in lost[:8])))
        if len(lost) > MAX_LOST * len(R): print("::error::%s: السقط كثير، فالنص الإلكتروني من طبعة أخرى؛ لم يُكتب شيء" % bid); bad = 1; continue
        print("كُتبت %d صفحة من %d، وبقي للقراءة %d، وعناوين الفهرس %d" % (len(done), len(rows), len(set(sh.get("lite") or []) | set(sh.get("unrev") or [])), len(sh.get("toc") or [])))
        if dry: json.dump(sh, open("/tmp/%s.json" % bid, "w", encoding="utf-8"), ensure_ascii=False); continue
        json.dump(sh, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        cat = json.load(open(cp, encoding="utf-8")); b = next(x for x in cat["books"] if x["id"] == bid)
        b["lite"], b["unrev"] = len(sh.get("lite") or []), len(sh.get("unrev") or []); b["dmatch"] = {"t": str(tid), "n": len(done)}
        b["source"] = re.sub(r"، النص قيد التحويل|\s*— نص محوَّل آليًا.*$", "", b.get("source") or "نسخة مصورة") + " — نص %d صفحة منها من نسخة المكتبة الشاملة (تراث، كتاب %s) موزَّعًا على صفحات المصورة بالمطابقة، والباقي محوَّل آليًا" % (len(done), tid)
        cat["version"] = int(time.time() * 1000); json.dump(cat, open(cp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    sys.exit(bad)


if __name__ == "__main__": main()
