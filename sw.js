const V="sdsl-v924",SHELL=["./", "index.html", "style.css", "fonts/amiri-quran-arabic.woff2", "ds.css", "haraka.css", "haraka.js", "nightfab.js", "goto.js", "manifest.webmanifest", "config.js", "hijri.js", "early.js", "secteams.js", "i18n.js", "armorph.js", "search.js", "related.js", "icons.js", "mods.js", "fmt.js", "secdef.js", "takhrij.js", "app.js", "tfedit-link.js", "backnav.js", "side.js", "vendor/supabase.js", "assets/fonts/fonts.css", "assets/logo.jpg", "assets/cal.jpg", "assets/logo-sdsl.png","assets/wordmark.svg","assets/wordmark-bold.svg", "assets/logo-sdsl-128.png", "assets/favicon-64.png"],CORE=["data/i18n-en.json", "wsx.js", "prt.js", "studykit.js", "claims.js", "talahome.js", "talahifz.js", "assets/talahadith.js", "askx.js", "askshare.js", "social.js", "community.js", "audio.js", "words.js", "qa.js", "igcards.js", "tashjir.js", "export.js", "docx.js", "hifz.js", "dm.js", "paths.js", "barnamaj.js", "dawah.js", "manage.js", "eds.js", "team.js", "alam.js", "ithra.js", "support.js", "releases.js", "majalla.js", "majpress/core.js", "majpress/art.js", "study.js", "cmpai.js", "reviews.js", "praise.js", "sharh.js", "eleven.js", "outreach.js", "khutab.js", "story.js", "mawsua.js", "majpress/taleaenc.js", "misbar.js", "kurrasa.js", "mutun.js", "learn.js", "talakid.js", "tala.js", "stats.js", "groups.js", "standards.js", "guide.js", "rihla.js", "mushaf.js", "hadith.js", "sunna.js", "listen.js", "inedit.js", "rijal.js", "athar.js", "portal.js", "saff.js", "saffp.js", "brain.js", "naql.js", "tamarin.js", "arabic.js", "fbin.js", "dev.js", "proof.js", "talaplay.js", "talaqasas.js", "talaqiyam.js", "talaweek.js", "talahalaqa.js", "talavid.js", "talamag.js", "qfix.js", "data/tala-qasas.json", "data/tala-riddles.json", "voice.js", "video.js", "videos.js", "motionkit.js", "vstudio.js", "about.js", "tr.js", "data/tr-config.json", "experts.js", "fihris.js", "madarasa.js", "start.js", "azw.js", "refs.js"];
const KILL=["/data/tfedit/022.json","/data/tfedit/023.json","/data/tfedit/024.json","/data/tfedit/p1f08a935.json"];
const killOld=()=>caches.keys().then(k=>Promise.all(k.map(n=>caches.open(n).then(c=>Promise.all(KILL.map(u=>c.delete(u).catch(()=>0)))))));
// نصوص الكتب المخفية انتقلت إلى المخزن الخاص: تُمسح نسخها من أجهزة من حمّلها قبلًا.
// المرجع هو قائمة الفهرس نفسها (hidden:true) فلا تحتاج هذه القائمة صيانة يدوية.
const killHidden=async()=>{try{const r=await fetch("/data/catalog.json",{cache:"no-store"});if(!r.ok)return;const c=await r.json(),ids=new Set((c.books||[]).filter(b=>b.hidden).map(b=>b.id));if(!ids.size)return;
 const hit=p=>{if(p.startsWith("/data/books/")&&p.endsWith(".json"))return ids.has(p.slice(12,-5));if(p.startsWith("/data/idx/")&&p.endsWith(".json"))return ids.has(p.slice(10,-5));return false};
 await Promise.all((await caches.keys()).map(n=>caches.open(n).then(async ca=>Promise.all((await ca.keys()).filter(k=>hit(new URL(k.url).pathname)).map(k=>ca.delete(k))))))}catch(e){0}};
