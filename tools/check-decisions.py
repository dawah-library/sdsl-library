#!/usr/bin/env python3
"""رقم القرار لا يتكرر في DECISIONS.md (ق-٩٧): تكرر ق-٩٣ بين وكيلين في ١ يناير ٢٠٢٧. يُفحص من ق-٩٠ فصاعدًا."""
import collections, os, re, sys
D = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
T = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "DECISIONS.md"), encoding="utf-8").read()
N = [int(x.translate(D)) for x in re.findall(r"^## ق-([٠-٩]+)(?=[ :(])", T, re.M)]
dup = [n for n, c in collections.Counter(N).items() if c > 1 and n >= 90]
if dup: sys.exit("✗ رقم قرار مكرر: %s — الرقم التالي المتاح: %d" % (dup, max(N) + 1))
print("أرقام القرارات سليمة، والتالي %d" % (max(N) + 1))
