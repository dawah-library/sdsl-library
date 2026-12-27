#!/usr/bin/env python3
"""يضم فهارس الأجهزة المتوازية (.tk-list-<n>.json من tashkeel.py) إلى data/tashkeel/_list.json، ويبقى اعتماد الإدارة أو إيقافها (ok) كما في الفهرس الحالي."""
import glob, json
P = "data/tashkeel/_list.json"
L = json.load(open(P, encoding="utf-8")); n = 0
for f in sorted(glob.glob(".tk-list-*.json")):
    for k, v in json.load(open(f, encoding="utf-8")).items():
        if k in L and "ok" in L[k]: v["ok"] = L[k]["ok"]
        L[k] = v; n += 1
json.dump(L, open(P, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("فهرس التشكيل:", n, "كتابًا محدّثًا من", len(L))
