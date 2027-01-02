#!/usr/bin/env python3
"""الكتاب المجهَّز خارج الموقع من دروس صوتية: يُفرَّغ ويُحرَّر بأدوات خارجية، ويدخل الموقع بفحص، فلا يبقى له إلا مراجعة خفيفة (ق-٩٤) — docs/tafrigh-ready.md
    python3 tools/tafrigh_ready.py pack <السلسلة>          # حقيبة التجهيز: الدروس بترتيبها وروابطها، ونص التعليمات للأداة الخارجية
    python3 tools/tafrigh_ready.py check <ملفات...>        # يفحص ملفات جاهزة بلا إدخال
    python3 tools/tafrigh_ready.py enter [--check]         # يُدخل ما في data/transcribe/ready مخفيًّا (sharh-std.yml عند الدفع ويوميًّا)
المجلد: data/transcribe/ready/<اسم>/_book.json {"t","a","tool","topic"?,"mp3": {"001": رابط}, "ttl": {"001": عنوان}} ومعه 001.docx أو txt أو srt…
الحكم: ready جاهز، light يدخل ومعه مواضع تُراجع، back يُرد بسببه. والنتيجة data/qa/tafrigh-ready.json. بلا نموذج ولا حصة.
"""
import glob, hashlib, importlib.util, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
import sharh_std as S
DIR, OUT = "data/transcribe/ready", "data/qa/tafrigh-ready.json"; EXT = (".docx", ".txt", ".md", ".srt", ".vtt", ".html", ".pdf")
# عبارات تختلقها أدوات التفريغ عند السكوت، وكلام النماذج عن نفسها
GHOST = re.compile(r"اشترك(?:وا)? في القناة|ترجمة نانسي|نانسي قنقر|شكر[اًا]+ للمشاهدة|لا تنس[وى]?ا? الاشتراك|Subtitles|Amara\.org", re.I)
ROBOT = re.compile(r"(?m)^.{0,12}(?:بالتأكيد[،!]|إليك (?:النص|التفريغ)|هذا هو التفريغ|كنموذج لغوي|يسعدني أن|هل ترغب في أن|\*\*ملاحظة).{0,80}$|```")
DIALECT = set("ده دي دا اللي احنا ايه زي عشان كده كدا يبقي مش بتاع بتاعه بتاعنا شويه دلوقتي ازاي برضه برده عايز".split())
TELL = """فرّغ التسجيل المرفق: «{t}» للشيخ {s}{m}.
١) اكتب كلام الشيخ كله بترتيبه، بلا تلخيص ولا حذف مسألة ولا زيادة من عندك.
٢) ردّ العامية إلى الفصحى بأقرب لفظ، واحذف التكرار اللفظي والسلام والكلام الجانبي مع الحاضرين. وأسئلة الحاضرين: «السائل: …» ثم «الشيخ: …».
٣) الآيات بلفظ المصحف بين ﴿ ﴾، والأحاديث بين « »، وما قرأه الشيخ من الكتاب المشروح في فقرة وحده يبدأ بـ«المتن: ».
٤) قسّمه فقرات قصيرة، وعنوانًا قصيرًا لكل مسألة في سطر يبدأ بـ«# ».
٥) ما لم تتبينه اكتبه [غير واضح]، ولا تخمّن. ولا تكتب شيئًا قبل التفريغ ولا بعده.
احفظه باسم {no}.docx أو {no}.txt"""


def quran():
    s = importlib.util.spec_from_file_location("qc", os.path.join(ROOT, "tools", "quran-check.py")); q = importlib.util.module_from_spec(s); s.loader.exec_module(q)
    Q = q.load_quran(); return q, q.Index(Q, q.load_tash(Q))


def check(t, dur=None, Q=None):
    """يعيد (الحكم، النص بآياته المصححة، التقرير)."""
    W = S.norm(t); n = len(W); back, L = [], []; near = lambda m: t[max(0, m.start() - 40):m.end() + 40].replace("\n", " ").strip()
    if n < 120: back.append("النص قصير جدًّا: %d كلمة" % n)
    w = round(n / (dur / 60)) if dur else None
    if w is not None and w < 40: back.append("ناقص: %d كلمة في الدقيقة، فأكثر الدرس غير مفرَّغ أو ملخَّص" % w)
    elif w is not None and w < 60: L.append("قليل الكلمات (%d في الدقيقة): قابل آخر الدرس بالتسجيل" % w)
    L += ["عبارة ليست من الدرس: «%s»" % near(m) for m in GHOST.finditer(t)][:5] + ["كلام الأداة لا الشيخ: «%s»" % m[0].strip()[:90] for m in ROBOT.finditer(t)][:5]
    u = [m for m in re.finditer(r"\[غير واضح[^\]]*\]", t)]
    if len(u) > max(6, n / 150): back.append("مواضع غير واضحة كثيرة: %d" % len(u))
    else: L += ["غير واضح: «%s»" % near(m) for m in u]
    loop = 0
    for i in range(0, n - 24, 6):
        if W[i:i + 6] == W[i + 6:i + 12] == W[i + 12:i + 18]: loop += 1; L.append("تكرار آلي: «%s»" % " ".join(W[i:i + 6])) if loop <= 4 else None
    if loop > 8: back.append("تكرار آلي في %d موضعًا" % loop)
    lat = len(re.findall(r"[A-Za-z]{3,}", re.sub(r"https?://\S+", "", t)))
    if lat > n / 50: back.append("حروف لاتينية كثيرة")
    d = sum(x in DIALECT for x in W)
    if d > n / 60: L.append("عامية كثيرة لم تُرد إلى الفصحى (%d كلمة)" % d)
    if n > 1500 and not re.search(r"(?m)^#", t): L.append("بلا عناوين للمسائل")
    if Q:
        q, ix = Q; fx = []; t = q.fix_page(t, ix, 0, fx)
        for m in re.finditer(r"﴿([^﴾]+)﴾", t):
            r = ix.find(m[1])
            if r and r["r"] < .75: L.append("آية لا توافق المصحف: ﴿%s﴾" % m[1][:80])
    return "back" if back else "light" if L else "ready", t, {"w": n, **({"wpm": w} if w else {}), "fix": back + L[:25]}


