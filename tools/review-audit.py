#!/usr/bin/env python3
"""مراجعة أسبوعية آلية (مجانية: Groq وCloudflare، بمزوّد غير المترجِم Gemini) لأمرين:
1) الترجمات الإنجليزية: عيّنة من data/i18n-en.json (واجهة) وdata/i18n-cat-en.json (أسماء كتب ومؤلفين).
   يحكم المراجع هل العبارة الإنجليزية تؤدي العربية بأمانة؛ ما رُفض يُكتب في طابور مراجعة بلا تعديل ولا حذف.
2) تفريغ الدروس الصوتية الآلي (كتب tfauto): مقاطع عشوائية؛ يذكر المراجع كلمات يشكّ أنها خطأ سماع،
   ولا يقبل منها إلا ما كان نصه موجودًا حرفيًا في المقطع (كي لا يختلق). المراجعة نصية فقط (لا يسمع الصوت).
المخرجات: data/draft/review-audit.json (طابور + نسب). لا يغيّر منشورًا ولا يحذف شيئًا."""
import json, os, random, re, sys, time
sys.path.insert(0, os.path.dirname(__file__))
import aigw
N_TR = int(os.environ.get("AUDIT_TR", "40")); N_TF = int(os.environ.get("AUDIT_TF", "12"))
OUT = "data/draft/review-audit.json"
J = lambda p: json.load(open(p, encoding="utf-8"))
today = time.strftime("%Y-%m-%d", time.gmtime())
SYS_TR = "أنت مراجع ترجمة عربية إنجليزية. لكل عنصر احكم هل الإنجليزية تؤدي العربية بأمانة وطبيعية. أعد JSON فقط: قائمة {i:رقم، ok:true|false، why:سبب قصير إن كانت false}."
SYS_TF = "أنت مدقق تفريغ نصي لدرس علمي مسموع. من المقطع اذكر كلمات أو عبارات قصيرة يغلب أنها خطأ سماع أو إملاء (لا الأسلوب). أعد JSON فقط: قائمة {q:النص كما هو حرفيًا في المقطع، why:سببًا قصيرًا}. أعد [] إن لم تجد."


def jparse(t):
    t = re.sub(r"^```(?:json)?|```$", "", (t or "").strip(), flags=re.M).strip()
    try: return json.loads(t)
    except Exception:
        m = re.search(r"\[.*\]", t, re.S)
        try: return json.loads(m.group(0)) if m else None
        except Exception: return None


def tr_items():
    it = [(a, b, "ui") for a, b in J("data/i18n-en.json").get("ui", {}).items()]
    T = {b["id"]: b.get("title", "") for b in J("data/catalog.json")["books"]}
    ca = J("data/i18n-cat-en.json")  # المفاتيح معرّفات الكتب لا العناوين: نقابل العنوان العربي من الفهرس، وما بلا عنوان يُتجاوز
    it += [(T[k], v, "cat") for k, v in ca.get("books", {}).items() if T.get(k)]
    return [x for x in it if isinstance(x[1], str) and x[1].strip()]


def audit_tr(res, queue):
    items = tr_items(); random.shuffle(items); S = items[:N_TR]
    for i in range(0, len(S), 10):
        ch = S[i:i + 10]
        u = "\n".join("%d) %s ||| %s" % (j, a if t == "ui" else "(عنوان/اسم) " + a, b) for j, (a, b, t) in enumerate(ch))
        out, p, m = aigw.call("review", SYS_TR, u, max_tokens=1200)
        r = jparse(out)
        if not isinstance(r, list): res["tr_fail"] += len(ch); continue
        seen = set()
        for x in r:
            if not isinstance(x, dict) or not isinstance(x.get("i"), int) or not 0 <= x["i"] < len(ch): continue
            seen.add(x["i"]); a, b, t = ch[x["i"]]
            if x.get("ok") is False:
                res["tr_flag"] += 1; queue.append({"kind": "tr", "src": t, "ar": a, "en": b, "why": str(x.get("why", ""))[:200], "by": p, "at": today})
            else: res["tr_ok"] += 1
        res["tr_fail"] += len(ch) - len(seen)


def audit_tf(res, queue):
    cat = J("data/catalog.json")["books"]
    bs = [b["id"] for b in cat if b.get("tfauto") and not b.get("hidden")]
    random.shuffle(bs); k = 0
    for bid in bs:
        pages = J("data/books/%s.json" % bid).get("pages", [])
        for _ in range(3):
            if k >= N_TF or not pages: break
            pg = random.choice(range(len(pages))); txt = pages[pg] if isinstance(pages[pg], str) else ""
            seg = txt.replace("%%", " ")[:1800]
            if len(seg) < 200: continue
            k += 1
            out, p, m = aigw.call("review", SYS_TF, seg, max_tokens=800)
            r = jparse(out)
            if not isinstance(r, list): res["tf_fail"] += 1; continue
            res["tf_checked"] += 1
            for x in r[:8]:
                q = (x.get("q") or "").strip() if isinstance(x, dict) else ""
                if q and q in seg:  # لا يُقبل ما لم يوجد حرفيًا
                    res["tf_flag"] += 1; queue.append({"kind": "tf", "book": bid, "page": pg + 1, "q": q, "why": str(x.get("why", ""))[:200], "by": p, "at": today})
                elif q: res["tf_rejected_quote"] += 1


def main():
    random.seed(os.environ.get("AUDIT_SEED") or None)
    res = dict(tr_ok=0, tr_flag=0, tr_fail=0, tf_checked=0, tf_flag=0, tf_fail=0, tf_rejected_quote=0)
    queue = []
    audit_tr(res, queue); audit_tf(res, queue)
    a = J(OUT) if os.path.exists(OUT) else {"runs": [], "queue": []}
    seen = {(x.get("kind"), x.get("ar") or x.get("q"), x.get("book")) for x in a["queue"]}
    a["queue"] += [x for x in queue if (x["kind"], x.get("ar") or x.get("q"), x.get("book")) not in seen]
    a["runs"].append(dict(at=today, **res)); a["runs"] = a["runs"][-52:]
    os.makedirs("data/draft", exist_ok=True)
    json.dump(a, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(a["runs"][-1], aigw.usage())


if __name__ == "__main__": main()
