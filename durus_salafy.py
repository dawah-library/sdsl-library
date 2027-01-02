"""قائمة دروس سلسلة من أنا السلفي بروابط تسجيلها. للقراءة فقط. الناتج durus-madarij.json"""
import concurrent.futures as cf, json, sys, time
sys.path.insert(0, "main/tools"); import silsila as S
_g = S.get
def get(u): time.sleep(.3); return _g(u)
S.get = get
d = json.load(open("fihris-salafy.json", encoding="utf-8"))["items"]; out = []; seen = set()
for x in d:
    if "مدارج" not in x["t"]: continue
    L = [l for l in S.lessons(x["u"]) if l["id"] not in seen]; seen |= {l["id"] for l in L}
    def a(l):
        try: return S.audio(l)
        except Exception: return None
    with cf.ThreadPoolExecutor(4) as ex: M = list(ex.map(a, L))
    for l, m in zip(L, M): l["mp3"] = m; l["cat"] = x["t"]; out.append(l)
    print(x["t"], len(L), sum(bool(m) for m in M), flush=True)
json.dump(out, open("durus-madarij.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
