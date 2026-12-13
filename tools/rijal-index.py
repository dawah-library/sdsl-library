#!/usr/bin/env python3
"""فهرس الرواة لخدمة «التعريف بالراوي» (طلب المدير ١٣ ديسمبر ٢٠٢٦): بلا نموذج.

يقرأ كتب الرجال الموجودة في المكتبة، ويخرج لكل راوٍ ترجمته وموضعها، ومفاتيح بحث عن اسمه كما يرد في الأسانيد:
  - «تقريب التهذيب» لابن حجر (taqrib): كل ترجمة «# رقم الاسم الحكم الطبقة الرموز».
  - «تهذيب الكمال» للمزي (tahdhibkamal) إذا استُورد من طابور turath.io: تُربط ترجمته المطولة بالراوي نفسه بمطابقة الاسم.
الناتج:
  data/rijal/r.json  = {src, r: [[رقم، الاسم، باقي الترجمة، "الكتاب:الصفحة"، رموز الكتب، طويلة "الكتاب:الصفحة" أو ""]]}
  data/rijal/k.json  = {مفتاح مطبَّع: [أرقام الرواة]} (أشهر ١٢ احتمالًا، مرتبة بكثرة الرواية في الكتب)
ويستعمله rijal.js: يميز أسماء الرواة في الإسناد، ويفتح عند الضغط نافذة بالترجمة.
"""
import collections, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "rijal")
DIA = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]")
# أوصاف الحكم التي تبدأ بها ترجمة «التقريب» بعد الاسم
JUDGE = re.compile(r"\s(ثقة|صدوق|مقبول|ضعيف|متروك|لين|مجهول|كذاب|كذبوه|لا بأس|صحابي|صحابية|له صحبة|له رؤية|مستور|ثبت|حافظ|إمام|فقيه|متهم|يقال|قيل|مختلف في صحبته|وثقه|ذكره|من الأولى|من الثانية|من الثالثة|من الرابعة|من الخامسة|من السادسة|من السابعة|من الثامنة|من التاسعة|من العاشرة|من الحادية|من الثانية عشرة|من كبار|من صغار|من أوساط|أحد|شيخ|نزيل)(?=\s|$)")
SYMS = {"خ", "م", "د", "ت", "س", "ق", "ع", "٤", "4", "بخ", "خت", "مد", "تم", "سي", "كن", "ل", "عس", "فق", "قد", "مق", "ص", "ر", "ي", "عخ", "خد", "كد", "سي", "ز", "ف"}
CUT = 12
STOPK = {"الله", "عبد الله", "رسول", "النبي", "ابي", "ابو", "ابن", "بن", "ام"}
# ألفاظ ضبط الاسم في «التقريب» («بفتح المثناة وسكون الراء») ليست أنسابًا
SPELL = set("المثناه المعجمه المهمله الموحده الراء النون الفوقانيه التحتانيه الياء الواو الميم الهاء الزاي اللام الكاف الفاء القاف السين الشين الصاد الضاد الطاء الظاء العين الغين الدال الذال الجيم الحاء الخاء الثاء التاء الباء الالف الهمزه الاولي الثانيه الاخره المثلثه التحتيه الفوقيه المفتوحه المضمومه المكسوره الساكنه المشدده الثقيله الخفيفه التصغير".split())