// الأداء (١ ديسمبر ٢٠٢٦): التثبيت يحمّل قشرة الواجهة SHELL فقط؛ CORE يُخزَّن كسولًا عند أول طلب (كان يُحمَّل كاملًا بلا كاش عند كل رفع إصدار فيزاحم فتح الصفحات). والتنقل يعرض المحفوظ فورًا مع التجديد في الخلفية.
// الأداء (٢٨ نوفمبر ٢٠٢٦): V يرتبط بقشرة الواجهة SHELL وحدها (الصفحة والأنماط وapp.js والوحدات المحمَّلة في index.html)؛ بقية الوحدات (CORE) تُخدَّم من الجهاز وتتجدد في الخلفية (stale-while-revalidate)، فلا يُرفع V ولا يُعاد تحميل عشرات الملفات مع كل تعديل.
// خفض طلبات Vercel (حصة المليون طلب في الباقة المجانية):
// - ملفات الواجهة (CORE وassets وvendor) تُقدَّم من الجهاز، وتتجدد فقط حين يتغير رقم الإصدار V.
//   (يرفعه آليًا سير العمل sw-version.yml عند تغير أي ملف واجهة، فلا تبقى نسخة قديمة.)
//   التثبيت يأخذ الملفات من ذاكرة المتصفح إن حُمِّلت قبل أقل من دقيقة (max-age=60 في vercel.json)، فلا تتكرر طلبات الزيارة الأولى.
// - البيانات ذات ?v= (نصوص الكتب والمجلدات ببصمة محتواها، data/tv.json) ثابتة لكل قيمة v، فتُقدَّم من الجهاز بلا طلب.
// - بقية البيانات (data/*.json) من الجهاز إن لم يمضِ عليها TTL، وإلا من الشبكة.
// - إضافة ?fresh=1 إلى رابط البيانات تتجاوز التخزين (للإدارة بعد الحفظ).
const DATA="sdsl-data",TTL_DEF=5*60e3,TTL={"/data/catalog-v.json":0,"/data/tv.json":0,"/data/text-gate.json":0,"/data/posts.json":5*60e3,"/data/covers.json":2*60e3,"/data/fawaid.json":10*60e3};
const isCore=p=>p==="/"||p==="/index.html"||/^\/(assets|vendor)\//.test(p)||/^\/[a-z0-9-]+\.(js|css|webmanifest)$/.test(p)&&p!=="/sw.js";
const stamp=async(x)=>{const h=new Headers(x.headers);h.set("x-sw-at",String(Date.now()));return new Response(await x.blob(),{status:x.status,statusText:x.statusText,headers:h})};
// ثبات التثبيت (١ ديسمبر ٢٠٢٦): الصفحة والنمط وapp.js شرط لنجاح التثبيت؛ إن تعذر أحدها فشل التثبيت وبقي العامل القديم وكاشه يخدمان الزائر (لا كاش ناقص يُسقط الموقع).
const CLEAN=async x=>x&&x.redirected?new Response(await x.blob(),{status:x.status,statusText:x.statusText,headers:x.headers}):x;
const MUST=["index.html","style.css","app.js"];
const OFF=()=>new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>مكتبة الدعوة السلفية الرقمية</title><body style="font-family:sans-serif;text-align:center;padding:48px 20px;color:#134e3a"><h1 style="font-size:1.3em">تعذر الاتصال بالمكتبة الآن</h1><p>انقطاع عابر في الشبكة. لم يضع شيء من بياناتك.</p><p><button onclick="location.reload()" style="font-size:1.1em;padding:10px 24px;border-radius:10px;border:0;background:#134e3a;color:#fff">إعادة المحاولة</button></p></body></html>',{status:503,headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}});
self.addEventListener("install",e=>{// سبب ERR_FAILED المؤكد (١ ديسمبر ٢٠٢٦، تكرر في متصفح نظيف): /index.html يحوّل ٣٠٨ إلى /، فتُخزَّن الاستجابة بعلامة redirected، وChrome يرفض أن يردّ العامل على طلب تنقل باستجابة محوَّلة فيعرض ERR_FAILED عند أول تنقل بعد كل تثبيت. الحل: تُجلب الصفحة من "./" (بلا تحويل) وتُنظَّف أي استجابة محوَّلة قبل الرد.
const got=(c,u)=>fetch(u==="index.html"?"./":u,{cache:"no-cache"}).then(async x=>{if(x.ok)return c.put(u,await CLEAN(x));if(MUST.includes(u))throw new Error("shell "+u)}).catch(er=>{if(MUST.includes(u))throw er});
 e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>got(c,u)))));self.skipWaiting()});
