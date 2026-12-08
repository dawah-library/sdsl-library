#!/usr/bin/env python3
"""ميزانية Gemini المركزية: لا تستهلك مهمة واحدة كل المفاتيح (توجيه المالك 72210152).

تُفرض داخل gkeys قبل كل طلب generateContent (الحارس العام لكل مسارات Gemini التي تمر به):
  ١) ban=true في data/gemini-budget.json أو data/switches.json s.gemini=false  → قاطع طوارئ: يُمنع كل طلب.
  ٢) حصة المهمة = total_daily × نسبتها؛ تبلغها فتُمنع وإن بقي لغيرها.
  ٣) احتياطي reserve_pct من الإجمالي لا يمسه إلا review وsharh (أولوية).
  ٤) عند warn_pct من حصة المهمة أو من الإجمالي يُرسل إنذار تليجرام مرة واحدة في اليوم.
المنع يُرجع HTTP 403 برسالة «gemini budget» فتعدّه المحوّلات القائمة نفاد نموذج وتنهي جولتها سريعًا بلا تدوير.
العدّاد: tools/aigw-state/gemini-budget.json (يوم UTC → عدد لكل مهمة)، يُحفظ مع مخرجات المهام كعدّاد gemguard.
هذا الملف لا يفعّل Gemini أبدًا: يقيّد فقط."""
import json, os, re, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POLICY = os.environ.get("GEMINI_BUDGET_POLICY") or os.path.join(ROOT, "data", "gemini-budget.json")
STATE = os.environ.get("GEMINI_BUDGET_STATE") or os.path.join(ROOT, "tools", "aigw-state", "gemini-budget.json")
SWITCHES = os.path.join(ROOT, "data", "switches.json")


class Blocked(Exception):
    pass


def _j(p, default):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return default


def task_of(pol=None):
    """اسم الملف الفعلي للمهمة من GITHUB_WORKFLOW_REF ثم مجموعتها في route، وإلا other."""
    pol = pol or _j(POLICY, {})
    ref = os.environ.get("GITHUB_WORKFLOW_REF", "")
    m = re.search(r"workflows/([^@/]+\.ya?ml)", ref)
    wf = m.group(1) if m else (os.environ.get("GEMINI_TASK") or "")
    for grp, files in (pol.get("route") or {}).items():
        if wf in files or wf == grp:
            return grp
    return "other"


def _div():
    """عدد الأجهزة المتوازية التي تتقاسم الحصة (GBUDGET_DIV أو OCR_NBOOKS): كل جهاز مصفوفة يبدأ بعدّاد صفر خاص به
    فكانت كل مهمة تبلغ حصة المهمة كاملة (٢٤ جهازًا × ١٢٠). فتُقسم الحصة على عدد الأجهزة فيبقى المجموع ضمن السقف."""
    try: n = int(os.environ.get("GBUDGET_DIV") or os.environ.get("OCR_NBOOKS") or 1)
    except ValueError: n = 1
    return max(1, n)


def _leader():
    """الجهاز الأول وحده يرسل التنبيه (GEMINI_KEY_START = رقم الجهاز في المصفوفة): تنبيه واحد بدل واحد لكل جهاز."""
    try: return int(os.environ.get("GEMINI_KEY_START") or 0) == 0
    except ValueError: return True


def _state():
    d = _j(STATE, {})
    day = time.strftime("%Y-%m-%d", time.gmtime())
    if d.get("day") != day:
        d = {"day": day, "n": {}, "warned": []}
    return d


def _save(d):
    try:
        os.makedirs(os.path.dirname(STATE), exist_ok=True)
        json.dump(d, open(STATE, "w", encoding="utf-8"), ensure_ascii=False)
    except Exception:
        pass


def _warn(d, key, text):
    if key in d["warned"]:
        return
    d["warned"].append(key)
    try:
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "notify.py"), text], timeout=40)
    except Exception:
        pass


def gate(task=None):
    """قبل الطلب: يرفع Blocked بسبب عربي، وإلا يعيد الحالة لتمريرها إلى record."""
    pol = _j(POLICY, {"ban": True})
    if pol.get("ban", True):
        raise Blocked("حظر Gemini ساري (data/gemini-budget.json)")
    sw = (_j(SWITCHES, {}).get("s") or {})
    if sw.get("gemini") is False:
        raise Blocked("قاطع الطوارئ: data/switches.json يوقف Gemini")
    task = task or task_of(pol)
    d = _state()
    total = int(pol.get("total_daily", 0) or 0)
    used = sum(d["n"].values())
    shares = pol.get("shares_pct") or {}
    quota = int(total * float(shares.get(task, shares.get("other", 0))) / 100)
    dv = _div()
    if dv > 1: quota = max(1, quota // dv); total = max(1, total // dv)  # حصة هذا الجهاز من حصة المهمة والإجمالي
    used = sum(d["n"].values())
    mine = d["n"].get(task, 0)
    reserve = int(total * float(pol.get("reserve_pct", 0)) / 100)
    if used >= total:
        raise Blocked("بلغ الإجمالي اليومي (%d)" % total)
    pr = pol.get("reserve_for") or []
    if task in pr:
        quota += reserve // max(1, len(pr))  # مهام الأولوية تضيف نصيبها من الاحتياطي إلى حصتها، لا أكثر
    elif used >= total - reserve:
        raise Blocked("ما بقي محجوز للأولوية (%s)" % "، ".join(pr))
    if mine >= quota:
        raise Blocked("بلغت مهمة %s حصتها اليومية (%d)" % (task, quota))
    return d, task


def record(st):
    if not st:
        return
    d, task = st
    d["n"][task] = d["n"].get(task, 0) + 1
    pol = _j(POLICY, {})
    total = int(pol.get("total_daily", 0) or 0)
    wp = float(pol.get("warn_pct", 80))
    shares = pol.get("shares_pct") or {}
    quota = int(total * float(shares.get(task, shares.get("other", 0))) / 100)
    dv = _div()
    if dv > 1: quota = max(1, quota // dv); total = max(1, total // dv)
    if dv > 1 and not _leader():  # أجهزة المصفوفة الأخرى لا تنبّه
        _save(d); return
    if quota and d["n"][task] >= quota * wp / 100:
        _warn(d, "t:" + task, "⚠️ <b>ميزانية Gemini</b>: مهمة %s بلغت %d%% من حصتها اليومية (%d من %d)" % (task, wp, d["n"][task], quota))
    used = sum(d["n"].values())
    if total and used >= total * wp / 100:
        _warn(d, "total", "⚠️ <b>ميزانية Gemini</b>: الإجمالي بلغ %d%% (%d من %d طلبًا)" % (wp, used, total))
    _save(d)


if __name__ == "__main__":
    # فحص يدوي: python3 tools/gbudget.py [مهمة]  يطبع حالة اليوم والسماح الحالي دون تسجيل طلب
    pol = _j(POLICY, {})
    d = _state()
    print(json.dumps({"ban": pol.get("ban", True), "total": pol.get("total_daily"), "used": sum(d["n"].values()), "by_task": d["n"]}, ensure_ascii=False))
    try:
        gate(sys.argv[1] if len(sys.argv) > 1 else None); print("مسموح")
    except Blocked as e:
        print("ممنوع:", e)
