#!/usr/bin/env python3
"""مراجعة تشكيل ما سيُسجَّل صوتًا قبل تسجيله (ق-٨٨) — docs/hadith-voice.md
كل محرك يُعطى النص مرقَّم الكلمات، ويعيد الكلمات الخاطئة الضبط وحدها. ولا يُقبل تغيير حرف، ولا تصحيح انفرد به محرك واحد.
  python3 tools/voice-review.py bench <محرك>   القياس على ما صُحّح باليد (data/qa/voice-gold.json)"""
import concurrent.futures as cf, collections, json, os, re, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
MARK = re.compile("[\u064b-\u0652\u0670]")
FREE = {"qwen": ("groq", "qwen/qwen3.8-27b"), "oss": ("groq", "openai/gpt-oss-120b"), "gemma": ("cf", "@cf/google/gemma-4-26b-a4b-it"), "cohere": ("co", "command-a-plus-05-2026")}
PROMPT = """أنت إمام في النحو والصرف وضبط ألفاظ الحديث. هذا نص شرح حديث شكّله محرك آلي، وسيُقرأ بالصوت على تشكيله هذا، فالخطأ فيه يُسمع.
كل كلمة قبلها رقمها. أعرب كل جملة في نفسك، ثم راجع كل كلمة:
- الحركة الأخيرة بحسب إعرابها: المعطوف والنعت والبدل على إعراب متبوعه، واسم إنّ وخبر كان، والمضاف إليه، والممنوع من الصرف، والفعل المنصوب والمجزوم.
- البناء للمعلوم والمجهول، والضمير المقصود.
- ضبط بنية الكلمة ومعناها في هذا السياق، وضبط الأعلام والأنساب والغريب كما في المعاجم وكتب الضبط.
اذكر الكلمات الخاطئة الضبط وحدها. ولا تذكر ما له وجه صحيح، ولا الكلمة التي نقصت حركة لا تُلبس، ولا تغيّر حرفًا ولا همزة.
أخرج JSON وحده: [{"n": رقم الكلمة, "w": "الكلمة بضبطها الصحيح", "y": "السبب بإيجاز"}]، وإن سلم النص فأخرج [].

"""
nom = lambda t: re.sub("[\u064b-\u0652\u0670]{2,}", lambda m: "".join(sorted(m[0], key=lambda c: (c != "\u0651", c))), t)  # الشدة قبل الحركة
bare = lambda t: MARK.sub("", t)


def ask(eng, t):
    """{رقم الكلمة: ضبطها الصحيح}؛ وNone إذا تعذر المحرك."""
    W = t.split(); n = iter(range(len(W))); p = PROMPT + "\n".join(" ".join("%d:%s" % (next(n), w) for w in l.split()) for l in t.split("\n"))
    if eng in FREE:
        import aigw; r = None
        for k in range(4):
            try: r = aigw._chat(*FREE[eng], "أخرج JSON وحده.", p, 6000); break
            except KeyError: return None
            except Exception as e: print("  ", eng, str(e)[:90], flush=True); time.sleep(25)
        m = re.search(r"\[.*\]", r or "", re.S)
        try: r = json.loads(m[0]) if m else None
        except ValueError: r = None
    else:
        import tashjir as T; T.MODELS = [eng]; r = T._gemini_pool(p)
    if isinstance(r, dict): r = next((v for v in r.values() if isinstance(v, list)), None)
    if not isinstance(r, list): return None
    O = {}
    for x in r:
        try: i, w = int(x["n"]), nom(re.sub("^\\d+:", "", str(x["w"]).strip()))
        except (KeyError, TypeError, ValueError): continue
        if not 0 <= i < len(W): continue
        a = re.sub("^[^\u0621-\u064a]+|[^\u0621-\u0652\u0670]+$", "", W[i]); w = re.sub("^[^\u0621-\u064a]+|[^\u0621-\u0652\u0670]+$", "", w)
        if a and bare(a) == bare(w) and a != w: O[i] = W[i].replace(a, w)
    return O


def bench(e):
    """سطر RESULT لكل نص؛ والنصوص تتوازى في المحركات المجانية، ولا تتوازى في Gemini (له فاصل بين طلباته)."""
    G = json.load(open(os.path.join(ROOT, "data", "qa", "voice-gold.json"), encoding="utf-8"))
    def one(k): t0 = time.time(); r = ask(e, G[k]["before"]); print("RESULT " + json.dumps([e, k, r, round(time.time() - t0)], ensure_ascii=False), flush=True)
    with cf.ThreadPoolExecutor(2 if e in FREE else 1) as x: list(x.map(one, range(len(G))))


if __name__ == "__main__":
    if sys.argv[1] == "bench": bench(sys.argv[2])
