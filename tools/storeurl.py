"""رابط تنزيل مؤقت لملف في صندوق الرفع الخاص (Supabase Storage: inbox) مباشرة بالمفتاح السري من أسرار المهمة،
فلا يمر بالموقع (كان جدار Cloudflare يحجب طلبات خوادم GitHub برمز 403 فتتعطل خدمات التفريغ والتسجيلات والتحويل)."""
import json, os, urllib.request, urllib.error


def direct_url(name, bucket="inbox"):
    key = os.environ.get("SUPABASE_SECRET_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    base = os.environ.get("SUPABASE_URL", "https://nqxkkdexpodjjwfdkxoq.supabase.co").rstrip("/")
    if not key: return None
    last = ""
    for auth in (False, True):
        h = {"apikey": key, "content-type": "application/json"}
        if auth or not key.startswith("sb_"): h["Authorization"] = "Bearer " + key
        try:
            j = json.loads(urllib.request.urlopen(urllib.request.Request(base + "/storage/v1/object/sign/%s/%s" % (bucket, name), data=b'{"expiresIn": 3600}', headers=h, method="POST"), timeout=30).read())
            su = j.get("signedURL") or j.get("signedUrl")
            if su: return su if su.startswith("http") else base + "/storage/v1" + su
        except urllib.error.HTTPError as e: last = "%s %s" % (e.code, e.read()[:200])
        except Exception as e: last = str(e)
    print("  تعذّر الرابط المباشر من Supabase:", last, flush=True)
    return None


def oidc_token():
    try:
        u = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library"
        r = urllib.request.Request(u, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
        return json.loads(urllib.request.urlopen(r, timeout=30).read())["value"]
    except Exception:
        return None


def _site():
    return os.environ.get("SITE_URL", "https://dawahlibrary.org").rstrip("/")


def r2_url(name, tok=None):
    """رابط تنزيل موقّت من R2 للنسخة المؤرشفة inbox-archive/<الاسم> (بلا رسوم نقل)، أو None إن لم توجد."""
    tok = tok or oidc_token()
    if not tok: return None
    try:
        u = _site() + "/api/r2put?rf=" + name
        j = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"Authorization": "Bearer " + tok, "User-Agent": "sdsl-bot"}), timeout=30).read())
        return j.get("url")
    except Exception:
        return None


def r2_push(name, path, tok=None):
    """نسخ الملف المحلي إلى أرشيف R2 (نسخ فقط، لا حذف من Supabase أبدًا). أفضل جهد: لا يرمي خطأ."""
    try:
        tok = tok or oidc_token()
        if not tok: return False
        key = "inbox-archive/" + name
        r = urllib.request.Request(_site() + "/api/r2put", data=json.dumps({"keys": [key]}).encode(), method="POST",
                                   headers={"content-type": "application/json", "Authorization": "Bearer " + tok, "User-Agent": "sdsl-bot"})
        url = json.loads(urllib.request.urlopen(r, timeout=60).read())["urls"][key]
        with open(path, "rb") as f:
            urllib.request.urlopen(urllib.request.Request(url, data=f.read(), method="PUT", headers={"Content-Type": "application/octet-stream"}), timeout=900)
        print("  نُسخ إلى أرشيف R2:", name, flush=True)
        return True
    except Exception as e:
        print("  تعذّر النسخ إلى R2 (غير مانع):", str(e)[:120], flush=True)
        return False
