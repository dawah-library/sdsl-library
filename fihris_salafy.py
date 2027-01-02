"""حصر سلاسل «أنا السلفي» الصوتية: كل شيخ وسلاسله وعدد دروسها، وما له منها كتاب في مكتبتنا. للقراءة فقط.
يعتمد على أداة المكتبة tools/silsila.py، ولا يكتب في main ولا في الموقع. الناتج fihris-salafy.json"""
import concurrent.futures as cf, json, sys, time
sys.path.insert(0, "main/tools"); import silsila as S
_g = S.get
def get(u): time.sleep(.5); return _g(u)
S.get = get
cat = S.jl(S.CAT); K = {}
for b in cat["books"]:
    k = frozenset(S.key(b.get("setTitle") or b["title"].split(" — ")[0]))
    if k: K.setdefault((b["authorId"], k), b.get("setTitle") or b["title"])
def info(x):
    sh, name, u, depth = x
    try: subs, L, n, _ = S.page(S.get(u))
    except Exception as e: return dict(sheikh=sh, t=name, u=u, err=str(e)[:80]), []
    r = dict(sheikh=sh, t=name, u=u, subs=len(subs), lessons=len(L))
    if n > 1:
        try: r["lessons"] = (n - 1) * len(L) + len(S.page(S.get(u + ("&" if "?" in u else "?") + "page=%d" % n))[1])
        except Exception: r["approx"] = 1; r["lessons"] = n * len(L)
    return r, [(sh, name + " / " + b, a, depth + 1) for a, b in subs]
out = []; todo = [(n, n, u, 0) for u, n in S.sheikhs()]; seen = {t[2] for t in todo}; t0 = time.time()
while todo and time.time() - t0 < 4200:
    nxt = []
    with cf.ThreadPoolExecutor(3) as ex:
        for r, sub in ex.map(info, todo):
            have = K.get((S.author(cat, r["sheikh"]), frozenset(S.key(r["t"].split(" / ")[-1]))))
            if have: r["have"] = have
            out.append(r)
            for s in sub:
                if s[2] not in seen and s[3] < 4: seen.add(s[2]); nxt.append(s)
    todo = nxt; print(len(out), len(todo), round(time.time() - t0), flush=True)
json.dump({"left": len(todo), "items": out}, open("fihris-salafy.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print("أقسام", len(out), "دروس", sum(r.get("lessons") or 0 for r in out))
