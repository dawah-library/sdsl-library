#!/usr/bin/env python3
"""متابعة كل شرح على تسجيله (ق-٩٤، طلب المدير ١ يناير ٢٠٢٧) — docs/sharh-standard.md
كل شرح دخل الموقع وليس كتابًا ألفه الشيخ يُبحث عن تسجيله في «أنا السلفي» (أو يُعرف من رابط تفريغه)، فيُسمع ليلًا ويُقابل بالمطبوع
(tools/sharh_gaps.py)، وما ظهر فائتًا أو مخالفًا يُراجع قبل أن يدخل الكتاب. بلا نموذج ولا حصة هنا.
    python3 tools/sharh_watch.py auto                 # يربط الجديد بتسجيله، ويتحقق من المربوط، ويجدد الدروس كل شهر (sharh-std.yml)
    python3 tools/sharh_watch.py link <شرح> <رابط قسم في أنا السلفي أو روابط صوت أو مرئي بالترتيب>
    python3 tools/sharh_watch.py list
حال التسجيل في السجل data/sharh-std.json ← audio.state: linked مربوط، choose أكثر من سلسلة (c)، none لم يوجد، wait ينتظر نصه، mismatch التسجيل لغير هذا الشرح، skip لا يُقابل.
"""
import datetime, glob, hashlib, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
import sharh_std as S, silsila as L
DAY = lambda s: (datetime.date.today() - datetime.date.fromisoformat(s)).days if s else 999
MAX, AGAIN = 4, 30  # ما يُبحث له في المرة، وأيام إعادة البحث أو تجديد الدروس


def sheikh(cat, b): return re.sub(r"^(?:فضيلة )?(?:الشيخ|الدكتور|د\.?)\s+", "", next((a["name"] for a in cat["authors"] if a["id"] == b.get("authorId")), "")).strip()


def plan(sid, e, cat, src, url=""):
    """خطة من روابط معلومة [(الرابط، العنوان)]: دروس فُرّغت عندنا، أو روابط أعطاها المراجع. الرقم ثابت والجديد يُزاد آخرًا."""
    p = "%s/%s.json" % (L.SER, sid); old = L.jl(p) or {}; was = {x["mp3"]: x for x in old.get("lessons", [])}; top = max([int(x["no"]) for x in was.values()] or [0]); M = list(was.values())
    for u, t in src:
        if u not in was: top += 1; was[u] = x = {"id": "%s-%d" % (sid, top), "sec": "", "title": t, "page": url or u, "mp3": u, "no": "%03d" % top, "state": "pending"}; M.append(x)
    b = S.group(cat, e["id"])[0]
    if len(M) != len(old.get("lessons", [])): L.jw(p, {"v": 2, "sid": sid, "t": e["t"], "sheikh": sheikh(cat, b), "a": b.get("authorId"), "url": url, "mode": "gaps", "set": e["id"], "added": old.get("added") or S.TODAY, "at": S.TODAY, "lessons": M})
    return len(M)


def name(t): return re.sub(r"\s*[(\[].*?[)\]]", "", re.split(r"\s[-–—|]\s|:", t)[0]).strip()


def link(cat, e):
    """يعيد حال التسجيل."""
    G = S.group(cat, e["id"]); src = [(u, b.get("trt") or b["title"]) for b in G for u in (b.get("trsrc") or []) if u.startswith("http")]
    if src: sid = "tr" + e["id"]; return {"state": "linked", "sid": sid, "n": plan(sid, e, cat, src), "by": "رابط التفريغ"}
    r = L.add(e.get("aq") or name(e["t"]), sheikh(cat, G[0]), (e.get("audio") or {}).get("url"), e["id"], True)
    if r["state"] == "done": return {"state": "linked", "sid": r["sid"], "n": r["n"], "url": r["u"], "by": "أنا السلفي: " + r["t"]}
    return {"state": "choose" if r["state"] == "choose" else "none", "why": r.get("why"), **({"c": r["c"][:5]} if r.get("c") else {})}


def verify(e):
    """ثلاثة دروس سُمعت تكفي: إن لم يُعرف موضع ثلثها في الشرح فالتسجيل لغيره، وتوقف السلسلة."""
    a = e["audio"]; D = [json.load(open(f, encoding="utf-8")) for f in glob.glob(S.P("data/sharh-gaps", a["sid"], "*.json"))]
    if not D: return
    hit = sum(1 for d in D if d["range"]); g = [x for d in D for x in d["items"]]
    a.update(heard=len(D), ok=hit, cov=round(sum(d["cov"] for d in D if d["range"]) / max(1, hit), 2), new=sum(x["state"] == "new" for x in g), add=sum(x["state"] == "ok" for x in g))
    if len(D) >= 3 and hit * 3 < len(D):
        a.update(state="mismatch", why="سُمع %d درسًا ولم يُعرف موضع أكثرها في الشرح" % len(D)); p = "%s/%s.json" % (L.SER, a["sid"]); s = L.jl(p); s["pause"] = 1; L.jw(p, s)


def auto(R, cat):
    n = 0
    for e in R["items"]:
        a = e.setdefault("audio", {})
        if a.get("state") == "linked": verify(e)
        if a.get("state") in ("skip", "mismatch"): continue
        if e["form"] == "printed": e["audio"] = {"state": "skip", "why": "كتاب ألفه الشيخ، وليس تفريغًا"}; continue
        G = S.group(cat, e["id"])
        if not G: continue
        if e["state"] not in ("matn", "built", "done") and e["form"] != "lessons" and S.waiting(cat, e): a.update(state="wait", why="يُقابل بعد اكتمال نصه"); continue
        own = [b for b in G if b.get("trsrc")]  # تفريغاتنا: درس جديد يُزاد كل يوم
        if not own and a.get("state") not in (None, "wait") and DAY(a.get("at")) < AGAIN or n >= MAX: continue
        n += not own
        try: r = link(cat, e)
        except Exception as x: r = {"state": a.get("state") or "none", "why": "تعذر البحث: " + str(x)[:120]}
        e["audio"] = dict({k: v for k, v in a.items() if k in ("heard", "ok", "cov", "new", "add", "sid", "url", "n", "by")} if r["state"] in ("linked", a.get("state")) else {}, **r, at=S.TODAY); print(e["t"][:50], "←", r["state"], r.get("by") or r.get("why") or "")


def main(a):
    c = a[0] if a else ""; R = S.reg(); cat = S.jl(S.CAT)
    if c == "auto": auto(R, cat)
    elif c == "link" and len(a) > 2:
        e = next((x for x in R["items"] if x["id"] == a[1]), None) or sys.exit("ليس في السجل: " + a[1])
        if "/category/" in a[2]: e["audio"] = {"url": a[2]}; e["audio"] = dict(link(cat, e), at=S.TODAY)
        else: sid = "lk" + hashlib.md5(e["id"].encode()).hexdigest()[:7]; e["audio"] = {"state": "linked", "sid": sid, "n": plan(sid, e, cat, [(u, "الدرس %d" % (i + 1)) for i, u in enumerate(a[2:])]), "by": "روابط المراجع", "at": S.TODAY}
        print(json.dumps(e["audio"], ensure_ascii=False))
    elif c == "list":
        for e in R["items"]: print(e["id"], e["t"][:45], e["form"], json.dumps({k: v for k, v in (e.get("audio") or {}).items() if k != "c"}, ensure_ascii=False))
        return
    else: sys.exit(__doc__)
    S.jw(S.REG, R, indent=1)


if __name__ == "__main__": main(sys.argv[1:])
