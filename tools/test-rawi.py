#!/usr/bin/env python3
"""فحص الراوي الأعلى (tools/hadith_rawi.py): أمثلة من البلاغ، وألا يحمل حديث مشروح اسمًا ليس لصحابي."""
import glob, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import hadith_rawi as W, kutub as K
D = os.path.join(W.ROOT, "data"); bad = []
def t(s, want, far=40):
    c = W.clean(s); r = W.rawi(c, K.sanad_end(c), far)[0]
    if r != want: bad.append("%s ≠ %s: %s" % (r, want, s[:70]))
t("حدثنا الليث عن عقيل، عن ابن شهاب، عن عروة بن الزبير، عن عائشة أم المؤمنين أنها قالت: أول ما بدئ به رسول الله ﷺ. تابعه هلال بن رداد، عن الزهري", "عائشة")
t("أخبرني عبيد الله بن عبد الله، أن عبد الله بن عباس أخبره، أن أبا سفيان بن حرب أخبره: أن هرقل أرسل إليه. نهى عن المغيبات", "أبي سفيان بن حرب")
t("حدثنا مالك، عن ابن شهاب، عن سالم، عن أبيه قال: رأيت النبي ﷺ", "عبد الله بن عمر")
t("حدثنا جرير، عن منصور، عن إبراهيم، عن علقمة، عن عبد الله قال: قال النبي ﷺ", "عبد الله بن مسعود")
t("حدثنا أيوب، عن حفصة، عن أم عطية قالت: أمرنا", "أم عطية")
I = {str(x[0]): x for x in json.load(open(os.path.join(D, "hadith", "k", "bukhari.json"), encoding="utf-8"))["items"]}
ok = {"أسماء", "علي", "عمر", "سعد", "سلمة", "أبي بكر", "جرير", "معاوية"}
for f in glob.glob(os.path.join(D, "sharh", "c", "*.json")):
    for i in json.load(open(f, encoding="utf-8")):
        b, n = i.split(":", 1); r = I.get(n, [""] * 6)[5] if b == "bukhari" else ""
        if r and r not in W.SAH and r not in ok and n not in ("101", "168"): bad.append("%s راويه «%s» ليس في قائمة الصحابة" % (i, r))
print("\n".join(bad) or "الرواة سليمون"); sys.exit(bool(bad))
