#!/usr/bin/env python3
"""من أين يأتي استهلاك الدوال؟ أكثر المسارات طلبًا وحالات الرد في آخر ساعات (httpRequestsAdaptiveGroups لنطاق الموقع).
لا يطبع عناوين الزوار ولا وكلاءهم ولا بلدانهم (سجل المهمة عام)، ولا يكتب شيئًا في المستودع."""
import json, os, sys, datetime, urllib.request, urllib.error
T, CF = os.environ["T"], "https://api.cloudflare.com/client/v4"
H = min(int(sys.argv[1]) if len(sys.argv) > 1 else 6, 24)
def call(path, body=None):
    r = urllib.request.Request(CF + path, data=json.dumps(body).encode() if body else None, headers={"Authorization": "Bearer " + T, "content-type": "application/json"})
    try: return json.loads(urllib.request.urlopen(r, timeout=60).read())
    except urllib.error.HTTPError as e: return {"err": e.code}
z = ((call("/zones?name=dawahlibrary.org").get("result") or [{}])[0]).get("id")
print("zone found:", bool(z))
now = datetime.datetime.utcnow(); t0 = (now - datetime.timedelta(hours=H)).strftime("%Y-%m-%dT%H:%M:%SZ"); t1 = now.strftime("%Y-%m-%dT%H:%M:%SZ")
NF = ',clientRequestPath_notlike:"/data/%",clientRequestPath_notlike:"/assets/%",clientRequestPath_notlike:"/vendor/%",clientRequestPath_notlike:"/fonts/%"'
def top(dim, extra):
    q = "query($z:String!,$a:Time!,$b:Time!){viewer{zones(filter:{zoneTag:$z}){httpRequestsAdaptiveGroups(limit:60,filter:{datetime_geq:$a,datetime_lt:$b%s},orderBy:[count_DESC]){count dimensions{%s}}}}}" % (extra, dim)
    r = call("/graphql", {"query": q, "variables": {"z": z, "a": t0, "b": t1}})
    if r.get("errors") or r.get("err"): print("خطأ", dim, str([e.get("message") for e in r.get("errors") or []] or r)[:200]); return
    print("\n== %s (آخر %d ساعات) %s" % (dim, H, extra[:40]))
    for g in r["data"]["viewer"]["zones"][0]["httpRequestsAdaptiveGroups"]: print("%7d  %s" % (g["count"], str(list(g["dimensions"].values())[0])[:140]))
top("clientRequestPath", NF)
top("edgeResponseStatus", NF)
top("clientRequestPath", ',clientRequestPath_like:"/api/%"')
