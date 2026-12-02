"""محرك التشكيل الأول: CATT-EO (مجاني، يعمل على المعالج بلا مفتاح ولا حصة).
يعيد None إن لم تُثبَّت الحزمة، فيعمل Gemini احتياطًا كما كان. لا يُنشر مخرجه إلا بعد تحقق الحروف (transfer/skel) في المستدعي."""
import os, threading

_M, _LOCK, _FAILED = [None], threading.Lock(), [False]


def enabled():
    return os.environ.get("TK_ENGINE", "catt") != "gemini" and not _FAILED[0]


def _model():
    with _LOCK:
        if _M[0] is None and not _FAILED[0]:
            try:
                from catt_tashkeel import CATTEncoderOnly
                _M[0] = CATTEncoderOnly()
            except Exception as e:  # الحزمة غير مثبتة أو تعذر تنزيل الوزن
                _FAILED[0] = True
                print("  CATT غير متاح، يُستعمل Gemini:", str(e)[:100], flush=True)
        return _M[0]


def diacritize_lines(lines):
    """قائمة أسطر -> قائمة أسطر مشكولة (أو None)."""
    m = _model()
    if m is None or not lines:
        return None
    try:
        with _LOCK:
            return m.do_tashkeel_batch(list(lines), batch_size=8, verbose=False)
    except Exception as e:
        print("  خطأ CATT:", str(e)[:100], flush=True)
        return None


def diacritize_text(text):
    """نص متعدد الأسطر يحفظ الأسطر الفارغة وعددها."""
    lines = text.split("\n")
    idx = [i for i, l in enumerate(lines) if l.strip()]
    out = diacritize_lines([lines[i] for i in idx])
    if out is None or len(out) != len(idx):
        return None
    for i, o in zip(idx, out):
        lines[i] = o
    return "\n".join(lines)
