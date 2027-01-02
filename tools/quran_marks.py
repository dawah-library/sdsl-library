"""رموز المحرك المجاني حول الآيات (<quran_start>…[٢١](https://quran.com/42/21)<quran_end>): تُزال ولا يُمس لفظ الآية، ويُجعل الرابط اسم السورة إن لم يُذكر بعده (ق-٩٥).
python3 tools/quran_marks.py  — ينظف مواد الموسوعات، ويبقي ختم المدقق إن كان مطابقًا قبل التنظيف."""
import glob, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SURA = "الفاتحة البقرة آل_عمران النساء المائدة الأنعام الأعراف الأنفال التوبة يونس هود يوسف الرعد إبراهيم الحجر النحل الإسراء الكهف مريم طه الأنبياء الحج المؤمنون النور الفرقان الشعراء النمل القصص العنكبوت الروم لقمان السجدة الأحزاب سبأ فاطر يس الصافات ص الزمر غافر فصلت الشورى الزخرف الدخان الجاثية الأحقاف محمد الفتح الحجرات ق الذاريات الطور النجم القمر الرحمن الواقعة الحديد المجادلة الحشر الممتحنة الصف الجمعة المنافقون التغابن الطلاق التحريم الملك القلم الحاقة المعارج نوح الجن المزمل المدثر القيامة الإنسان المرسلات النبأ النازعات عبس التكوير الانفطار المطففين الانشقاق البروج الطارق الأعلى الغاشية الفجر البلد الشمس الليل الضحى الشرح التين العلق القدر البينة الزلزلة العاديات القارعة التكاثر العصر الهمزة الفيل قريش الماعون الكوثر الكافرون النصر المسد الإخلاص الفلق الناس".split()
LINK = re.compile(r"\s*\[[٠-٩0-9]+\]\(https?://quran\.com/(\d+)/(\d+)[^)]*\)")
REF = re.compile(r"[﴾}»\"'\s.]*[\[(][^\])\[(]{2,40}[:：]\s*[٠-٩0-9]")
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")


def strip(s):
    if "quran_" not in s and "quran.com" not in s: return s
    def one(m):
        rest = re.sub(r"<quran_end>", "", s[m.end():m.end() + 60]); n = int(m.group(1))
        close = re.match(r"(?:<quran_end>)?\s*([﴾}»]*)", s[m.end():]).group(1)
        if REF.match(rest) or close or not 1 <= n <= 114: return ""  # العزو مذكور بعدها، أو داخل قوسين فلا يُدخل فيهما
        return " [%s: %s]" % (SURA[n - 1].replace("_", " "), m.group(2).translate(AR))
    return re.sub(r"</?quran_(?:start|end)>", "", LINK.sub(one, s))


def deep(x):
    if isinstance(x, dict): return {k: deep(v) for k, v in x.items()}
    if isinstance(x, list): return [deep(v) for v in x]
    return strip(x) if isinstance(x, str) else x


def main():
    sys.path.insert(0, os.path.join(ROOT, "tools")); import mawsua_publish as P
    n = k = 0
    for f in sorted(glob.glob(os.path.join(ROOT, "data", "mawsua", "*", "e", "*.json"))):
        o = json.load(open(f, encoding="utf-8")); new = deep(o)
        if new == o: continue
        if (o.get("gx") or {}).get("sig") == P.sig(o): new["gx"]["sig"] = P.sig(new); k += 1
        P.jw(f, new); n += 1
    print("نُظف %d ملفًا، وبقي ختم المدقق في %d" % (n, k))


if __name__ == "__main__": main()
