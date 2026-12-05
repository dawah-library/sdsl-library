#!/usr/bin/env python3
"""اختبار استعادة النسخة الاحتياطية لقاعدة البيانات (محلي، بلا حساب ولا تكلفة).

ينزّل أحدث نسخة من R2 (backups/db) برمز OIDC، ويفك الضغط، ويحمّل كل جدول في SQLite مؤقتة في الذاكرة،
ثم يطابق عدد الصفوف بين الملف والقاعدة المستعادة وبين سجل data/db-backups.json. لا يلمس Supabase.
يكتب النتيجة في data/db-restore-test.json (بلا بيانات): التاريخ، الجداول، الصفوف، الحالة.
"""
import datetime, gzip, io, json, os, sqlite3, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.environ.get("SITE_URL", "https://dawahlibrary.org").rstrip("/")
UA = "sdsl-library-restore-test/1.0"


def oidc():
    u = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library"
    r = urllib.request.Request(u, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    return json.loads(urllib.request.urlopen(r, timeout=30).read())["value"]


def main():
    log = json.load(open(os.path.join(ROOT, "data/db-backups.json"), encoding="utf-8"))
    last = [x for x in log["items"] if not x.get("errors") or True][-1]
    day = last["d"]
    r = urllib.request.Request(SITE + "/api/r2put?db=" + day, headers={"Authorization": "Bearer " + oidc(), "User-Agent": UA})
    url = json.loads(urllib.request.urlopen(r, timeout=30).read())["url"]
    raw = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=300).read()
    data = json.loads(gzip.decompress(raw).decode("utf-8"))
    db = sqlite3.connect(":memory:")
    res, bad = {}, []
    for t, rows in data["tables"].items():
        cols = sorted({k for r in rows for k in r}) or ["_"]
        db.execute('create table "%s" (%s)' % (t, ",".join('"%s"' % c for c in cols)))
        db.executemany('insert into "%s" values (%s)' % (t, ",".join("?" * len(cols))),
                       [[(json.dumps(r.get(c), ensure_ascii=False) if isinstance(r.get(c), (dict, list)) else r.get(c)) for c in cols] for r in rows])
        n = db.execute('select count(*) from "%s"' % t).fetchone()[0]
        res[t] = n
        if n != len(rows): bad.append(t)
    total = sum(res.values())
    if last.get("rows") is not None and total != last["rows"]: bad.append("المجموع %d ≠ السجل %d" % (total, last["rows"]))
    out = {"at": datetime.datetime.utcnow().isoformat() + "Z", "backup": day, "tables": len(res), "rows": total,
           "kb": round(len(raw) / 1024, 1), "ok": not bad, "mismatch": bad}
    json.dump(out, open(os.path.join(ROOT, "data/db-restore-test.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps(out, ensure_ascii=False))
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())
