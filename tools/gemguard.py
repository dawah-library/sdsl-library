#!/usr/bin/env python3
"""حارس استعادة Gemini بعد رفع الحظر (٥ ديسمبر ٢٠٢٦، اعتماد المدير): يُفعَّل بـ GEMINI_SINGLE=1.
القواعد: مفتاح واحد بلا تدوير، نموذج واحد بلا بدائل، سقف طلبات يومي ذاتي أدنى بكثير من الحصة
(GEMINI_DAILY_CAP، الافتراضي 20)، تباعد إلزامي بين الطلبات (GEMINI_MIN_GAP ثانية، الافتراضي 8)،
محاولة واحدة فقط: عند 429/403 توقف فوري (QuotaStop) بلا إعادة آلية.
العدّاد في ملف حالة يومي (GEMINI_CAP_FILE) يُحفظ مع مخرجات المهمة فيبقى بين التشغيلات."""
import json, os, time

CAP = int(os.environ.get("GEMINI_DAILY_CAP", "20") or 20)
GAP = float(os.environ.get("GEMINI_MIN_GAP", "8") or 8)
FILE = os.environ.get("GEMINI_CAP_FILE") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "aigw-state", "gemini-cap.json")


class QuotaStop(Exception):
    pass  # 429/403: أوقف كل شيء فورًا ولا تُعد المحاولة


class CapReached(Exception):
    pass  # بلوغ السقف اليومي الذاتي: توقف طوعي قبل الحصة


def _load():
    try:
        d = json.load(open(FILE, encoding="utf-8"))
    except Exception:
        d = {}
    day = time.strftime("%Y-%m-%d", time.gmtime())
    if d.get("day") != day:
        d = {"day": day, "n": 0}
    return d


def before():
    """يُستدعى قبل كل طلب: يرفض عند بلوغ السقف، وينام حتى يتم التباعد. يعيد الحالة لاستعمال after."""
    d = _load()
    if d.get("n", 0) >= CAP:
        raise CapReached("بلغ السقف اليومي الذاتي (%d طلبًا)؛ توقف طوعي دون الحصة" % CAP)
    dt = time.time() - float(d.get("ts", 0) or 0)
    if dt < GAP:
        time.sleep(GAP - dt)
    return d


def after(d):
    """يُستدعى مرة واحدة لكل طلب أُرسل فعلًا (نجح أو رُفض)."""
    if d is None:
        return
    d["n"] = int(d.get("n", 0)) + 1
    d["ts"] = time.time()
    os.makedirs(os.path.dirname(FILE) or ".", exist_ok=True)
    json.dump(d, open(FILE, "w", encoding="utf-8"), ensure_ascii=False)
