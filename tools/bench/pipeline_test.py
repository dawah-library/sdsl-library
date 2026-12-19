"""اختبار خط التشكيل الفعلي (CATT-EO ثم Tashkeel-v3) على ١٥ صفحة عشوائية بلا مفاتيح Gemini؛ لا يكتب في data/."""
import glob, json, os, random, re, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
os.environ.setdefault("TK_MAX_MIN", "30")
import importlib.util
sp = importlib.util.spec_from_file_location("tk", os.path.join(ROOT, "tools", "tashkeel.py")); tk = importlib.util.module_from_spec(sp); sp.loader.exec_module(tk)
random.seed(11)
fs = sorted(glob.glob(os.path.join(ROOT, "data", "books", "*.json"))); random.shuffle(fs)
n = ok = 0; ms = {}; t0 = time.time(); ratios = []
for f in fs:
    if n >= 15: break
    try: d = json.load(open(f, encoding="utf-8"))
    except Exception: continue
    pg = [p for p in d.get("pages", []) if isinstance(p, str) and 300 < len(p) < 2500 and not re.search(r"[ً-ْ]", p)]
    if not pg: continue
    src = random.choice(pg); n += 1
    r = tk.tashkeel_page(src, 0)
    if not r: continue
    t, m1, m2 = r; ok += 1; ms[(m1, m2.split(" ")[0])] = ms.get((m1, m2.split(" ")[0]), 0) + 1
    ratios.append(tk.diac_ratio(t))
print("pages=%d ok=%d engines=%s diac_ratio_avg=%.2f sec=%.0f stats=%s" % (n, ok, ms, sum(ratios) / max(1, len(ratios)), time.time() - t0, tk.STATS))
