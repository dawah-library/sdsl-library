/* تحميل مؤجل لوحدات الأقسام: الصفحة الأولى تحتاج النواة فقط (config وapp وside…)، وبقية الوحدات (نحو ٧٠٠ك.ب مضغوطة) تُحمَّل بعد ظهور الصفحة بالترتيب نفسه.
   أي قسم يحتاج وحدة لم تصل بعد ينتظر وصولها ثم يُعرض (route في app.js). */
window.MODS=(()=>{const L=["app-late.js", "studykit.js", "askx.js", "social.js", "community.js", "audio.js", "words.js", "qa.js", "igcards.js", "tashjir.js", "export.js", "docx.js", "hifz.js", "dm.js", "paths.js", "dawah.js", "manage.js", "eds.js", "team.js", "alam.js", "ithra.js", "support.js", "releases.js", "majpress/core.js", "majpress/art.js", "majalla.js", "study.js", "kurrasa.js", "mutun.js", "learn.js", "certs.js", "cmpai.js", "reviews.js", "praise.js", "sharh.js", "eleven.js", "outreach.js", "khutab.js", "story.js", "mawsua.js", "majpress/taleaenc.js", "misbar.js", "tala.js", "talahome.js", "talahifz.js", "assets/talahadith.js", "track.js", "welcome.js", "talaplay.js", "talaqasas.js", "talavid.js", "talamag.js", "qfix.js", "voice.js", "video.js", "videos.js", "stats.js", "groups.js", "standards.js", "guide.js", "mushaf.js", "hadith.js", "athar.js", "saff.js", "brain.js", "tamarin.js", "arabic.js", "fbin.js", "dev.js", "proof.js", "tr.js", "wsx.js", "prt.js", "claims.js", "about.js"],core=new Set(["","book","library","search","articles","fatawa","bayanat","topic","topics","author","authors"]);
 let res;const ready=new Promise(r=>res=r),M={done:false,ready,core,list:L};
 const fin=()=>{if(M.done)return;M.done=true;res();try{if(typeof sideRe==="function")sideRe()}catch(e){}};
 const P={};/* تحميل وحدة واحدة عند الحاجة (البحث يحتاج askx.js وحده، لا الوحدات الخمسين كلها) */
 const DEP={"askx.js":"app-late.js"};/* askx.js يضيف إلى AI المعرَّف في app-late.js، فيُحمَّل قبله */
 const ld=u=>new Promise(r=>{const s=document.createElement("script");s.src=u;s.onload=s.onerror=()=>r();document.head.appendChild(s)});
 M.one=(u,after)=>P[u]||(P[u]=(DEP[u]?M.one(DEP[u]):Promise.resolve()).then(()=>after).then(()=>ld(u)));
 /* الأداء (٦ ديسمبر ٢٠٢٦): القسم يحتاج وحدته وحدها، فتُحمَّل أولًا ويُعرض، ثم تتبعها البقية في الخلفية (كان كل قسم ينتظر الوحدات الخمس والسبعين ≈٩٠٠ك.ب مضغوطة).
    app-late.js أولًا دائمًا لأنه يعرّف المشترك؛ والقسم غير المذكور هنا ينتظر الكل كما كان */
 const R={mushaf:["mushaf.js"],hadith:["hadith.js"],khutab:["khutab.js"],athar:["athar.js"],audio:["audio.js"],radio:["audio.js"],tashjir:["studykit.js","tashjir.js"],paths:["studykit.js","learn.js","paths.js"],alam:["alam.js"],ithra:["ithra.js"],releases:["releases.js"],stats:["stats.js"],dawah:["dawah.js"],history:["dawah.js"],sharh:["sharh.js"],account:[],posts:[],tarajim:[],ask:["askx.js"],ai:["askx.js"]};
 /* تُسجَّل الوحدات كلها في P فورًا (بالتتابع) حتى لا يعيد M.start تحميل واحدة منها */
 M.need=v=>{const f=R[v];if(!f)return null;return["app-late.js"].concat(f).reduce((p,u)=>M.one(u,p),Promise.resolve())};
 M.start=()=>{if(M.started)return;M.started=true;Promise.all(Object.values(P)).then(()=>{const rest=L.filter(u=>!P[u]);let n=rest.length;if(!n)return fin();rest.forEach(u=>{const s=document.createElement("script");s.src=u;s.async=false;s.onload=s.onerror=()=>{if(--n===0)fin()};document.head.appendChild(s)})})};
 setTimeout(M.start,60000); /* احتياطًا فقط: البدء المعتاد من app.js بعد عرض أول صفحة (حتى لا تزاحم الوحدات تحميل الفهرس) */
 return M})();
