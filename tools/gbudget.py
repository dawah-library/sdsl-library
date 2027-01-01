#!/usr/bin/env python3
"""ميزانية Gemini المركزية: لا تستهلك مهمة واحدة كل المفاتيح (توجيه المالك 72210152).

تُفرض داخل gkeys قبل كل طلب generateContent (الحارس العام لكل مسارات Gemini التي تمر به):
  ١) ban=true في data/gemini-budget.json أو data/switches.json s.gemini=false  → قاطع طوارئ: يُمنع كل طلب.
  ٢) حصة المهمة = total_daily × نسبتها؛ تبلغها فتُمنع وإن بقي لغيرها.
  ٣) احتياطي reserve_pct من الإجمالي لا يمسه إلا review وsharh (أولوية).
  ٤) stop_pct (الافتراضي = warn_pct = 80): قاطع صلب — تُمنع المهمة عند 80% من حصتها، ويُمنع الإجمالي عند 80% من السقف اليومي،
     محسوبًا على التقدير المجمع لكل أجهزة المصفوفة لا على عدّاد الجهاز وحده (سياسة المالك 82704017).
  ٥) عند warn_pct يُرسل إنذار تليجرام مرة واحدة في اليوم (إن كان أدنى من stop_pct).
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


_BASE = None
LOCAL = ("budget_blocked", "skipped429", "skipped_day", "paid_blocked", "downgraded")  # أحداث محلية بلا إرسال مستقل
# عدّاد هذه العملية وحدها: ما سبقها اليوم يأتي من base_usage (data/usage). كان gate يجمع معه d["n"] من ملف الحالة المحفوظ في المستودع
# (يتراكم عبر التشغيلات) فيُحسب كل طلب سابق مرتين (١٢ ديسمبر: review ٣٣ حقيقيًّا + ٢٠ من الملف = ٥٣). الملف يبقى للعرض فقط.
_PROC = {}


def base_usage():
    """استهلاك اليوم (UTC) من تشغيلات سابقة انتهت وحُفظت في data/usage (حقل task): العدّاد اليومي المشترك بين التشغيلات.
    يُقرأ مرة لكل عملية عند أول طلب (لقطة وقت الإقلاع). يعيد {task: عدد، "_keys": {فهرس_المفتاح: [ok, 429]}}."""
    global _BASE
    if _BASE is not None: return _BASE
    out = {"_keys": {}}
    try:
        day = time.strftime("%Y%m%d", time.gmtime()); dd = os.path.join(ROOT, "data", "usage")
        for fn in os.listdir(dd):
            if not fn.startswith(day) or not fn.endswith(".json"): continue
            r = _j(os.path.join(dd, fn), {})
            t = r.get("task")
            if not t: continue
            # الطلبات الشبكية فقط: المحجوب محليًا (budget_blocked/skipped429/skipped_day) لم يغادر الجهاز فلا يُحتسب استهلاكًا.
            # كان يُجمع حقل total كله فيتضخم العدّاد بالمحجوب نفسه (١٢ ديسمبر: ٦٧٦ محسوبًا مقابل ٣٨ طلبًا حقيقيًّا) فيُغلق اليوم بعد أول حجب.
            bms = r.get("by_model_status")
            n = sum(v for k, v in bms.items() if k.rpartition("|")[2] not in LOCAL and not k.startswith("other|")) if isinstance(bms, dict) else int(r.get("total", 0) or 0)  # other = طلبات غير توليد (الملفات)
            out[t] = out.get(t, 0) + n
            for k, v in (r.get("by_key") or {}).items():
                i, _, code = k.split("|")[0], 0, k.split("|")[-1]
                a = out["_keys"].setdefault(i, [0, 0])
                if code == "200": a[0] += v
                elif code == "429": a[1] += v
    except Exception:
        pass
    _BASE = out; return out


def routing():
    return _j(os.path.join(ROOT, "data", "gemini-routing.json"), {})


def exhausted_keys():
    """مفاتيح منهكة اليوم: ١٠ رفضات 429 فأكثر وصفر نجاح في سجل اليوم (استدلال، لا قراءة من Google). تعود تلقائيًا عند 00:00 UTC."""
    return {i for i, (ok, r) in base_usage()["_keys"].items() if r >= 10 and ok == 0}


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
    if task in (pol.get("local_only") or []):
        raise Blocked("مهمة %s محلية مجانية فقط (82704017): لا تستهلك حصة Gemini" % task)
    # ق-٣٢ (طلب المدير ١٨ ديسمبر ٢٠٢٦): المجموعات المؤجلة (paused) لا تطلب Gemini آليًّا؛ واليدوي يقترض الفائض فقط
    manual = os.environ.get("GITHUB_EVENT_NAME", "") in ("workflow_dispatch", "repository_dispatch")
    if task in (pol.get("paused") or []) and not manual:
        raise Blocked("مهمة %s مؤجلة بقرار المدير (ق-٣٢): لا تعمل آليًّا، وتشغيلها اليدوي يقترض الفائض" % task)
    d = _state()
    total = int(pol.get("total_daily", 0) or 0)
    used = sum(d["n"].values())
    shares = pol.get("shares_pct") or {}
    quota = int(total * float(shares.get(task, shares.get("other", 0))) / 100)
    dv = _div()
    base = base_usage(); bt = base.get(task, 0); bsum = sum(v for k, v in base.items() if k != "_keys")
    rt = routing(); borrowed = 0
    left_t = quota - bt; left_total = total - bsum  # ما بقي بعد استهلاك التشغيلات السابقة اليوم
    prio = pol.get("priority_tasks") or []
    if left_t <= 0 and rt.get("redistribute", True) and (task in prio or manual or time.gmtime().tm_hour >= int(rt.get("borrow_after_utc", 18))):
        # إعادة توزيع: يقترض غير المستخدم من حصص المهام الأخرى بعد نافذتها، بالأولوية، ولا يتجاوز الإجمالي ولا يمس الاحتياطي
        order = [t for t in ["review", "sharh"] if t != task] + [t for t in shares if t not in ("review", "sharh", task)]
        for t in order:
            sh = int(total * float(shares.get(t, 0)) / 100) - base.get(t, 0)
            if sh > 0 and t not in (rt.get("no_lend") or []) and (task in prio or t not in prio): borrowed += sh
        borrowed = max(0, min(borrowed, left_total))
        left_t += borrowed
    cap = (pol.get("cap_daily") or {}).get(task)
    if cap is not None: left_t = min(left_t, int(cap) - bt)  # ق-٣٨: سقف يومي لا يتجاوزه الاقتراض ولا التشغيل اليدوي
    allow = max(0, left_t // dv) if dv > 1 else max(0, left_t)
    allow_total = max(0, left_total // dv) if dv > 1 else max(0, left_total)
    d["_borrowed"] = borrowed
    used = sum(_PROC.values())
    mine = _PROC.get(task, 0)
    if used >= allow_total: raise Blocked("بلغ الإجمالي اليومي (%d)" % total)
    if mine >= allow: raise Blocked("بلغت مهمة %s حصتها اليومية (%d%s)" % (task, quota, "، بعد الاقتراض %d" % borrowed if borrowed else ""))
    # قاطع صلب عند stop_pct من الحصة والإجمالي (سياسة 82704017): التقدير مجمع على كل الأجهزة، فلا تتجاوزه المصفوفة
    sp = float(pol.get("stop_pct", pol.get("warn_pct", 80)) or 80)
    eff_task = bt + mine * dv
    eff_total = bsum + used * dv
    fl = int(total * float((pol.get("floor_pct") or {}).get(task, 0) or 0) / 100)  # أرضية دنيا: قاطع الإجمالي لا يحجب مهمة لم تبلغ أرضيتها بعد (٣١ ديسمبر: شبهات وردود كانت تُحجب بعد أن يستهلك التدقيق معظم الإجمالي فتنقطع بلا نشر)
    if total and eff_total >= total * sp / 100 and not (fl and eff_task < fl):
        raise Blocked("قاطع %d%%: الإجمالي اليومي بلغ %d من %d" % (sp, eff_total, total))
    eff_quota = quota + borrowed  # الحصة الفعلية بعد إعادة التوزيع، فيبقى الاقتراض ممكنًا ضمن قاطع الإجمالي
    if eff_quota and eff_task >= eff_quota * sp / 100:
        raise Blocked("قاطع %d%%: مهمة %s بلغت %d من حصتها الفعلية (%d)" % (sp, task, eff_task, eff_quota))
    return d, task


def record(st):
    if not st:
        return
    d, task = st
    d["n"][task] = d["n"].get(task, 0) + 1
    _PROC[task] = _PROC.get(task, 0) + 1
    pol = _j(POLICY, {})
    total = int(pol.get("total_daily", 0) or 0)
    wp = float(pol.get("warn_pct", 80))
    shares = pol.get("shares_pct") or {}
    quota = int(total * float(shares.get(task, shares.get("other", 0))) / 100)
    dv = _div()
    if dv > 1: quota = max(1, quota // dv); total = max(1, total // dv)
    if dv > 1 and not _leader():  # أجهزة المصفوفة الأخرى لا تنبّه
        _save(d); return
    base = base_usage(); bt = base.get(task, 0); bsum = sum(v for k, v in base.items() if k != "_keys")
    eff = bt + _PROC[task] * dv  # تقدير: استهلاك التشغيلات السابقة + نصيب هذا الجهاز مضروبًا في عدد الأجهزة
    if quota and eff >= quota * wp / 100 and bt < quota * wp / 100:  # العتبة تُعبَر في هذه التشغيلة فقط، فلا تتكرر في كل تشغيلة لاحقة
        _warn(d, "t:" + task, "⚠️ <b>ميزانية Gemini</b>: مهمة %s بلغت %d%% من حصتها اليومية (%d من %d)" % (task, wp, eff, quota))
    used = bsum + sum(_PROC.values()) * dv
    if total and used >= total * wp / 100 and bsum < total * wp / 100:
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
