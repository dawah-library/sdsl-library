/* يبدأ تنزيل الكتالوج مع تحميل الصفحة نفسها لا بعد تنفيذ app.js (الأداء، ٢٨ نوفمبر ٢٠٢٦): يستعمله boot() في app.js */
window.__P={cat:fetch("data/catalog-v.json",{cache:"no-cache"}).then(function(r){return r.ok?r.json():null}).then(function(j){return fetch("data/catalog.json"+(j&&j.v?"?v="+j.v:""),j&&j.v?undefined:{cache:"no-cache"})}).catch(function(){return fetch("data/catalog.json",{cache:"no-cache"}).catch(function(){return null})})};

/* حارس الإقلاع (١ ديسمبر ٢٠٢٦): إن لم يعمل app.js خلال ١٢ ثانية (تحميل ناقص أو كاش تالف) يُزال عامل الخدمة وكاشه مرة واحدة في الجلسة ثم تُعاد الصفحة، فإن تكرر العجز ظهرت رسالة بزر إعادة المحاولة بدل صفحة بيضاء */
(function(){setTimeout(function(){if(window.__up)return;var k="sdsl_healed",s=window.sessionStorage;function show(){var a=document.getElementById("app");if(a)a.innerHTML='<div style="text-align:center;padding:40px 16px"><h2>تعذر تحميل الموقع</h2><p>انقطاع عابر أو نسخة قديمة في جهازك.</p><p><button class="btn p" onclick="location.reload()">إعادة المحاولة</button></p></div>'}
try{if(s.getItem(k))return show();s.setItem(k,"1")}catch(x){return show()}
var rs=navigator.serviceWorker?navigator.serviceWorker.getRegistrations().then(function(r){return Promise.all(r.map(function(x){return x.unregister()}))}):Promise.resolve();
rs.then(function(){return window.caches?caches.keys().then(function(k){return Promise.all(k.map(function(x){return caches.delete(x)}))}):0}).catch(function(){}).then(function(){location.reload()})},12000)})();
