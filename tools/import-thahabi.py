#!/usr/bin/env python3
"""جلب نص كتاب من مكتبة «ذهبي» (thahabi.org) بخادمها العام للقراءة (MCP، JSON-RPC)، إلى ملف مسودة مستقل في tools/thahabi/ (لا يُنشر مع الموقع).

الحال (٢٨ ديسمبر ٢٠٢٦): **غير مكتملة.** فيها الاتصال وضوابطه وحدها؛ وأول طلب (tools/list) رده الخادم 403 فتوقف العمل.
جلب الكتاب وتحويل حواشيه يُكتبان بعد معرفة صيغة ردوده.
الاستعمال الآن: THB_TOOLS=1 python3 tools/import-thahabi.py (يطبع أدوات الخادم ومدخلاتها). وبعد رفض سابق: THB_RESUME=1 بإذن المدير.
القواعد (توجيه المدير ٢٨ ديسمبر ٢٠٢٦): كتاب مسمّى في كل تشغيل بلا جلب جماعي، طلب كل ٣ ثوانٍ بلا توازٍ، وحفظ كل رد فلا يُطلب مرتين،
والتوقف فورًا عند 403 أو 429. ولا يمس data/catalog.json ولا نص كتاب قائم؛ فالضم والاستبدال قرار المدير."""
import json, os, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.thahabi.org/mcp"
GAP = max(3.0, float(os.environ.get("THB_GAP", "3")))
UA = "Mozilla/5.0 (compatible; DawahLibraryBot/1.0; +https://dawahlibrary.org)"
CACHE = os.path.join(ROOT, ".thb-cache")
BLOCK = os.path.join(CACHE, "blocked.json")
_last, _id = [0.0], [0]


class Stop(SystemExit):
    pass


def rpc(method, params=None):
    """طلب واحد بعد المهلة. 403 و429 يوقفان الأداة فورًا بلا إعادة؛ وعطل الشبكة أو الخادم يُعاد مرتين بتباعد."""
    if os.path.exists(BLOCK) and os.environ.get("THB_RESUME") != "1":
        raise Stop("الخادم رفض طلبًا سابقًا: %s" % open(BLOCK, encoding="utf-8").read()[:400])
    for t in range(3):
        time.sleep(max(0, _last[0] + GAP * (1 + 4 * t) - time.time())); _last[0] = time.time(); _id[0] += 1
        body = json.dumps({"jsonrpc": "2.0", "id": _id[0], "method": method, **({"params": params} if params is not None else {})}).encode()
        try:
            r = urllib.request.urlopen(urllib.request.Request(API, data=body, headers={
                "Content-Type": "application/json", "Accept": "application/json, text/event-stream", "User-Agent": UA}), timeout=60)
            raw = r.read().decode("utf-8")
        except urllib.error.HTTPError as e:
            if e.code in (403, 429):  # يُحفظ الرفض، فلا يُطلب الخادم ثانيةً حتى يُحذف الملف بقرار (THB_RESUME=1)
                os.makedirs(CACHE, exist_ok=True)
                json.dump({"code": e.code, "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "server": e.headers.get("server"),
                           "retry_after": e.headers.get("retry-after"), "body": e.read()[:1500].decode("utf-8", "replace")}, open(BLOCK, "w", encoding="utf-8"), ensure_ascii=False)
                raise Stop("توقف: الخادم رد %d. حُفظ الرد في %s؛ لا يُطلب ثانيةً إلا بإذن." % (e.code, BLOCK))
            if e.code < 500 or t == 2: raise Stop("خطأ من الخادم: %d %s" % (e.code, e.read()[:300].decode("utf-8", "replace")))
            continue
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            if "403" in str(e) or t == 2: raise Stop("تعذر الاتصال: %s" % e)
            continue
        if raw.lstrip().startswith(("event:", "data:", ":")):  # رد متدفق (SSE): آخر سطر بيانات
            raw = [l[5:].strip() for l in raw.splitlines() if l.startswith("data:")][-1]
        j = json.loads(raw)
        if j.get("error"): raise Stop("رد الخادم بخطأ: %s" % json.dumps(j["error"], ensure_ascii=False)[:400])
        return j.get("result")


def call(name, **args):
    r = rpc("tools/call", {"name": name, "arguments": args}) or {}
    txt = "\n".join(c.get("text", "") for c in r.get("content") or [] if c.get("type") == "text")
    if r.get("isError"): raise Stop("الأداة %s: %s" % (name, txt[:400]))
    if r.get("structuredContent") is not None: return r["structuredContent"]
    try: return json.loads(txt)
    except ValueError: return txt


if __name__ == "__main__":
    if os.environ.get("THB_TOOLS") == "1":
        print(json.dumps(rpc("tools/list"), ensure_ascii=False, indent=1))
