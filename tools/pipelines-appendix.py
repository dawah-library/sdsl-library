"""ملحق «دليل خطوط العمل الآلية» (docs/pipelines-guide.md): سطر لكل مهمة في .github/workflows.

يقرأ من ملف المهمة: اسمها، ومحفّزاتها (جدول بتوقيت UTC والكويت، دفع ملف، بعد مهمة، يدوي)، والجدول المعطّل بتعليق.
ومن GitHub (اختياري، gh api): الحالة (مفعّلة أو معطّلة يدويًّا) وآخر تشغيل ونتيجته.
الاستعمال: python3 tools/pipelines-appendix.py [--live] > /tmp/appendix.md
"""
import os, re, sys, json, glob, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIVE = "--live" in sys.argv
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")

def gh(path):
    try: return json.loads(subprocess.run(["gh", "api", path], capture_output=True, text=True, timeout=60).stdout or "null")
    except Exception: return None

def kw(m, h):  # الكويت = UTC+3 بلا توقيت صيفي
    return "%02d:%02d" % ((int(h) + 3) % 24, int(m))

DOW = {"0": "الأحد", "1": "الاثنين", "2": "الثلاثاء", "3": "الأربعاء", "4": "الخميس", "5": "الجمعة", "6": "السبت", "7": "الأحد"}
def cron_ar(c):
    p = c.split()
    if len(p) != 5: return c
    m, h, dom, mon, dow = p
    if m.startswith("*/"): return "كل %s دقائق" % m[2:]
    if h == "*": return "كل ساعة (الدقيقة %s)" % m
    if h.startswith("*/"): return "كل %s ساعات" % h[2:]
    days = "" if dow == "*" else "، " + "، ".join(DOW.get(d, d) for d in dow.split(","))
    hs = h.split(",")
    if all(x.isdigit() for x in hs) and m.isdigit():
        return "، ".join("%02d:%02d UTC (%s الكويت)" % (int(x), int(m), kw(m, x)) for x in hs) + days
    return c

states, last = {}, {}
if LIVE:
    for pg in (1, 2):
        for w in (gh("repos/dawah-library/sdsl-library/actions/workflows?per_page=100&page=%d" % pg) or {}).get("workflows", []):
            states[os.path.basename(w["path"])] = w["state"]

rows = []
for f in sorted(glob.glob(os.path.join(ROOT, ".github", "workflows", "*.yml"))):
    n = os.path.basename(f); s = open(f, encoding="utf-8").read()
    name = (re.search(r"^name:\s*(.+)$", s, re.M) or [None, n])[1].strip().strip('"\'')
    on = s.split("\njobs:")[0]
    trig = []
    crons = [c for c in re.findall(r"^\s*-\s*cron:\s*['\"]([^'\"]+)", on, re.M)]
    if crons: trig.append("مجدولة: " + "؛ ".join(cron_ar(c) for c in crons))
    elif re.search(r"#\s*-?\s*cron:", on): trig.append("جدولها معطّل بتعليق")
    if re.search(r"^\s*push:", on, re.M):
        pth = re.search(r"paths:\s*\[([^\]]*)\]", on)
        trig.append("عند تغيّر ملف" + (" (%s)" % pth.group(1).replace('"', "").strip()[:70] if pth else " في main"))
    if "pull_request" in on: trig.append("عند طلب دمج")
    wr = re.search(r"workflow_run:\s*\n\s*workflows:\s*\[([^\]]*)\]", on)
    if wr: trig.append("بعد مهمة: " + wr.group(1).replace('"', ""))
    if "workflow_dispatch" in on: trig.append("يدوي")
    st = states.get(n, "")
    st_ar = {"active": "مفعّلة", "disabled_manually": "**معطّلة يدويًّا**"}.get(st, st or "—")
    lr = "—"
    if LIVE:
        r = ((gh("repos/dawah-library/sdsl-library/actions/workflows/%s/runs?per_page=1" % n) or {}).get("workflow_runs") or [None])[0]
        if r:
            res = {"success": "نجح", "failure": "**فشل**", "cancelled": "أُلغي", "skipped": "تُخطّي"}.get(r.get("conclusion") or "", r.get("status") or "")
            ev = {"schedule": "مجدول", "workflow_dispatch": "يدوي", "push": "دفع", "workflow_run": "بعد مهمة", "pull_request": "طلب دمج"}.get(r["event"], r["event"])
            lr = "%s، %s (%s)" % (r["created_at"][:10], res, ev)
    rows.append((n, name, "؛ ".join(trig) or "—", st_ar, lr))

print("| المهمة | الاسم | متى تعمل (بحسب ملفها) | الحالة في GitHub | آخر تشغيل |")
print("|---|---|---|---|---|")
for r in rows: print("| `%s` | %s | %s | %s | %s |" % tuple(x.replace("|", "/") for x in r))
