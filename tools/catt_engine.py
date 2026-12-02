"""محرك التشكيل الأول: CATT-EO (مجاني، يعمل على المعالج بلا مفتاح ولا حصة).
يعيد None إن لم تُثبَّت الحزمة، فيعمل Gemini احتياطًا كما كان. لا يُنشر مخرجه إلا بعد تحقق الحروف (transfer/skel) في المستدعي."""
import os, re, threading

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


MAXC = int(os.environ.get("CATT_MAX_CHARS", "180"))  # النموذج يفشل على الأسطر الطويلة (خطأ ONNX)، فتُقطَّع عند حدود الكلمات


def _split(line):
    parts, cur = [], ""
    for w in line.split(" "):
        if cur and len(cur) + 1 + len(w) > MAXC:
            parts.append(cur); cur = w
        else:
            cur = (cur + " " + w) if cur else w
    parts.append(cur)
    return parts


def diacritize_lines(lines):
    """قائمة أسطر -> قائمة أسطر مشكولة (أو None)."""
    m = _model()
    if m is None or not lines:
        return None
    segs, owner = [], []
    for i, l in enumerate(lines):
        for p in _split(l):
            segs.append(p); owner.append(i)
    send = [j for j, t in enumerate(segs) if re.search(r"[ء-ي]", t)]  # ما بلا حروف عربية يبقى كما هو
    try:
        with _LOCK:
            got = m.do_tashkeel_batch([segs[j] for j in send], batch_size=8, verbose=False) if send else []
    except Exception as e:
        print("  خطأ CATT:", str(e)[:100], flush=True)
        return None
    if len(got) != len(send):
        return None
    out = list(segs)
    for j, t in zip(send, got):
        out[j] = t
    res = [[] for _ in lines]
    for o, t in zip(owner, out):
        res[o].append(t)
    return [" ".join(r) for r in res]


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
