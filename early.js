/* يبدأ تنزيل الكتالوج مع تحميل الصفحة نفسها لا بعد تنفيذ app.js (الأداء، ٢٨ نوفمبر ٢٠٢٦): يستعمله boot() في app.js */
window.__P={cat:fetch("data/catalog-v.json",{cache:"no-cache"}).then(function(r){return r.ok?r.json():null}).then(function(j){return fetch("data/catalog.json"+(j&&j.v?"?v="+j.v:""),j&&j.v?undefined:{cache:"no-cache"})}).catch(function(){return fetch("data/catalog.json",{cache:"no-cache"}).catch(function(){return null})})};

/* حارس الإقلاع (١ ديسمبر ٢٠٢٦): إن لم يعمل app.js خلال ١٢ ثانية (تحميل ناقص أو كاش تالف) يُزال عامل الخدمة وكاشه مرة واحدة في الجلسة ثم تُعاد الصفحة، فإن تكرر العجز ظهرت رسالة بزر إعادة المحاولة بدل صفحة بيضاء */
(function(){setTimeout(function(){if(window.__up)return;var k="sdsl_healed",s=window.sessionStorage;function show(){var a=document.getElementById("app");if(a)a.innerHTML='<div style="text-align:center;padding:40px 16px"><h2>تعذر تحميل الموقع</h2><p>انقطاع عابر أو نسخة قديمة في جهازك.</p><p><button class="btn p" onclick="location.reload()">إعادة المحاولة</button></p></div>'}
try{if(s.getItem(k))return show();s.setItem(k,"1")}catch(x){return show()}
var rs=navigator.serviceWorker?navigator.serviceWorker.getRegistrations().then(function(r){return Promise.all(r.map(function(x){return x.unregister()}))}):Promise.resolve();
rs.then(function(){return window.caches?caches.keys().then(function(k){return Promise.all(k.map(function(x){return caches.delete(x)}))}):0}).catch(function(){}).then(function(){location.reload()})},12000)})();

/* زر «تحديث الموقع» في التذييل (٤ ديسمبر ٢٠٢٦، أمر المالك 59741617): يمسح كاش قشرة الواجهة (sdsl-v*) ويلغي عامل الخدمة ثم يعيد التحميل لأحدث نسخة.
   لا يمس تسجيل الدخول (localStorage) ولا التقدم ولا كتب «دون إنترنت» (sdsl-data وكاشات الكتب) */
(function(){function ver(){var els=[document.getElementById("fupv"),document.getElementById("fupv2"),document.getElementById("fupv3")];if(!window.caches)return;caches.keys().then(function(k){var v=k.filter(function(x){return/^sdsl-v\d+$/.test(x)}).sort(function(a,b){return a.slice(6)-b.slice(6)}).pop();var set=function(t){els.forEach(function(el){if(el)el.textContent=t});var b3=document.getElementById("fupd3");if(b3)b3.setAttribute("aria-label","تحديث الموقع "+t)};if(v)set(v.replace("sdsl-",""));else fetch("sw.js",{cache:"no-store"}).then(function(r){return r.text()}).then(function(t){var m=/sdsl-(v\d+)/.exec(t);set(m?m[1]:"")}).catch(function(){})}).catch(function(){})}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#fupd,#fupd2,#fupd3");if(!b)return;b.disabled=true;if(b.id!=="fupd3")b.textContent="يجري التحديث…";else b.style.opacity=".5";
var go=function(){var u=new URL(location.href);u.searchParams.set("_r",Date.now());location.replace(u.pathname+u.search+u.hash)};
var rs=navigator.serviceWorker?navigator.serviceWorker.getRegistrations().then(function(r){return Promise.all(r.map(function(x){return x.unregister()}))}):Promise.resolve();
rs.catch(function(){}).then(function(){return window.caches?caches.keys().then(function(k){return Promise.all(k.filter(function(x){return/^sdsl-v\d+$/.test(x)}).map(function(x){return caches.delete(x)}))}):0}).catch(function(){}).then(function(){/* يتجاوز كاش المتصفح (HTTP) للأصول الأساسية أيضًا، لا كاش الـservice worker وحده */return Promise.all(["style.css","app.js","early.js","sw.js","./"].map(function(f){return fetch(f,{cache:"reload"}).catch(function(){})}))}).then(go)});
ver();document.addEventListener("DOMContentLoaded",ver);window.addEventListener("load",ver);setInterval(ver,15000)})();

