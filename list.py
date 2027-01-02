"""يقرأ queue.txt: كل سطر «معرّف المادة: أرقام أو all»، ويطبع ما لم يُفرّغ بعد. حد المصفوفة 256."""
import json, os, sharh_tr as s
M = []
for l in open("queue.txt", encoding="utf-8"):
    l = l.split("#")[0].strip()
    if not l: continue
    item, n = [x.strip() for x in l.split(":")]
    out = "out/" + item; have = s.items(item)
    for no in (sorted(have) if n == "all" else [int(x) for x in n.split(",")]):
        if no in have and not os.path.exists("%s/%03d.json" % (out, no)) and not (item.endswith("-1") and os.path.exists("out/%03d.json" % no)):
            M.append({"item": item, "no": no, "out": out})
print("m=" + json.dumps(M[:250]))