self.addEventListener("activate",e=>e.waitUntil(caches.open(V).then(c=>c.match("index.html")).then(ok=>ok?caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!==DATA).map(x=>caches.delete(x)))):0).then(()=>clients.claim()).then(killOld).then(killHidden).catch(()=>0)));
// عند تغير نسخة الفهرس، أبقِ آخر فهرس صالح متاحًا حتى تنجح الشبكة.
const catalogPath="/data/catalog.json";
async function validCatalogResponse(r){try{if(!r||!r.ok||!r.headers.get("content-type")?.includes("json"))return false;
 const c=await r.clone().json();return !!(c&&Array.isArray(c.authors)&&c.authors.length&&Array.isArray(c.topics)&&Array.isArray(c.books))}catch(e){return false}}
async function priorCatalog(c,r,u){
 const keys=(await c.keys()).filter(k=>{const u=new URL(k.url);return u.origin===location.origin&&u.pathname===catalogPath});
 const hits=(await Promise.all(keys.map(k=>c.match(k)))).filter(Boolean).sort((a,b)=>(+b.headers.get("x-sw-at")||0)-(+a.headers.get("x-sw-at")||0));
 for(const m of hits)if(await validCatalogResponse(m)){const j=await m.json(),h=new Headers(m.headers);
  h.set("x-sdsl-catalog-stale","1");for(const k of ["content-length","content-encoding","etag"])h.delete(k);
  j.__sdslCatalogStale={version:u.searchParams.get("v")||""};return new Response(JSON.stringify(j),{status:200,headers:h})}
 return r;
}
async function catalogFetch(r,u){const c=await caches.open(DATA),fresh=u.searchParams.has("fresh"),refreshPosts=u.searchParams.get("fresh")==="posts";
 const pinned=u.searchParams.has("v"),m=!fresh&&await c.match(r);
 if(m&&!m.headers.has("x-sdsl-catalog-stale")&&(pinned||Date.now()-(+m.headers.get("x-sw-at")||0)<TTL_DEF)&&await validCatalogResponse(m))return m;
 let x;try{x=await fetch(r,{cache:"no-store"})}catch(e){x=new Response("",{status:503})}
 if(await validCatalogResponse(x)){
  const s=await stamp(x);try{const key=new URL(u);if(refreshPosts)key.searchParams.delete("fresh");await c.put(key.href,s.clone());
    const keys=await c.keys();await Promise.all(keys.filter(k=>new URL(k.url).pathname===catalogPath&&k.url!==key.href).map(k=>c.delete(k)))}catch(e){}
  return s;
 }
 if(fresh&&!refreshPosts)return x; // لا تخفِ فشل تحديث صريح من الإدارة.
 return priorCatalog(c,x.ok?new Response("",{status:503}):x,u);
}
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
 if(u.origin===location.origin){const p=u.pathname;
  if(p.startsWith("/api/")||p==="/sw.js"||p==="/kitab"||p.startsWith("/kitab/"))return;/* صفحات الفصول الثابتة ليست من قشرة الموقع */
  // التنقل: الشبكة أولًا (لتصل نسخة index.html الجديدة) مع الرجوع إلى المحفوظ دون اتصال
  // التنقل: المحفوظ فورًا مع التجديد في الخلفية (فتح الصفحات لا ينتظر الشبكة)، والشبكة أولًا عند غياب المحفوظ
  if(r.mode==="navigate"){e.respondWith((async()=>{const c=await caches.open(V);let m=await c.match("index.html",{ignoreSearch:true});
   if(!m){for(const k of await caches.keys()){m=await (await caches.open(k)).match("index.html",{ignoreSearch:true});if(m)break}}
   const net=fetch(r).then(async x=>{if(x.ok&&(x.headers.get("content-type")||"").includes("text/html")){try{const t=await x.clone().text();if(t.indexOf('src="app.js"')>0){c.put("index.html",x.clone())}}catch(e){}}return x});
   if(m){net.catch(()=>{});return CLEAN(m)}
   try{return await net}catch(err){return OFF()}})().catch(()=>fetch(r).catch(()=>OFF())));return}
  if(isCore(p)){const sh=p==="/"||p==="/index.html"||SHELL.includes(p.slice(1));
   // القشرة: من الجهاز حتى يُرفع V. الوحدات الأخرى: من الجهاز فورًا مع تجديدها في الخلفية بالتحقق الشرطي (ETag)
   e.respondWith(caches.open(V).then(c=>c.match(r,{ignoreSearch:true}).then(m=>{
    const net=()=>fetch(r,sh?undefined:{cache:"no-cache"}).then(x=>{if(x.ok)c.put(r,x.clone());return x});
    if(m){if(!sh)net().catch(()=>{});return m}return net().catch(()=>caches.match(r,{ignoreSearch:true}).then(o=>o||new Response("",{status:504})))})));return}
  const isData=p.startsWith("/data/")||p.startsWith("/vols/");
  if(!isData||r.headers.has("range"))return;/* طلبات النطاق (صفحة من كتاب، أو قائمة مواضع من فهرس البحث الكامل) تذهب إلى الشبكة مباشرة: الجزئي لا يُخزَّن ولا يُطابَق بالملف كله */
  if(p===catalogPath){e.respondWith(catalogFetch(r,u));return}
  const pinned=u.searchParams.has("v")&&!u.searchParams.has("fresh");
  e.respondWith(caches.open(DATA).then(async c=>{
   const fresh=u.searchParams.has("fresh"),m=fresh?null:await c.match(r);
   if(m){const at=+m.headers.get("x-sw-at")||0;if(pinned||Date.now()-at<(TTL[p]??TTL_DEF))return m}
   try{/* بالتحقق من الخادم دائمًا (٣٠٤ بلا تنزيل إن لم يتغيّر): كان حفظ المتصفح يؤخر التصحيح حتى يوم كامل */const x=await fetch(r,{cache:"no-cache"});if(x.ok){const s=await stamp(x);await c.put(r,s.clone()).catch(()=>{});if(pinned)c.keys().then(ks=>ks.forEach(k=>{const z=new URL(k.url);if(z.pathname===p&&z.origin===u.origin&&k.url!==r.url)c.delete(k)})).catch(()=>{});return s}return m||x}
   catch(err){const o=m||await c.match(r,{ignoreSearch:true});if(o)return o;throw err}}));return}
 // أقسام الحديث من المستودع: الشبكة أولًا مع الرجوع إلى المحفوظ دون اتصال (للحفظ دون إنترنت)
 if(u.hostname==="raw.githubusercontent.com"&&u.pathname.includes("/data/hadith/")){e.respondWith(caches.open(DATA).then(c=>fetch(r).then(x=>{if(x.ok)c.put(r,x.clone());return x}).catch(()=>c.match(r).then(m=>m||Promise.reject(new Error("offline"))))));return}
 if(u.hostname==="raw.githubusercontent.com"&&u.pathname.includes("/vols/")){const pin=u.searchParams.has("v"),book=!u.pathname.includes("/vols/tafsir/");/* مجلد ببصمته من الجهاز، وبلا بصمة من الشبكة أولًا والمحفوظ عند الانقطاع؛ ومجلدات القارئ تحفظها app.js نفسها */
  e.respondWith(caches.open(DATA).then(async c=>{const m=await c.match(r);if(m&&pin)return m;try{const x=await fetch(r);if(x.ok&&!(pin&&book))c.put(r,x.clone());return x.ok?x:m||x}catch(err){if(m)return m;throw err}}));return}
 // الخطوط والمكتبات الخارجية (ومنها خطوط المصحف): تُحفظ في ذاكرة البيانات فلا تُمحى مع تحديث الإصدار
 if(/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net|unpkg\.com/.test(u.hostname))e.respondWith(caches.match(r).then(m=>m||fetch(r).then(x=>{if(x.ok||x.type==="opaque"){const y=x.clone();caches.open(DATA).then(c=>c.put(r,y))}return x})))});
// إشعارات الجهاز: تذكير الورد وإشعارات المكتبة
self.addEventListener("push",e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={title:"مكتبة الدعوة السلفية الرقمية",body:e.data&&e.data.text()}}
 e.waitUntil(self.registration.showNotification(d.title||"مكتبة الدعوة السلفية الرقمية",{body:d.body||"",icon:"assets/logo-sdsl-128.png",badge:"assets/logo-sdsl-128.png",dir:"rtl",lang:"ar",tag:d.tag||undefined,data:{url:d.url||"/"}}))});
self.addEventListener("notificationclick",e=>{e.notification.close();const u=new URL(String((e.notification.data||{}).url||"/").replace(/^#/,""),self.location.origin).href;
 e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{const w=l.find(c=>c.url.startsWith(self.location.origin));if(w){w.navigate(u).catch(()=>{});return w.focus()}return clients.openWindow(u)}))});
