#!/usr/bin/env python3
"""راصد الشبهات والاتهامات الجديدة خارج المكتبة (طلب المدير ٢٨ ديسمبر ٢٠٢٦: «تفعيل آلية جمع الشبهات والاتهامات والرد عليها، وليس الاكتفاء بما جُمع»).

كل يوم وبلا نموذج: يبحث في أخبار جوجل وبينج ونتائج يوتيوب عن اتهام للدعوة السلفية أو مشايخها أو حزب النور، وعن الشبهات الرائجة على الإسلام والسنة،
ويقبل ما اجتمع فيه المقصود ولفظ الاتهام، ويترك المكرر وما له بطاقة أو مسودة. الناتج data/shubuhat/watch.json للإدارة وحدها (#/shubuhat)،
ومنه يأخذ tools/shubuhat-mine.py الجديد فيجمع ردوده من المكتبة ويصوغ مسودته؛ وما لا رد له في المكتبة يبقى «يحتاج إلى رد من المشايخ».
المحفوظ: العنوان والرابط والتاريخ ومقتطف قصير موضع الاتهام، لا نص المادة كلها. ولا يُرصد إلا ما نُشر للعموم عن كيانات وشخصيات عامة.

الاستعمال: python3 tools/shubuhat-watch.py [--dry]"""
import hashlib, html, importlib.util, json, os, re, sys, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def mod(n, f):
    s = importlib.util.spec_from_file_location(n, os.path.join(ROOT, "tools", f)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
M, N = mod("shb_mine", "shubuhat-mine.py"), mod("maj_news", "majalla-news.py")
norm, P = M.norm, os.path.join(ROOT, "data", "shubuhat", "watch.json")

ENT = ["الدعوة السلفية", "حزب النور", "ياسر برهامي", "محمد إسماعيل المقدم", "عبد المنعم الشحات", "سلفيو الإسكندرية", "أحمد فريد السلفي", "سعيد عبد العظيم", "يونس مخيون", "نادر بكار", "أحمد حطيبة"]
QD = [e + " " + a for e in ENT[:3] for a in ("اتهام", "خيانة", "تناقض", "هجوم", "فضيحة", "ينتقد")] + [e + " " + a for e in ENT[3:] for a in ("اتهام", "هجوم")] + ["الدعوة السلفية غزة موقف", "حزب النور الانتخابات انتقادات", "السلفيون والأمن اتهام", "السلفية المدخلية وبرهامي"]
QI = ["الطعن في صحيح البخاري", "إنكار السنة النبوية القرآنيون", "الحجاب ليس فريضة", "تجديد الخطاب الديني إلغاء حد الردة", "المساواة في الميراث جدل", "التشكيك في الصحابة", "السلفية والتطرف", "فتاوى ابن تيمية والإرهاب", "شبهات الملحدين حول الإسلام"]
ENT_RX = re.compile("|".join(M._wpat(w) for w in ENT + ["برهامي", "السلفيين", "السلفيون", "السلفية", "مشايخ السلفية"]))
MINE = re.compile(r"^(?:ال)?رد (?:علي (?:من|شبه|افتراء|اكاذيب|دعوي|زعم)|(?:الشيخ|الدكتور|د |المهندس|م ))|(?:الشيخ|الدكتور|برهامي|الشحات) (?:يرد|ترد) علي")  # ردود المشايخ أنفسهم لا اتهامات
NAMES = r"(?:برهامى|برهامي|مخيون|الشحات|بسيوني|بكار|المقدم|حطيبة|عبد العظيم|حزب النور|الدعوة السلفية)"
# المتكلم من مشايخنا: «برهامي: …»، «مخيون في حوار…: …»، «حزب النور يهاجم…» — كلامهم في غيرهم لا اتهام لهم
SPEAK = re.compile(NAMES + r"[^:«»]{0,70}\s*:|" + NAMES + r"[\"”»]?\s+(?:\S+\s+){0,3}?(?:يفتح|يهاجم|ي?نتقد|يحذر|تحذر|يكشف|يؤكد|يرد|ترد|تهاجم|تنتقد|يتهم|تتهم|يستنكر|تستنكر|يفضح)(?=\s)")
OBJ = re.compile(r"(?:يتهم|تتهم|اتهم|اتهام\S*|ضد|هجوم\S* على|خيانة|تناقض\S*|فضيحة|فضائح)\s+(?:\S+\s+){0,2}?" + NAMES)  # وهم المقصودون
ISLOK = re.compile(r"يحذر|تحذر|لا يجوز|جريم[هة]|مركز الازهر|خطيب|يرد علي|ترد علي|مفتي|الافتاء")  # تحذير من الشبهة لا شبهة
CORE = re.compile("|".join(M._wpat(w) for w in ENT + ["برهامي"]))
ABROAD = re.compile(r"السودان|اليمن|ليبيا|الجزائر|الكويت|تونس|المغرب|لبنان|الاردن|غانا|نيجيريا|الصومال")  # دعوات سلفية في بلاد أخرى
ACC = re.compile(r"(?:^|\s)[وفبكل]{0,2}(?:ال)?(?:اتهام\S*|يتهم\S*|اتهم\S*|متهم\S*|خيان\S*|خان\S{0,3}|خائن\S*|خون[هة]|مداهن\S*|عمال[هة]|عملاء|عميل|تناقض\S*|متناقض\S*|فضيح[هة]|فضائح|يفضح|هجوم|يهاجم\S*|هاجم\S*|ينتقد\S*|انتقاد\S*|انتقد\S*|سقوط|سقط\S?|باع\S?|تطرف|متطرف\S*|ارهاب\S*|تكفير\S*|تحريض\S*|ركون|نفاق|منافق\S*|يكذب|كذب|اكاذيب|تواطؤ|متواطئ\S*|تخاذل|خذلان|تلون|متلون\S*|انقلاب\S*|دماء|طعن|يطعن|ضلال|بدع[هة]|مبتدع|مرجئ\S*|حل|رد|يرد)(?=\s|$)")
WEAK = re.compile(r"(?:^|\s)(?:ال)?(?:حل|رد|يرد|سقط\S?|هجوم|ضلال|بدع[هة]|دماء)(?=\s|$)")  # لا تكفي وحدها
ISL = re.compile(r"(?:ليس (?:فرض|فريض)|انكار|ينكر|منكر\S* السن|التشكيك|يشكك|تشكيك|الطعن|طعن|يطعن|الغاء|ليست? حج|يناقض|جدل|اساطير|شبه[هة]|شبهات|خراف)")
ISLT = re.compile(r"البخاري|السن[هة] النبوي|الحجاب|النقاب|الميراث|الصحاب|حد الرد|القراني|ابن تيمي|القران|الشريع|الحديث النبوي|الاسلام")
OURS = re.compile(r"salafvoice|anasalafy|dawahlibrary|alnourpartyeg|fath-news|بوابة الفتح|انا السلفي|صوت السلف|حزب النور$|الفتح$")
JUNK = re.compile(r"مباراه|الدوري|سعر|اسعار|مسلسل|حلقه رقم|الطقس")

def kind(t):
    n = norm(t)
    if JUNK.search(n) or len(n) < 18 or MINE.search(n) or SPEAK.search(t) and not OBJ.search(t): return ""
    a = [m for m in ACC.findall(" " + n)]
    if a and not ABROAD.search(n) and (CORE.search(n) or ENT_RX.search(n) and not all(WEAK.search(" " + z.strip()) for z in a)): return "dawah"
    return "islam" if not ISLOK.search(n) and ISL.search(n) and ISLT.search(n) else ""

def vague(it):
    """لا يُعرف من العنوان ما الاتهام نفسه (مقطع أو عنوان «الرد على فلان»): لا يُصاغ له رد آليًّا، بل تنظره الإدارة."""
    n = norm(it["t"] + " " + it.get("x", "")); return it["c"] == "dawah" and all(WEAK.search(" " + z.strip()) for z in ACC.findall(" " + n))
def gnews(q):
    x, _ = N.get("https://news.google.com/rss/search?q=" + urllib.parse.quote(q + " when:60d") + "&hl=ar&gl=EG&ceid=EG:ar"); out = []
    for i in re.findall(r"<item>(.*?)</item>", x if isinstance(x, str) else x.decode("utf-8", "ignore"), re.S):
        g = lambda t: html.unescape(re.sub(r"<!\[CDATA\[|\]\]>", "", (re.search(r"<%s[^>]*>(.*?)</%s>" % (t, t), i, re.S) or [0, ""])[1])).strip()
        src = g("source"); t = g("title"); t = t[:-len(src) - 3] if src and t.endswith(" - " + src) else t
        out.append({"t": t, "u": g("link"), "src": src, "d": N.iso(g("pubDate")) or "", "via": "gn"})
    return out
def bing(q):
    x, _ = N.get("https://www.bing.com/news/search?q=" + urllib.parse.quote(q) + "&format=rss&setlang=ar&cc=EG"); out = []
    for i in re.findall(r"<item>(.*?)</item>", x if isinstance(x, str) else x.decode("utf-8", "ignore"), re.S):
        g = lambda t: html.unescape(re.sub(r"<!\[CDATA\[|\]\]>", "", (re.search(r"<%s[^>]*>(.*?)</%s>" % (t, t), i, re.S) or [0, ""])[1])).strip()
        u = g("link"); r = urllib.parse.parse_qs(urllib.parse.urlparse(u).query).get("url"); u = r[0] if r else u
        out.append({"t": g("title"), "u": u, "src": g("News:Source") or urllib.parse.urlparse(u).netloc, "d": N.iso(g("pubDate")) or "", "x": re.sub(r"<[^>]+>", "", g("description"))[:500], "via": "bing"})
    return out
def yt(q):
    x, _ = N.get("https://www.youtube.com/results?search_query=" + urllib.parse.quote(q) + "&sp=EgIIBA%253D%253D&hl=ar")  # المرفوع خلال شهر
    x = x if isinstance(x, str) else x.decode("utf-8", "ignore"); out = []
    for m in re.finditer(r'"videoRenderer":\{"videoId":"([\w-]{11})".*?"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"\}\].*?"ownerText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"', x):
        out.append({"t": json.loads('"%s"' % m[2]), "u": "https://www.youtube.com/watch?v=" + m[1], "src": "يوتيوب: " + json.loads('"%s"' % m[3]), "d": "", "via": "yt"})
    return out

def body(it):
    """مقتطف موضع الاتهام من صفحة الخبر (≤ ٦٠٠ حرف)؛ وإن تعذر فالعنوان وحده."""
    if it["via"] == "yt": return
    try:
        if it["via"] == "gn": it["u"] = N.gn_decode(it["u"]) or it["u"]
        x, _ = N.get(it["u"], t=15); x = x if isinstance(x, str) else x.decode("utf-8", "ignore")
        ps = [html.unescape(re.sub(r"<[^>]+>", "", p)).strip() for p in re.findall(r"<p[^>]*>(.*?)</p>", x, re.S)]; ps = [p for p in ps if 60 < len(p) < 1500]
        T = set(M.keyterms(it["t"], 8)); best = sorted(ps, key=lambda p: -(3 * bool(kind(p)) + sum(w in norm(p) for w in T)))[:1]
        if best and (kind(best[0]) or sum(w in norm(best[0]) for w in T) >= 3): it["x"] = best[0][:600]
    except Exception: pass

def main():
    dry = "--dry" in sys.argv
    W = M.J(P) if os.path.exists(P) else {"note": "رصد الشبهات والاتهامات الجديدة (tools/shubuhat-watch.py): للإدارة، ولا يُعرض للزوار. st: new لم يُعالج، draft له مسودة، needs لا رد له في المكتبة بعد، look لا يُعرف الاتهام من العنوان فينظره المشرف، skip تركته الإدارة.", "items": []}
    jobs = [(f, q) for q in QD + QI for f in (gnews, bing)] + [(yt, e + " " + a) for e in ENT[:4] for a in ("اتهام", "الرد على")]
    stat = {}
    def run(j):
        f, q = j
        try: r = f(q)
        except Exception as e: return f.__name__, None, str(e)[:80]
        return f.__name__, r, ""
    raw = []
    with ThreadPoolExecutor(6) as ex:
        for n, r, e in ex.map(run, jobs):
            s = stat.setdefault(n, [0, 0, 0]); s[0] += 1
            if r is None: s[1] += 1; s.append(e) if len(s) < 5 else None
            else: s[2] += len(r); raw += r
    print("المصادر (استعلام، فشل، نتيجة):", stat, flush=True)
    for x in W["items"]:  # ما لم يعد يجتاز الفرز بعد تحسينه يُترك (يبقى في السجل)
        if x["st"] in ("new", "needs") and not kind(x["t"]): x["st"] = "skip"
    seen = {x["id"] for x in W["items"]}; have = [x["kw"] for x in W["items"]] + [k for _, k in M.published()]
    old, new = time.strftime("%Y-%m-%d", time.gmtime(time.time() - 120 * 86400)), []
    for it in raw:
        k = kind(it["t"]) or (kind(it["t"] + " " + it.get("x", "")) if ENT_RX.search(norm(it["t"])) else "")
        if it["via"] == "yt" and not CORE.search(norm(it["t"])): continue  # يوتيوب كثير الضجيج: لا يُقبل منه إلا المسمى بعينه
        if not k or OURS.search(it["u"]) or OURS.search(norm(it["src"])) or (it["d"] and it["d"][:10] < old): continue
        i = "w" + hashlib.sha1(norm(it["t"]).encode()).hexdigest()[:10]; kw = M.keyterms(it["t"], 8)
        if i in seen or len(kw) < 3 or any(M.jacc(kw, h) >= .5 for h in have): continue
        seen.add(i); have.append(kw); new.append({"id": i, "c": k, "kw": kw, **it})
    new.sort(key=lambda x: (x["c"] != "dawah", x["via"] == "yt", x["d"] == "", x["d"]), reverse=False)
    new = sorted([x for x in new if x["c"] == "dawah"], key=lambda x: x["d"], reverse=True)[:25] + sorted([x for x in new if x["c"] == "islam"], key=lambda x: x["d"], reverse=True)[:8]
    with ThreadPoolExecutor(6) as ex: list(ex.map(body, new))
    at = time.strftime("%Y-%m-%d")
    out = [{"id": x["id"], "c": x["c"], "t": x["t"][:240], "x": (x.get("x") or "")[:600], "u": x["u"], "src": x["src"][:80], "d": x["d"][:10], "at": at, "kw": x["kw"], "st": "look" if vague(x) else "new"} for x in new]
    for x in out: print("-", x["c"], x["d"], x["src"], "|", x["t"][:130], "| مقتطف" if x["x"] else "")
    print("جديد:", len(out))
    if dry: return
    W["items"] = (out + W["items"])[:600]; W["at"] = at; W["stat"] = {k: v[:3] for k, v in stat.items()}; M.W(P, W)

if __name__ == "__main__": main()
