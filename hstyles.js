/* أنماط الرئيسية الثلاثة المعتمدة (المالك 65348369، ٦ ديسمبر ٢٠٢٦): المحراب الليلي (t1)، المجلة (t2)، البنتو (t3).
   تصاميم وكيل التصميم (t1/t2/t3.html) منقولة إلى أصناف جذر، والزائر يبدّل بينها بمبدّل بسيط؛ الافتراضي المحراب الليلي.
   كل الأرقام والكتب من بيانات الموقع الحية (catalog.json عبر BOOKS/lib)، و«كتاب مختار» من data/weekly.json (كتاب الأسبوع). */
try{if(new URLSearchParams(location.search).has("homepreview"))sessionStorage.setItem("hsprev","1")}catch(e){}
const HSTYLES=(()=>{
 const SS='stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"';
 const IC={quran:'<path d="M12 6c-2-2-5-2-8-1v14c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1zM12 6v14"/>',hadith:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"/>',khutab:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',arabic:'<path d="M4 18l4-12 4 12M5.5 14h5M15 6v12M15 12a3 3 0 100-6"/>',qabasat:'<path d="M12 3l2.5 6 6.5.5-5 4.3 1.6 6.4L12 16.5 6.4 20.2 8 13.8 3 9.5 9.5 9z"/>',paths:'<path d="M5 19a2 2 0 100-4 2 2 0 000 4zM19 9a2 2 0 100-4 2 2 0 000 4zM7 17h6a3 3 0 000-6h-2a3 3 0 010-6h6"/>',mutun:'<path d="M7 4h11a2 2 0 012 2v1H9M7 4a2 2 0 00-2 2v11a3 3 0 003 3h10a2 2 0 002-2v-2H10M9 8h8"/>',ask:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5M12 17h.01"/>',tafrigh:'<path d="M4 6h16M4 11h16M4 16h10M17 15l3 3-3 3"/>',tests:'<path d="M5 12l4 4 10-10M4 4h16v16H4z"/>',authors:'<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3.5 3.5 0 010 7M18 14c2 1 3 3 3 6"/>',fatawa:'<path d="M4 5h16v11H9l-5 4z"/>',search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'};
 const ico=(n,s)=>`<svg width="${s||24}" height="${s||24}" viewBox="0 0 24 24" ${SS} style="display:block" aria-hidden="true">${IC[n]||""}</svg>`;
 /* الأقسام الاثنا عشر المعتمدة بروابطها الحية */
 const SECS=[["quran","المصحف","#/mushaf"],["hadith","الحديث النبوي","#/hadith"],["khutab","خطب الجمعة","#/khutab"],["arabic","العربية لغير الناطقين","#/arabic"],["qabasat","قبسات","#/qabasat"],["paths","المسارات العلمية","#/paths"],["mutun","حفظ المتون","#/hifz"],["ask","اسأل المكتبة","#/ask"],["tafrigh","التفريغات والشروح","#/tafrighat"],["tests","اختبارات الكتب","#/quizzes"],["authors","المؤلفون","#/authors"],["fatawa","الفتاوى","#/fatawa"]];
 const TCOL=["#0d5559","#b8872e","#2a6fb0","#8e44ad","#c0392b","#2e8b57","#d9822b"];
 const STYLES=[["t1","المحراب الليلي"],["t2","المجلة"],["t3","البنتو"]];
 const cur=()=>{const v=S.hstyle;return STYLES.some(x=>x[0]===v)?v:"t1"};
 /* المعاينة خلف علم ?homepreview=1 فقط (المالك 65389499): الرئيسية الحية لا تتغير؛ يثبت العلم بالجلسة */
 const on=()=>{try{if(new URLSearchParams(location.search).has("homepreview"))sessionStorage.setItem("hsprev","1");return sessionStorage.getItem("hsprev")==="1"}catch(e){return false}};
 const cov=b=>`assets/covers/${b.id}.${typeof COVX!=="undefined"&&COVX.has(b.id)?"webp":"jpg"}${COVERS.get(b.id)?"?v="+COVERS.get(b.id):""}`;
 const picks=n=>BOOKS().filter(b=>!b.demo&&!b.hidden&&!VOL2(b)&&typeof COVERS!=="undefined"&&COVERS.has(b.id)).sort((x,y)=>(y.added||"").localeCompare(x.added||"")).slice(0,n);
 const counts=()=>({bk:lib.books.filter(b=>kindOf(b)==="book"&&!b.hidden&&!b.demo).length,au:lib.authors.length,tp:lib.topics.length}); /* أرقام الفهرس الحية (catalog.json) كما في التصميم المعتمد */
 const backBtn=()=>`<button type="button" class="back" data-act="navback" aria-label="رجوع">‹ رجوع</button>`; /* زر رجوع ظاهر دائمًا بطلب المالك */
 const searchPill=(cls,ph)=>`<form class="${cls} hsf" role="search" data-hsf>${ico("search",20)}<input name="q" type="search" autocomplete="off" placeholder="${ph}" aria-label="${ph}"></form>`;
 const sw=()=>`<div class="hsw" role="group" aria-label="نمط الرئيسية"><span class="lab">نمط الرئيسية:</span>${STYLES.map(([k,n])=>`<button type="button" data-hstyle="${k}" aria-pressed="${cur()===k}" class="${cur()===k?"on":""}">${n}</button>`).join("")}</div>`;

 function v1(){const c=counts(),bs=picks(6);
  return`<div class="ht1" id="hst"><div class="top">${backBtn()}<b>مكتبة الدعوة</b><div class="sq"></div></div>
  <div class="hero"><h1>تراث الدعوة<br><em>بين يديك</em></h1><p>أول مكتبة رقمية لتراث الدعوة السلفية بمصر</p>
  ${searchPill("s","ابحث في الكتب والمؤلفين والفتاوى")}
  <div class="st"><div><b>${fmtN(c.bk)}</b><small>كتابًا</small></div><div><b>${fmtN(c.au)}</b><small>مؤلفًا</small></div><div><b>${fmtN(c.tp)}</b><small>موضوعًا</small></div></div></div>
  <h3>الأقسام</h3><div class="gr">${SECS.map(([i,n,h])=>`<a class="g" href="${h}">${ico(i)}<span>${n}</span></a>`).join("")}</div>
  <a class="abt" href="#/about">${ico("fatawa",18)}<span>عن المكتبة ولماذا الرقمنة؟</span></a></div>`}

 function v2(){const bs=picks(4);
  return`<div class="ht2" id="hst">${sw()}<div class="top">${backBtn()}<b>مكتبة الدعوة</b><div class="sq"></div></div>
  <div class="hd"><div class="k">المكتبة الرقمية</div><h1>تراثٌ يُقرأ<br>كما <mark>ينبغي</mark></h1><p>أول مكتبة رقمية لتراث الدعوة السلفية بمصر</p></div>
  <div id="hsfeat"></div>
  <h3>أقسام المكتبة</h3><div class="chs">${SECS.map(([,n,h],i)=>`<a class="ch" href="${h}"><i>${String(i+1).padStart(2,"0")}</i><span>${n}</span></a>`).join("")}</div>
  <h3 style="padding-top:22px">أحدث الكتب</h3>${bs.map(b=>`<a class="li" href="#/book/${b.id}/1"><img src="${cov(b)}" alt="غلاف «${esc(b.setTitle||b.title)}»" loading="lazy" decoding="async"><div><b>${esc(b.setTitle||b.title)}</b><small>${esc(A(b.authorId).name)}</small></div></a>`).join("")}</div>`}

 function v3(){const c=counts(),bs=picks(2);
  return`<div class="ht3" id="hst">${sw()}<div class="top">${backBtn()}<b>مكتبة الدعوة</b><div class="sq"></div></div>
  <div class="bn"><div class="t a"><h1>مكتبة الدعوة</h1><p>أول مكتبة رقمية لتراث الدعوة السلفية بمصر</p>${bs.map(b=>`<img src="${cov(b)}" alt="" loading="lazy" decoding="async">`).join("")}</div>
  <div class="t d">${searchPill("ds","ابحث في المكتبة")}</div>
  <div class="t b"><big>${fmtN(c.bk)}</big><span>كتابًا</span></div><div class="t c"><big>${fmtN(c.au)}</big><span>مؤلفًا</span></div>
  ${SECS.map(([i,n,h],k)=>`<a class="t s" href="${h}"><span style="background:${TCOL[k%TCOL.length]}22;color:${TCOL[k%TCOL.length]}" class="ic">${ico(i)}</span><span>${n}</span></a>`).join("")}</div></div>`}

 /* «كتاب مختار» في نمط المجلة: كتاب الأسبوع الحقيقي من data/weekly.json، وإلا أحدث كتاب بغلاف */
 async function feat(){const el=$("#hsfeat");if(!el)return;let b=null;
  try{const r=await fetch("data/weekly.json");if(r.ok){const W=await r.json(),t=new Date().toISOString().slice(0,10),w=[...(W.weeks||[])].reverse().find(w=>w.from<=t);if(w&&B(w.b))b=B(w.b)}}catch(e){}
  if(!b)b=picks(1)[0];if(!b)return;
  el.innerHTML=`<div class="feat"><img src="${cov(b)}" alt="غلاف «${esc(b.setTitle||b.title)}»" loading="lazy" decoding="async"><div><small>كتاب مختار</small><b>${esc(b.setTitle||b.title)}</b><span>${esc(A(b.authorId).name)}</span><br><a href="#/book/${b.id}/1">اقرأ الآن</a></div></div>`}


 function home(){const k=cur(),html=k==="t2"?v2():k==="t3"?v3():v1();
  view(html);document.body.classList.add("hst-"+k);
  $$("[data-hsf]").forEach(f=>{f.onsubmit=e=>{e.preventDefault();const q=f.q.value.trim();if(q)location.hash="#/search?q="+encodeURIComponent(q)}});
  if(k==="t2")feat()}

 document.addEventListener("click",e=>{const b=e.target.closest("[data-hstyle]");if(!b)return;S.hstyle=b.dataset.hstyle;saveS();if(typeof Prefs!=="undefined")Prefs.push();home()});
 return{home,cur,on};
})();
