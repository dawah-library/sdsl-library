"""يجلب prep/<id>/book.pdf من R2 ويصيّر صفحات محددة PNG ثم يشفّرها بمفتاح عام (لا يقرؤها إلا من يملك المفتاح الخاص). للاستعمال الداخلي فقط."""
import json, os, subprocess, sys, urllib.request
SITE = "https://dawahlibrary.org"
UA = {"User-Agent": "Mozilla/5.0 sdsl-bot"}
bid, spec = sys.argv[1], sys.argv[2]
r = urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library", headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
tok = json.loads(urllib.request.urlopen(r, timeout=30).read())["value"]
r = urllib.request.Request(SITE + "/api/r2put?prep=" + bid, headers={"authorization": "Bearer " + tok, **UA})
url = json.loads(urllib.request.urlopen(r, timeout=60).read())["url"]
open("book.pdf", "wb").write(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300).read())
os.makedirs("out", exist_ok=True)
pages = []
for part in spec.split(","):
    a, _, b = part.partition("-"); pages += range(int(a), int(b or a) + 1)
for p in sorted(set(pages)):
    subprocess.run(["pdftoppm", "-png", "-r", str(int(os.environ.get("SP_DPI") or 110)), "-f", str(p), "-l", str(p), "-singlefile", "book.pdf", "out/page-%03d" % p], check=True)
print("pages", len(pages))
