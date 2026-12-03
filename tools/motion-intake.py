#!/usr/bin/env python3
"""استقبال مخرجات خط الموشن وتسجيلها في سجل المرئيات الموحد (data/video/_list.json).

خط الموشن لا يكتب في المستودع: يسلّم ملفات mp4 وبيانًا لكل ملف (صامت أو بصوت مكتمل + ord).
هذه الأداة: ترفع كل ملف إلى إصدار GitHub ‎video-<bid>‎ (حيث يقدّمه الممر /au/v/)،
ثم تلحق قيده في _list.json بالحقول المطابقة:
  الصامت: silent:1 — يمنع ضابط الصوت (52498708) اعتماده حتى يصل صوته المعتمد ثم يُزال العلم.
  مكتمل الصوت: يدخل طابور الاعتماد عاديًّا (ok:0) فيظهر في «الاستوديو ← الاعتماد والنشر».

الاستعمال:
  python3 tools/motion-intake.py --bid ordXXXX --title "العنوان" --sec qabasat --ser "من صيد الخاطر" --ep 1 \
      [--ord ordXXXX] [--silent] --files v916.mp4:9:16 v169.mp4:16:9
ثم تراجع الفرق وتُودع وتُدفع (أو --commit ليُودع ويدفع بنفسه).
"""
import argparse, json, os, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIST = os.path.join(ROOT, "data", "video", "_list.json")

def sh(*a):
    return subprocess.run(a, capture_output=True, text=True)

def duration(path):
    r = sh("ffprobe", "-v", "quiet", "-show_entries", "format=duration", "-of", "csv=p=0", path)
    try: return int(float(r.stdout.strip()))
    except Exception: return 0

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--bid", required=True)
    p.add_argument("--title", required=True)
    p.add_argument("--sec", required=True)
    p.add_argument("--ser", default="")
    p.add_argument("--ep", type=int, default=0)
    p.add_argument("--ord", default="")
    p.add_argument("--silent", action="store_true")
    p.add_argument("--commit", action="store_true")
    p.add_argument("--files", nargs="+", required=True, help="path:aspect مثل v.mp4:9:16")
    a = p.parse_args()

    tag = "video-" + a.bid
    if sh("gh", "release", "view", tag).returncode != 0:
        r = sh("gh", "release", "create", tag, "--title", tag, "--notes", "مقاطع " + a.title)
        if r.returncode != 0: sys.exit("تعذر إنشاء الإصدار: " + r.stderr)

    reg = json.load(open(LIST, encoding="utf-8"))
    items = reg.setdefault(a.bid, [])
    for spec in a.files:
        path, aspect = spec.rsplit(":", 1)
        f = os.path.basename(path)
        r = sh("gh", "release", "upload", tag, path, "--clobber")
        if r.returncode != 0: sys.exit("تعذر رفع " + f + ": " + r.stderr)
        v = {"f": f, "t": a.title, "d": duration(path), "aspect": aspect, "ok": 0,
             "sec": a.sec, "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
        if a.ser: v["ser"] = a.ser
        if a.ep: v["ep"] = a.ep
        if a.ord: v["ord"] = a.ord
        if a.silent: v["silent"] = 1
        items[:] = [x for x in items if x.get("f") != f] + [v]
        print("سُجّل:", f, aspect, "صامت" if a.silent else "بصوت")
    json.dump(reg, open(LIST, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if a.commit:
        sh("git", "add", LIST)
        sh("git", "commit", "-m", "موشن: تسجيل «" + a.title + "» في سجل المرئيات" + (" (صامت — بانتظار الصوت)" if a.silent else ""))
        r = sh("git", "push")
        print("دُفع:", r.returncode == 0)

if __name__ == "__main__":
    main()
