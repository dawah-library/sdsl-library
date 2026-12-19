"""عيّنة بشرية: 50 صفحة بتشكيل CATT-EO (قبل/بعد) للمراجعة قبل أي نشر. لا تكتب في data/."""
import json, os, random, re, sys, glob
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import catt_engine
random.seed(7)
files = sorted(glob.glob(os.path.join(ROOT, "data", "books", "*.json")))
random.shuffle(files)
sk = lambda t: re.sub(r"[^\u0621-\u064A0-9]", "", re.sub(r"[ً-ْٰ]", "", t))
out, n, bad = [], 0, 0
for f in files:
    if n >= 50: break
    try: d = json.load(open(f, encoding="utf-8"))
    except Exception: continue
    pg = [p for p in d.get("pages", []) if isinstance(p, str) and 300 < len(p) < 2500]
    if not pg: continue
    src = random.choice(pg)
    r = catt_engine.diacritize_text(src)
    if r is None: print("CATT غير متاح"); sys.exit(1)
    ok = sk(r) == sk(src)
    bad += (not ok); n += 1
    out.append("## %d. %s %s\n\n**الأصل:**\n\n%s\n\n**بعد CATT-EO:**\n\n%s\n" % (n, os.path.basename(f), "" if ok else "(تغيّر حرف: يُرفض)", src, r))
os.makedirs(os.path.join(ROOT, "out"), exist_ok=True)
open(os.path.join(ROOT, "out", "catt-sample.md"), "w", encoding="utf-8").write("\n".join(out))
print("pages=%d letter_changed=%d" % (n, bad))