def pack(sid):
    p = S.jl("data/transcribe/series/%s.json" % sid) or sys.exit("لا خطة لهذه السلسلة: " + sid); import silsila
    L = [x for x in p["lessons"] if x.get("mp3") and x["state"] != "review"]; m = silsila.matn(p["t"]); o = "%s/%s" % (DIR, sid)
    S.jw(o + "/_book.json", {"t": p["t"], "a": p["a"], "tool": "", "mp3": {x["no"]: x["mp3"] for x in L}, "ttl": {x["no"]: x["title"] for x in L}}, indent=1)
    with open(S.P(o, "_prep.md"), "w", encoding="utf-8") as f:
        f.write("# حقيبة تجهيز: %s — %s\n\nعدد الدروس %d. لكل درس: نزّل التسجيل، وأعطه الأداة مع التعليمات، واحفظ الناتج برقمه في هذا المجلد.\n" % (p["t"], p["sheikh"], len(L)))
        f.write("\n## التعليمات\n\n" + TELL.format(t="عنوان الدرس من الجدول", s=p["sheikh"], m="، وهو من «%s»" % m if m else "", no="رقم الدرس") + "\n\n## الدروس\n\n| الرقم | الدرس | التسجيل |\n|---|---|---|\n" + "".join("| %s | %s | %s |\n" % (x["no"], x["title"].replace("|", "-"), x["mp3"]) for x in L))
    print("الحقيبة:", o, "دروس:", len(L)); return o


def enter(dry=False):
    R = S.jl(OUT) or {}; Q = None; done = 0
    for d in sorted(glob.glob(S.P(DIR, "*", "_book.json"))):
        d = os.path.dirname(d); b = json.load(open(d + "/_book.json", encoding="utf-8")); F = sorted(f for f in glob.glob(d + "/*") if f.endswith(EXT) and re.match(r"\d+\.", os.path.basename(f)))
        if not F: continue
        Q = Q or quran(); ok = []; ser = os.path.basename(d); lis = lambda no: (S.jl("data/transcribe/listen/%s/%s.json" % (ser, no)) or {}).get("d")
        for f in F:
            no = "%03d" % int(os.path.basename(f).split(".")[0]); h = hashlib.md5(open(f, "rb").read()).hexdigest()[:10]; k = "%s/%s" % (ser, no); was = R.get(k) or {}
            if was.get("h") == h and was.get("v") == "back": continue
            t = S.read(f)
            if t is None: R[k] = {"h": h, "v": "back", "fix": ["ملف مصور بلا نص: أدخله من «رفع وتحويل» في الإدارة"]}; continue
            v, t, r = check(t, lis(no), Q); R[k] = {"h": h, "v": v, **r, "at": S.TODAY}; print(k, {"ready": "جاهز", "light": "يدخل، ومعه مواضع للمراجعة", "back": "يُرد"}[v], r["fix"][:3])
            if v != "back": ok.append((f, no, t))
        if ok and not dry:
            T = {f: t for f, _, t in ok}; N = {f: no for f, no, _ in ok}
            ids = S.add(list(T), b["t"], b["a"], b.get("topic") or "t18", source="تفريغ مجهَّز خارج الموقع%s، دخل بفحص آلي" % (" (%s)" % b["tool"] if b.get("tool") else ""), text=T,
                        extra=lambda f: {"vol": int(N[f]), "tags": ["tafrigh"], "rdy": R["%s/%s" % (ser, N[f])]["v"], **({"trsrc": [b["mp3"][N[f]]], "audio": b["mp3"][N[f]]} if (b.get("mp3") or {}).get(N[f]) else {}), **({"trt": b["ttl"][N[f]][:200]} if (b.get("ttl") or {}).get(N[f]) else {})})
            for f in T: R["%s/%s" % (ser, N[f])]["id"] = ids[f]; os.remove(f)  # نصه صار في كتابه
            done += len(ok)
    if not dry: S.jw(OUT, R, indent=1)
    print("دخل:", done); return done


def main(a):
    if a[:1] == ["pack"] and len(a) > 1: pack(a[1])
    elif a[:1] == ["enter"]: enter("--check" in a)
    elif a[:1] == ["check"] and len(a) > 1:
        Q = quran()
        for f in a[1:]: v, _, r = check(S.read(f) or "", None, Q); print(os.path.basename(f), v, json.dumps(r, ensure_ascii=False, indent=1))
    else: sys.exit(__doc__)


if __name__ == "__main__": main(sys.argv[1:])
