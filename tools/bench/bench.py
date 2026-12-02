#!/usr/bin/env python3
"""قياس محركات التشكيل مجانية المصدر على عينة من كتبنا (قراءة فقط؛ لا يكتب في بيانات الكتب)."""
import json, re, sys, time, unicodedata
S = json.load(open("tools/bench/sample.json", encoding="utf-8"))["tashkeel"]
HR = re.compile("[\u064B-\u0652]"); LET = re.compile("[\u0621-\u064A]")
strip = lambda t: HR.sub("", t.replace("\u0640", ""))


def marks(t):
    """قائمة (حرف، حركاته) لكل حرف عربي."""
    out = []
    for ch in t:
        if LET.match(ch): out.append([ch, []])
        elif HR.match(ch) and out: out[-1][1].append(ch)
    return [(c, "".join(sorted(m))) for c, m in out]


def score(ref, pred):
    a, b = marks(ref), marks(pred)
    if [x[0] for x in a] != [x[0] for x in b]: return None
    words = re.findall(r"[\u0621-\u064A\u064B-\u0652]+", ref)
    # حدود الكلمات: آخر حرف في كل كلمة
    last = set(); i = 0
    for w in words:
        n = len(LET.findall(w)); i += n; last.add(i - 1)
    tot = err = tot_m = err_m = 0; we = wt = 0; wid = 0; w_bad = False; cnt = 0
    for k, ((c, m1), (_, m2)) in enumerate(zip(a, b)):
        if m1:  # لا تُحسب الحروف التي لا حركة لها في المرجع
            tot += 1; e = m1 != m2; err += e
            if k not in last: tot_m += 1; err_m += e
        if k in last: pass
    return tot, err, tot_m, err_m


def run(name, fn):
    t0 = time.time(); T = E = TM = EM = 0; bad = 0; outs = []
    texts = [strip(x["t"]) for x in S]
    preds = fn(texts)
    dt = time.time() - t0
    for x, p in zip(S, preds):
        r = score(x["t"], p)
        if r is None: bad += 1; outs.append((x["t"], p)); continue
        T += r[0]; E += r[1]; TM += r[2]; EM += r[3]
    print("RESULT %s: DER_all=%.2f%% DER_noCaseEnd=%.2f%% letters=%d lines=%d letter_changed=%d sec_total=%.1f sec_per_line=%.2f" % (name, 100 * E / max(T, 1), 100 * EM / max(TM, 1), T, len(S), bad, dt, dt / len(S)), flush=True)
    for i in range(3): print("  EX", name, "|", strip(S[i]["t"])[:70], "=>", preds[i][:90], flush=True)
    return preds


if __name__ == "__main__":
    which = sys.argv[1]
    if which == "v3":
        import torch
        from transformers import AutoModel, AutoTokenizer
        torch.set_num_threads(4)
        mid = "gyoom-sa/Tashkeel-v3"  # نسخة غير مقيَّدة (Apache-2.0) من الأصل المقيَّد
        tk = AutoTokenizer.from_pretrained(mid, trust_remote_code=True); m = AutoModel.from_pretrained(mid, trust_remote_code=True).eval()
        run("Tashkeel-v3", lambda xs: m.diacritize(xs, tokenizer=tk, device=torch.device("cpu"), batch_size=16))
    elif which == "t50m":
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer
        torch.set_num_threads(4)
        mid = "ahmedsamirtarjama/Tashkeel-50M"
        tk = AutoTokenizer.from_pretrained(mid); tk.padding_side = "left"
        if tk.pad_token is None: tk.pad_token = tk.eos_token
        m = AutoModelForCausalLM.from_pretrained(mid, torch_dtype=torch.float32).eval()
        def f(xs):
            res = []
            for x in xs:
                inp = tk("قم بتشكيل هذة الجمله : %s\n" % x, return_tensors="pt")
                with torch.inference_mode():
                    o = m.generate(**inp, max_new_tokens=min(512, len(x) * 3 + 20), do_sample=False, pad_token_id=tk.pad_token_id)
                res.append(tk.decode(o[0][inp["input_ids"].shape[1]:], skip_special_tokens=True).strip())
            return res
        run("Tashkeel-50M", f)
    elif which in ("catt_eo", "catt_ed"):
        from catt_tashkeel import CATTEncoderOnly, CATTEncoderDecoder
        m = CATTEncoderOnly() if which == "catt_eo" else CATTEncoderDecoder()
        run(which, lambda xs: m.do_tashkeel_batch(xs, batch_size=8, verbose=False))
