#!/usr/bin/env python3
"""تصحيح محافظ لصفحات دروس مفرَّغة منشورة بشارة «آلي يراجع»، بنماذج Groq المجانية، مع الرجوع التدريجي عند حدّ المعدّل.
الأصل يُحفظ كما هو في data/books/<id>.orig.json قبل أي تعديل (ولا يُستبدل إن وُجد)، وتُرفض نتيجة الصفحة إن خرج طولها عن 0.75–1.3 من الأصل.
الاستعمال: tf-groq-fix.py <id>... [أو بلا معرّفات لكل كتاب tfauto بلا علامة fix]. لا يحذف شيئًا."""
import json, os, sys, time, re, urllib.request, urllib.error, importlib.util
ids = sys.argv[1:]; sys.argv = sys.argv[:1]
spec = importlib.util.spec_from_file_location("tr", os.path.join(os.path.dirname(__file__), "transcribe.py")); T = importlib.util.module_from_spec(spec); spec.loader.exec_module(T)
B = os.path.join(T.D, "books"); DEADLINE = time.time() + 60 * float(os.environ.get("FIX_MINUTES", "150"))
def call(m, text):
    body = json.dumps({"model": m, "temperature": 0.1, "max_tokens": 6000, "messages": [{"role": "user", "content": T.CORRECT + "\n\nالنص:\n" + text}]}).encode()
    for att in range(5):
        req = urllib.request.Request("https://api.groq.com/openai/v1/chat/completions", data=body, headers={"content-type": "application/json", "authorization": "Bearer " + T.GROQ_KEY, "user-agent": "dawahlibrary-transcribe/1.0"})
        try:
            j = json.load(urllib.request.urlopen(req, timeout=300)); r = (j["choices"][0]["message"].get("content") or "").strip()
            return r.split("</think>")[-1].strip()
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(min(60, 12 * (att + 1))); continue
            return None
        except Exception: time.sleep(5)
    return None
def main():
    cat = json.load(open(os.path.join(T.D, "catalog.json"), encoding="utf-8"))
    todo = ids or [b["id"] for b in cat["books"] if b.get("tfauto") and "tafrigh" in (b.get("tags") or [])]
    tot = ok = 0
    for bid in todo:
        f = os.path.join(B, bid + ".json")
        if not os.path.exists(f): continue
        d = json.load(open(f, encoding="utf-8"))
        if d.get("fix"): print(bid, "مُصحَّح من قبل"); continue
        of = os.path.join(B, bid + ".orig.json")
        if not os.path.exists(of): json.dump(d, open(of, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        new = []; good = 0
        for pg in d["pages"]:
            if time.time() > DEADLINE: new.append(pg); continue
            tot += 1; r = None
            for m in [x for x in T.TR_GROQ_CHAT.split(",") if x]:
                r = call(m, pg)
                if r and 0.75 * len(pg) <= len(r) <= 1.3 * len(pg): break
                r = None
            if r: new.append(r); good += 1; ok += 1
            else: new.append(pg)
            time.sleep(6)
        print(bid, "صفحات مُصحَّحة %d/%d" % (good, len(new)), flush=True)
        if good == len(new) and good: d["pages"] = new; d["fix"] = "groq"; json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        elif good: d["pages"] = new; d["fix"] = "partial"; json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        if time.time() > DEADLINE: break
    print("المجموع %d/%d صفحة" % (ok, tot))
main()
