#!/usr/bin/env python3
"""تغذية طابور التفريغ بدروس «شرح فقه السنة» من خطة السلسلة (ق-٣٢، طلب المدير ١٨ ديسمبر ٢٠٢٦).

المصدر: data/transcribe/series/fiqhsunna.json (فهرس أنا السلفي: الباب ورقم الدرس ورابط mp3، بالترتيب).
كل تشغيل يُبقي في data/transcribe/_queue.json عددًا ثابتًا (FQ_FEED_N، الافتراضي ٤) من دروس السلسلة،
بالترتيب، فيأخذ tools/transcribe.py منها كل يوم ويضم كل درس إلى «شرح فقه السنة» (trmwanw2x7) برقمه التالي.
ولا يُدخل درسًا سابقًا لآخر درس مفرَّغ (فجوة فاتت: state=gap للمراجعة) لئلا يختل ترتيب الدروس، ولا درسًا فُرِّغ من قبل (رابطه في trsrc لأي كتاب بالفهرس) ولا درسًا بلا رابط أو برابط مكرر (يُترك للمراجعة كما في ملاحظة الخطة).
لا يستعمل Gemini ولا الشبكة. الاستعمال: python3 tools/fq-feed.py [--dry]
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
SER = os.path.join(D, "transcribe", "series", "fiqhsunna.json")
Q = os.path.join(D, "transcribe", "_queue.json")
CAT = os.path.join(D, "catalog.json")
SETID, AUTHOR, GRP = "trmwanw2x7", "a2", "fiqhsunna"


def jl(p, d):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return d


def js(p, o, compact=False):
    with open(p, "w", encoding="utf-8") as f:
        json.dump(o, f, ensure_ascii=False, **({"separators": (",", ":")} if compact else {"indent": 1}))


def topic(title):
    """«010- باب كيفية الإقامة (فقه السنة - كتاب الصلاة ) د.ياسر برهامى» → «باب كيفية الإقامة»."""
    t = re.sub(r"^\s*[\d٠-٩]+\s*[-–—.]\s*", "", title or "")
    t = re.sub(r"\(.*?\)|د\.\s*ياسر\s*بره?امي|د\.\s*ياسر\s*برهامى", "", t)
    return re.sub(r"\s+", " ", t).strip(" .-–—")


def main(dry=False):
    n_keep = int(os.environ.get("FQ_FEED_N", "4"))
    S = jl(SER, None)
    if not S or not S.get("lessons"):
        print("لا خطة للسلسلة"); return 0
    cat = jl(CAT, {"books": []}); q = jl(Q, {"items": []}); q.setdefault("items", [])
    done = {u for b in cat["books"] for u in (b.get("trsrc") or [])}
    ids = {b["id"] for b in cat["books"]}
    queued = {u for it in q["items"] for u in (it.get("src") or [])}
    cnt = {}
    for x in S["lessons"]:
        if x.get("mp3"): cnt[x["mp3"]] = cnt.get(x["mp3"], 0) + 1
    have = sum(1 for it in q["items"] if it.get("grp") == GRP)
    # ما قبل آخر درس مفرَّغ أو في الطابور فجوةٌ فاتت سابقًا: إدخالها الآن يجعل رقمها بعد الدروس التالية، فتُترك للمراجعة (state=gap)
    last = max([i for i, x in enumerate(S["lessons"]) if (x.get("mp3") or "") in done or (x.get("mp3") or "") in queued] or [-1])
    added, marked = [], 0
    for i, x in enumerate(S["lessons"]):
        u = x.get("mp3") or ""
        if u in done:
            if x.get("state") != "done": x["state"] = "done"; marked += 1
            continue
        if u in queued:
            if x.get("state") != "queued": x["state"] = "queued"; marked += 1
            continue
        if x.get("state") not in (None, "pending"): continue  # review أو gap: لا يُدخل آليًّا
        if not u or cnt.get(u, 0) > 1:
            x["state"] = "review"; marked += 1; continue
        if i < last:
            x["state"] = "gap"; marked += 1; continue
        if have >= n_keep: continue
        bid = "tfqfss%dn%s" % (int(re.sub(r"\D", "", x.get("bab") or "") or 0), re.sub(r"\D", "", x.get("no") or "")[:3] or "0")  # على نمط ما سبق: tfqfss2n024
        if bid in ids or any(it.get("id") == bid for it in q["items"]):
            x["state"] = "review"; marked += 1; continue
        it = {"id": bid, "t": "شرح فقه السنة", "src": [u], "a": AUTHOR, "ser": SETID, "grp": GRP, "ctx": "فقه السنة",
              "trt": topic(x.get("title")), "fn": [x.get("title") or ""], "page": x.get("page") or ""}
        q["items"].append(it); x["state"] = "queued"; have += 1; added.append(bid); marked += 1
    left = sum(1 for x in S["lessons"] if x.get("state") in (None, "pending"))
    gaps = [x.get("no") for x in S["lessons"] if x.get("state") == "gap"]
    print("فقه السنة: المضاف إلى طابور التفريغ الآن %d (%s)، وفي الطابور منها %d، والباقي في الخطة %d، وفجوات للمراجعة: %s" % (len(added), "، ".join(added) or "-", have, left, "، ".join(gaps) or "لا"))
    if not dry and (added or marked):
        js(Q, q); js(SER, S)
    return len(added)


if __name__ == "__main__":
    main("--dry" in sys.argv)