def nz(s):
    s = DIA.sub("", s)
    s = re.sub("[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    return re.sub(r"[^ء-ي ]", " ", s).split()


def units(toks):
    """يضم «عبد»/«أبو»/«ابن»/«ذو» إلى ما بعدها: «عبد الله» وحدة واحدة."""
    out, i = [], 0
    while i < len(toks):
        t = toks[i]
        if t in ("عبد", "عبيد", "ابو", "ابي", "ابا", "ابن", "ذو", "ذي", "ام", "بنت") and i + 1 < len(toks) and toks[i + 1] != "بن":
            out.append(t + " " + toks[i + 1]); i += 2
        else:
            out.append(t); i += 1
    return out


def keys_of(name):
    name = re.split(r"\s(?:عن|يروي|روى|صاحب|هو|وهو|وقيل|يقال|وفي|في)\s", " " + name + " ")[0]
    u = units(nz(name)); ks = set()
    if not u: return ks
    chain = [u[0]]; i = 1
    while i + 1 < len(u) and u[i] == "بن":
        chain += ["بن", u[i + 1]]; i += 2
    rest = u[i:]
    nis = [x for x in rest if x.startswith("ال") and len(x) > 3 and x not in SPELL]
    kun = [x for x in rest if x.split(" ")[0] in ("ابو", "ابي", "ابا")]
    for j in range(1, len(chain) + 1, 2):  # «A»، «A بن B»، «A بن B بن C»…
        ks.add(" ".join(chain[:j]))
        for n in nis: ks.add(" ".join(chain[:j]) + " " + n)
    for k in kun:
        ks.add(k)
        for n in nis: ks.add(k + " " + n)
    for n in nis: ks.add(n)
    if len(chain) >= 3: ks.add("ابن " + chain[2])  # «ابن عمر»، «ابن مسعود»
    if len(chain) >= 5: ks.add("ابن " + chain[4])  # نسبة إلى الجد: «ابن عقيل»، «ابن جريج»
    # «عثمان بن محمد … أبو الحسن بن أبي شيبة» يرد في الإسناد «عثمان بن أبي شيبة»
    for j in range(len(rest) - 1):
        if rest[j] == "بن" and rest[j + 1].split(" ")[0] in ("ابي", "ابو") or rest[j] == "بن" and j and rest[j - 1].split(" ")[0] in ("ابو", "ابي"):
            ks.add(chain[0] + " بن " + rest[j + 1]); ks.add("ابن " + rest[j + 1].replace("ابو ", "ابي "))
    ks -= STOPK
    if u[0].startswith("ابن ") or u[0].startswith("ابو "): ks.add(u[0])
    return ks


def taqrib():
    d = json.load(open(os.path.join(ROOT, "data", "books", "taqrib.json"), encoding="utf-8"))
    for pi, pg in enumerate(d["pages"]):
        for m in re.finditer(r"(?m)^#\s*([\d٠-٩]+)\s+(.+)$", pg):
            n, t = int(m.group(1).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789"))), m.group(2).strip()
            j = JUDGE.search(" " + t)
            name, rest = (t[:j.start()].strip(), t[j.start():].strip()) if j else (t, "")
            name = re.sub(r"^(?:(?:%s)\s+)+" % "|".join(sorted(SYMS, key=len, reverse=True)), "", name)  # رمز ترجمة سابقة التصق بالاسم
            toks = t.split(); sy = []
            while toks and toks[-1] in SYMS: sy.insert(0, toks.pop())
            if sy and rest.endswith(" ".join(sy)): rest = rest[: -len(" ".join(sy))].strip()  # الرموز تُعرض وحدها بأسماء أصحابها
            yield n, name, rest, "taqrib:%d" % (pi + 1), " ".join(sy)


def aliases():
    """فصل «الألقاب والأنساب» آخر «التقريب»: «# الأعمش سليمان بن مهران» بلا رقم: اللقب ثم صاحبه."""
    d = json.load(open(os.path.join(ROOT, "data", "books", "taqrib.json"), encoding="utf-8"))
    for pg in d["pages"]:
        for m in re.finditer(r"(?m)^#\s+([^\d٠-٩\n][^\n]{3,120})$", pg):
            yield [w for w in m.group(1).split() if w != "هو"]


def main():
    R, K = [], collections.defaultdict(set)
    for i, (n, name, rest, at, sy) in enumerate(taqrib()):
        R.append([n, name, rest, at, sy, ""])
        for k in keys_of(name): K[k].add(i)
    # الألقاب: يُقدَّم صاحب اللقب على غيره ممن يشاركه فيه
    PRI = collections.defaultdict(set); na = 0
    for w in aliases():
        for k in range(1, len(w)):
            tgt = " ".join(units(nz(" ".join(w[k:]))))
            c = K.get(tgt, set())
            if not c: continue
            al = re.sub(r"^بن ", "ابن ", " ".join(units(nz(" ".join(w[:k])))))
            need = [x for x in nz(al) if x not in ("ابن", "بن", "ابو", "ابي")]
            c2 = {i for i in c if all(x in nz(R[i][1]) for x in need)} if need else (c if len(c) == 1 else set())
            if al and c2:
                for a in {al} | ({x for x in (units(nz(al))[0], units(nz(al))[-1]) if x.startswith(("ابن ", "ابو ", "ال"))} if len(c2) == 1 and "اخي" not in al else set()):
                    K[a] |= c2; PRI[a] |= c2
                na += 1
            break
    # «تهذيب الكمال»: إذا استُورد، تُربط كل ترجمة بالراوي المطابق اسمه تمامًا (السلسلة كاملة) لتُعرض «الترجمة المطولة»
    import glob
    tk = sorted(glob.glob(os.path.join(ROOT, "vols", "tahdhibkamal-v*.json"))) + glob.glob(os.path.join(ROOT, "data", "books", "tahdhibkamal.json"))
    linked = 0
    for f in tk:
        bid = os.path.basename(f)[:-5]
        for pi, pg in enumerate(json.load(open(f, encoding="utf-8"))["pages"]):
            # رأس الترجمة: «١٢٣ - خ م د: فلان بن فلان …»؛ يُربط بالسلسلة الأطول التي لا يحملها غير راوٍ واحد في «التقريب»
            for m in re.finditer(r"(?m)^[\d٠-٩]+\s*-\s*(?:[^:\n]{1,30}:\s*)?([^\n:،(]{6,120})", pg):
                u = units(nz(m.group(1))); chain = [u[0]] if u else []; i = 1
                while i + 1 < len(u) and u[i] == "بن": chain += ["بن", u[i + 1]]; i += 2
                for j in range(len(chain), 2, -2):
                    c = K.get(" ".join(chain[:j]), set())
                    if len(c) == 1:
                        idx = next(iter(c))
                        if not R[idx][5]: R[idx][5] = "%s:%d" % (bid, pi + 1); linked += 1
                        break
    # الاسم المشترك (الزهري، سفيان) يبقى بأشهر من يحمله: الأكثر رواية في الكتب (ع = الستة، ٤ = السنن)
    def fame(i):  # ثم طول الترجمة: المشاهير أطول وصفًا في «التقريب»
        sy = R[i][4].split(); return sum(7 if x == "ع" else 4 if x in ("٤", "4") else 1 for x in sy) * 1000 + min(499, len(R[i][2])) + (500 if re.search(r"صحاب|أم المؤمنين", R[i][1] + " " + R[i][2]) else 0)
    # المشترك كثيرًا بلا لقب يعيّنه (محمد، أو كنية وحدها كأبي عبد الله) يوسَم بـ -1: لا يُميَّز في الإسناد إلا إذا عيّنه ما بعده
    keys = {k: sorted(v, key=lambda i: (i not in PRI.get(k, ()), -fame(i)))[:CUT] + ([-1] if not PRI.get(k) and (len(v) > 25 or (k.startswith(("ابو ", "ابي ")) and " " not in k[4:] and len(v) > 4)) else []) for k, v in K.items() if k not in STOPK}
    os.makedirs(OUT, exist_ok=True)
    json.dump({"src": "تقريب التهذيب لابن حجر" + ("، مع الإحالة إلى تهذيب الكمال للمزي" if linked else ""), "r": R},
              open(os.path.join(OUT, "r.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(keys, open(os.path.join(OUT, "k.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"الرواة {len(R)}، المفاتيح {len(keys)}، المشتركة بين أكثر من {CUT} (اقتُصر على أشهرهم) {sum(len(v) > CUT for v in K.values())}، الألقاب {na}، الربط بتهذيب الكمال {linked}")


if __name__ == "__main__":
    main()
