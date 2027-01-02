#!/usr/bin/env python3
"""جمع روايات الحديث الواحد من الكتب التسعة (ق-٥٨، طلب المدير ٢٨ ديسمبر ٢٠٢٦): بلا نموذج ولا حصة.
يقارن المتون بلا أسانيد: كل كلمة وكل كلمتين متجاورتين بوزن ندرتها في الكتب التسعة، فتُقاس نسبة المشترك إلى أقصر المتنين وإلى أطولهما.
فالألفاظ الدائرة (شهادة أن لا إله إلا الله، غفر له ما تقدم من ذنبه) لا تجمع وحدها بين حديثين."""
import collections, math, re

COMMON = 1500  # لفظ في أكثر من هذا العدد من المتون لا يُبحث به


def stem(w):
    w = re.sub(r"^(وال|فال|بال|كال|لل|ال|و|ف|ب|ل)(?=.{3})", "", w)
    return re.sub(r"(ها|هما|هم|ه|ا)$", "", w) if len(w) > 4 else w


class Near:
    def __init__(self, texts):
        """texts: {(كتاب، رقم): كلمات المتن بلا إسناد}"""
        self.V, self.DF = {}, collections.Counter()
        for k, ws in texts.items():
            w = [stem(x) for x in ws if len(x) > 1][:160]; f = set(w) | {w[i] + "_" + w[i + 1] for i in range(len(w) - 1)}
            self.V[k] = f; self.DF.update(f)
        self.N = max(2, len(self.V)); self.IX = collections.defaultdict(list)
        for k, f in self.V.items():
            for x in f:
                if self.DF[x] <= COMMON: self.IX[x].append(k)
        self.SZ = {k: sum(map(self.w, f)) for k, f in self.V.items()}

    def w(self, f): return math.log(self.N / self.DF[f]) * (.6 if "_" in f else 1)

    def pair(self, a, b):
        """نصيب أقصر المتنين مما اشتركا فيه (٠ إن غاب أحدهما)."""
        A, B = self.V.get(a), self.V.get(b)
        return sum(map(self.w, A & B)) / max(1, min(self.SZ[a], self.SZ[b])) if A and B else 0

    def of(self, key):
        """يعيد {رواية: (نصيب الأقصر، نصيب الأطول، الوزن المشترك)} لما بلغ الحد."""
        c, out = collections.Counter(), {}
        for x in self.V.get(key, ()):
            if self.DF[x] <= COMMON:
                w = self.w(x)
                for k in self.IX[x]: c[k] += w
        for k, s in c.items():
            if k == key: continue
            lo, hi = s / min(self.SZ[key], self.SZ[k]), s / max(self.SZ[key], self.SZ[k])
            if self.good(lo, hi, s): out[k] = (lo, hi, s)
        return out

    @staticmethod
    def good(lo, hi, s):
        """حدود مجرَّبة على ٢٤٤ حديثًا مشروحًا (٢٨ ديسمبر ٢٠٢٦): المتن القصير يُطلب له اتفاق أتم، والطويل يكفيه قدر كبير من لفظه."""
        if s >= 20 and lo >= .85 and hi >= .45: return True  # المتن القصير المتطابق: «ويل للأعقاب من النار» (٢ يناير ٢٠٢٧، ق-١٠٢)
        return s >= 28 and (lo >= .5 and hi >= .2 or lo >= .42 and hi >= .33 and s >= 45 or s >= 70 and lo >= .38 and hi >= .15 or s >= 120 and lo >= .35 and hi >= .1 or s >= 50 and lo >= .6 and hi >= .08)


AR = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
MUS = re.compile(r"(?:أخرجه|أخرج|رواه)\s+(?:بعضه\s+|نحوه\s+)?مسلم\b[^#]{0,260}?رقم\s*:\s*\(?([٠-٩\d]{1,4})")


def bugha_muslim(pages):
    """عزو محقق صحيح البخاري (مصطفى البغا) إلى صحيح مسلم برقمه: «أخرجه مسلم في …، رقم: ٤٠». عزو عالم محقق، فهو أوثق من المطابقة الآلية."""
    T = re.sub(r"[\u064b-\u0652\u0670\u0640]", "", "\n".join(p if isinstance(p, str) else "" for p in pages)); out = {}
    H = [(m.start(), m.group(1).translate(AR)) for m in re.finditer(r"(?m)^\s*([٠-٩]{1,4})(?:/[٠-٩ ]+)? - (?=\S)", T)]
    for i, (s, n) in enumerate(H):
        m = MUS.search(T[s:H[i + 1][0] if i + 1 < len(H) else len(T)])
        if m and n not in out: out[n] = m.group(1).translate(AR)
    return out
