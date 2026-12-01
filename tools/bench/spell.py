#!/usr/bin/env python3
import json, re, subprocess, collections
S = json.load(open("tools/bench/sample.json", encoding="utf-8"))
HR = re.compile("[\u064B-\u0652\u0640]")
def words(ts): return [w for t in ts for w in re.findall(r"[\u0621-\u064A]{2,}", HR.sub("", t))]
def flag(ws):
    r = subprocess.run(["hunspell", "-d", "ar", "-l"], input="\n".join(ws), capture_output=True, text=True)
    return [x for x in r.stdout.split("\n") if x]
for name, ts in (("clean_digital(turath, no harakat)", [x["t"] for x in S["tashkeel"]]), ("ocr_reviewed(dawah)", [x["t"] for x in S["ocr"]])):
    ws = words(ts); fl = flag(ws)
    c = collections.Counter(fl)
    print("SPELL %s: words=%d flagged=%d rate=%.1f%% unique_flagged=%d" % (name, len(ws), len(fl), 100 * len(fl) / len(ws), len(c)))
    print("  TOP:", " ".join("%s(%d)" % kv for kv in c.most_common(40)))
