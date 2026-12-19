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
                print("  CATT غير متاح في هذه الجولة (لا إنتاج بـGemini؛ 94267749):", str(e)[:100], flush=True)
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


# ---- المحرك الثاني: Tashkeel-v3 (MARBERT+CRF، Apache-2.0، نسخة غير مقيَّدة؛ قياسنا ٢ ديسمبر: DER 2.75% مقابل 3.04% لـCATT-EO على العيّنة نفسها، ٠٫٢٢ ث/سطر) ----
_V3, _V3F = [None], [False]
V3_ID = os.environ.get("TK_V3_ID", "gyoom-sa/Tashkeel-v3")


def _v3():
    with _LOCK:
        if _V3[0] is None and not _V3F[0] and os.environ.get("TK_V3", "1") != "0":
            try:
                import torch
                from transformers import AutoModel, AutoTokenizer
                torch.set_num_threads(4)
                tk = AutoTokenizer.from_pretrained(V3_ID, trust_remote_code=True)
                m = AutoModel.from_pretrained(V3_ID, trust_remote_code=True, torch_dtype=torch.float32).eval()
                _V3[0] = (m, tk, torch)
            except Exception as e:
                _V3F[0] = True
                print("  Tashkeel-v3 غير متاح:", str(e)[:100], flush=True)
        return _V3[0]


def v3_lines(lines):
    """نفس عقد diacritize_lines بمحرك Tashkeel-v3 (أو None)."""
    v = _v3()
    if v is None or not lines:
        return None
    m, tk, torch = v
    segs, owner = [], []
    for i, l in enumerate(lines):
        for p in _split(l):
            segs.append(p); owner.append(i)
    send = [j for j, t in enumerate(segs) if re.search(r"[ء-ي]", t)]
    try:
        with _LOCK:
            got = m.diacritize([segs[j] for j in send], tokenizer=tk, device=torch.device("cpu"), batch_size=16) if send else []
    except Exception as e:
        print("  خطأ Tashkeel-v3:", str(e)[:100], flush=True)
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


def v3_text(text):
    lines = text.split("\n")
    idx = [i for i, l in enumerate(lines) if l.strip()]
    out = v3_lines([lines[i] for i in idx])
    if out is None or len(out) != len(idx):
        return None
    for i, o in zip(idx, out):
        lines[i] = o
    return "\n".join(lines)
