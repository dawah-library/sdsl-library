#!/usr/bin/env python3
"""سجل يومي لاستهلاك Gemini لكل مفتاح ونموذج (سياسة الحصص 82704017 بند 1).

يجمع تقارير data/usage/<يوم>-*.json (يكتبها gkeys عند انتهاء كل تشغيلة) في ملخص واحد:
- لكل مفتاح (فهرسه الرقمي، لا نصه أبدًا) ولكل نموذج: المحاولات، الناجح (200)، المرفوض بحصة (429)، أخطاء أخرى.
- لكل مهمة: المحاولات والناجح.
- الإجمالي مقابل السقف اليومي من data/gemini-budget.json، والمتبقي.
"المتبقي" لكل مفتاح استدلال: مفتاح رُفض 429 عشر مرات فأكثر دون أي نجاح يُعتبر منهكًا اليوم (متبقٍّ ≈ 0)؛ غير ذلك المتبقي غير معلوم من عندنا.

تشغيل: python3 tools/gusage.py [YYYYMMDD] [--json]
"""
import collections
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_day(day):
    dd = os.path.join(ROOT, "data", "usage")
    km = collections.Counter()   # (key_idx, model, status) -> n
    tasks = collections.Counter()
    tok = collections.Counter()
    runs = 0
    try:
        for fn in sorted(os.listdir(dd)):
            if not (fn.startswith(day) and fn.endswith(".json")):
                continue
            try:
                r = json.load(open(os.path.join(dd, fn), encoding="utf-8"))
            except Exception:
                continue
            runs += 1
            t = r.get("task") or r.get("workflow") or "?"
            tasks[t] += int(r.get("total", 0) or 0)
            tok[t] += int(r.get("ok", 0) or 0)
            for k, v in (r.get("by_key") or {}).items():
                parts = k.split("|")
                if len(parts) >= 3:
                    km[(parts[0], parts[1], parts[2])] += int(v)
    except FileNotFoundError:
        pass
    return km, tasks, tok, runs


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    day = args[0] if args else __import__("time").strftime("%Y%m%d", __import__("time").gmtime())
    as_json = "--json" in sys.argv
    pol = {}
    try:
        pol = json.load(open(os.path.join(ROOT, "data", "gemini-budget.json"), encoding="utf-8"))
    except Exception:
        pass
    cap = int(pol.get("total_daily", 0) or 0)
    km, tasks, tok, runs = load_day(day)
    per = collections.defaultdict(lambda: collections.Counter())
    for (k, m, st), n in km.items():
        per[(k, m)][st] += n
    keys = collections.defaultdict(lambda: collections.Counter())
    for (k, m), st in per.items():
        for s, n in st.items():
            keys[k][s] += n
    exhausted = {k for k, st in keys.items() if st.get("429", 0) >= 10 and st.get("200", 0) == 0}
    total = sum(tasks.values())
    ok = sum(tok.values())
    out = {
        "day": day, "runs": runs, "total_attempts": total, "ok": ok,
        "cap": cap, "remaining": (max(0, cap - total) if cap else None),
        "by_task": {t: {"attempts": tasks[t], "ok": tok[t]} for t in sorted(tasks)},
        "by_key_model": {
            "%s|%s" % k: {"attempts": sum(st.values()), "ok": st.get("200", 0),
                          "rejected_429": st.get("429", 0),
                          "other": sum(v for s, v in st.items() if s not in ("200", "429"))}
            for k, st in sorted(per.items())},
        "exhausted_keys_today": sorted(exhausted),
    }
    if as_json:
        print(json.dumps(out, ensure_ascii=False, indent=1))
        return
    print("استهلاك Gemini ليوم %s — %d تشغيلة، %d محاولة (%d ناجحة)" % (day, runs, total, ok))
    if cap:
        print("السقف اليومي: %d — المتبقي: %d" % (cap, max(0, cap - total)))
    print("\nلكل مهمة:")
    for t in sorted(tasks):
        print("  %-12s %4d محاولة، %4d ناجحة" % (t, tasks[t], tok[t]))
    print("\nلكل مفتاح ونموذج (فهرس المفتاح | النموذج):")
    for (k, m), st in sorted(per.items()):
        flag = " [منهك اليوم]" if k in exhausted else ""
        print("  %-4s | %-28s %4d محاولة، %4d ناجحة، %4d مرفوضة 429%s" % (k, m, sum(st.values()), st.get("200", 0), st.get("429", 0), flag))
    if exhausted:
        print("\nمفاتيح منهكة اليوم (استدلال): %s — المتبقي فيها ≈ 0 حتى 00:00 UTC" % ", ".join(sorted(exhausted)))


if __name__ == "__main__":
    main()
