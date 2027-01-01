/* وحدات الأقسام غير الأساسية (الحساب، المساعد العلمي، الإدارة، التراجم، المنشورات): فُصلت من app.js لتقليل تقييم الإقلاع (1951م.ث). تُحمَّل مع بقية الوحدات بعد ظهور الصفحة، وأي قسم يحتاجها ينتظر اكتمالها (route في app.js). */
const Chats={key:()=>"chats:"+(Auth.user?Auth.user.id:"-"),
 async list(){if(Auth.mode==="cloud"){const {data,error}=await Auth.sb.from("conversations").select("id,title,updated_at").order("updated_at",{ascending:false}).limit(50);if(error)throw error;return data}return ls.get(this.key(),[]).map(c=>({id:c.id,title:c.title,updated_at:c.updated_at}))},
 async get(id){if(Auth.mode==="cloud"){const {data,error}=await Auth.sb.from("conversations").select("*").eq("id",id).single();if(error)throw error;return data}return ls.get(this.key(),[]).find(c=>c.id===id)||null},
 async save(c){c.updated_at=new Date().toISOString();if(Auth.mode==="cloud"){const {error}=await Auth.sb.from("conversations").upsert({id:c.id,user_id:Auth.user.id,title:c.title,messages:c.messages,mode:c.mode,col:c.col,updated_at:c.updated_at});if(error)console.warn(error);return}
  const all=ls.get(this.key(),[]).filter(x=>x.id!==c.id);all.unshift(c);ls.set(this.key(),all.slice(0,40))}};
const GICON=`<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#fff" stroke="#dadce0"/><text x="10" y="14.5" text-anchor="middle" font-size="12" font-weight="700" font-family="Arial,sans-serif" fill="#4285f4">G</text></svg>`;
// تعريب رسائل التحقق الأصلية للمتصفح في نماذج الحساب (بدل الإنجليزية)
function arValid(f){if(!f)return;f.querySelectorAll("input,textarea,select").forEach(i=>{i.addEventListener("invalid",()=>{const v=i.validity;let m="";
 if(v.valueMissing)m=i.name==="email"?"اكتب بريدك الإلكتروني.":i.name==="pw"||i.name==="pw2"?"اكتب كلمة المرور.":"هذا الحقل مطلوب.";
 else if(v.typeMismatch&&i.type==="email")m="صيغة البريد غير صحيحة.";
 else if(v.tooShort)m=(i.name==="pw"||i.name==="pw2")?"كلمة المرور قصيرة: ثمانية أحرف على الأقل.":"النص أقصر من الحد الأدنى ("+i.minLength+" أحرف).";
 else if(v.tooLong)m="النص أطول من الحد المسموح.";
 else if(v.patternMismatch)m="الصيغة غير صحيحة.";
 i.setCustomValidity(m)});
 i.addEventListener("input",()=>i.setCustomValidity(""))})}
function vAccount(q){
 if(Auth.user&&q.m==="newpw"){view(`<h2>تعيين كلمة مرور جديدة</h2><form data-form="newpw"><label>كلمة المرور الجديدة</label><input name="pw" type="password" minlength="8" required dir="ltr" autocomplete="new-password"><label>تأكيدها</label><input name="pw2" type="password" minlength="8" required dir="ltr" autocomplete="new-password"><button class="btn p" style="margin-top:12px">حفظ</button></form><p id="aerr" role="alert"></p>`);arValid(document.querySelector('form[data-form="newpw"]'));return}
 if(Auth.user){if(typeof OUTR!=="undefined")setTimeout(()=>{OUTR.founderBadge($("#app .card"));OUTR.prefs($("#nprefs"));if(typeof TRK!=="undefined")TRK.card($("#ntrack"))},50);view(`<h2>حسابي</h2><div class="card"><b>${esc(Auth.user.name||"")}</b><span>${esc(Auth.user.email||"")}</span></div>
  <form id="nmf" class="card" style="margin:10px 0"><h3 style="margin:0 0 6px">اسمي</h3>
   <label for="nm1">الاسم الظاهر في الموقع</label><input id="nm1" maxlength="60" value="${esc(Auth.user.name||"")}" autocomplete="off">
   <label for="nm2" style="margin-top:8px">الاسم الذي يُكتب في الشهادات</label><input id="nm2" maxlength="80" placeholder="الاسم كما تريده على الشهادة" value="${esc(Auth.user.certName||"")}" autocomplete="off">
   <p class="note" style="margin:6px 0">سيُطبع هذا الاسم على الشهادات الرقمية في المكتبة (اختبارات الكتب، وإتمام القراءات، والمشاركة والتشجيع). اكتبه كما تحب أن يظهر، وتستطيع تعديله في أي وقت؛ الشهادات التي صدرت قبل التعديل لا تتغير. إن تركته فارغًا استُعمل الاسم الظاهر.</p>
   <button class="btn p" type="submit">حفظ الاسمين</button> <span id="nmm" class="mut" role="status"></span></form>
  <form id="gdrf" class="card" style="margin:10px 0"><h3 style="margin:0 0 6px">الجنس</h3>
   <select id="gdr" required><option value="" disabled>الجنس…</option><option value="b">ذكر</option><option value="g">أنثى</option></select>
   <p class="note" style="margin:6px 0">تُسنَد الأصوات والعبارات المناسبة على أساسه، وللبنات يُغلَّب الصوت النسائي. ولأبنائك وبناتك في «الطلائع» ملفاتهم الخاصة: يختار ولي الأمر جنس كل ابن من «ركن الوالدين».</p>
   <button class="btn p" type="submit">حفظ</button> <span id="gdrm" class="mut" role="status"></span></form>
  ${Auth.mode==="cloud"?`<div class="card" style="margin:10px 0"><h3 style="margin:0 0 6px">صورتي</h3><div class="row" style="align-items:center" id="avrow"><span class="mut">جارٍ التحميل…</span></div><p class="note" style="margin:6px 0">تظهر بجوار اسمك في صفحتك العامة وتعليقاتك ومنشوراتك في المجتمع.</p></div>`:""}
  ${Auth.mode==="local"?'<p class="note">وضع تجريبي: الحساب ومحادثاته محفوظة على هذا الجهاز فقط. بعد ربط الموقع بقاعدة البيانات تصبح الحسابات حقيقية ومتزامنة بين الأجهزة.</p>':""}
  <div class="row" style="margin:10px 0"><a class="btn p nf" href="#/ask">اسأل المكتبة</a><a class="btn nf" href="#/certs">🏅 شهاداتي</a><a class="btn nf" href="#/favs">المفضلة</a><a class="btn nf" href="#/mine">مكتبتي: العلامات والتعليقات</a><a class="btn nf" href="#/hifz">حفظ المتون</a><a class="btn nf" href="#/dm">الرسائل الخاصة</a><button class="btn nf" data-act="logout">تسجيل الخروج</button></div>
  <div id="ntrack"></div><div id="nprefs"></div><h2>محادثاتي</h2><div id="convs" class="mut">جارٍ التحميل…</div>`);
  $("#nmf").onsubmit=async e=>{e.preventDefault();const m=$("#nmm"),dn=$("#nm1").value.trim().replace(/\s+/g," ").slice(0,60),cn=$("#nm2").value.trim().replace(/\s+/g," ").slice(0,80);if(!dn){m.textContent="اكتب الاسم الظاهر.";return}
   try{if(Auth.mode==="cloud"){const {error}=await Auth.sb.auth.updateUser({data:{dname:dn,cert_name:cn,cert_name_at:new Date().toISOString()}});if(error)throw error}else{const a=ls.get("acct",{})||{};a.name=dn;a.certName=cn;ls.set("acct",a)}
    Auth.user.name=dn;Auth.user.certName=cn;paintAuth();m.textContent="حُفظ.";const b=$("#app .card b");if(b)b.textContent=dn}catch(er){m.textContent="تعذّر الحفظ: "+authMsg(er)}};
  const gdr=$("#gdr");(async()=>{let cur="";try{if(Auth.mode==="cloud"){const {data}=await Auth.sb.from("profiles").select("g").eq("id",Auth.user.id).maybeSingle();cur=data&&data.g||""}else{cur=(ls.get("acct",{})||{}).g||""}}catch(e){}if(cur&&gdr)gdr.value=cur})();
  $("#gdrf").onsubmit=async e=>{e.preventDefault();const m=$("#gdrm"),g=gdr.value;if(!/^[bg]$/.test(g)){m.textContent="اختر الجنس.";return}
   try{if(Auth.mode==="cloud"){const {error}=await Auth.sb.from("profiles").update({g}).eq("id",Auth.user.id);if(error)throw error;Cloud.g=g}else{const a=ls.get("acct",{})||{};a.g=g;ls.set("acct",a)}
    m.textContent="حُفظ."}catch(er){m.textContent="تعذّر الحفظ: "+authMsg(er)}};
  if(Auth.mode==="cloud"){(async()=>{const row=$("#avrow");if(!row)return;try{if(typeof Members==="undefined")await loadScript("social.js");const pg=(await Members.page(Auth.user.id).catch(()=>null))||{};row.innerHTML=`${mav(Auth.user.id,pg.name||Auth.user.name,"big")}<label class="btn s">رفع صورة<input type="file" id="acavf" accept="image/*" hidden></label><button class="btn s" type="button" id="acave"${pg&&pg.photo?"":" hidden"}>تعديل الصورة</button><span id="acavs" class="mut" role="status"></span>`;const cropSave=async blob=>{const st=$("#acavs");st.textContent="جارٍ الرفع…";try{const u=await upAvatar(blob);const av=row.querySelector(".av");if(av)av.outerHTML=`<img class="av big" src="${u}" alt="">`;const ed=$("#acave");if(ed)ed.hidden=false;st.textContent="✓ حُفظت صورتك"}catch(x){st.textContent=x.message||"تعذّر الرفع"}};const openCrop=async src=>{if(typeof PhotoCropper==="undefined"){await loadScript("photocropper.js?v=2")}if(typeof PhotoCropper==="undefined"){const st=$("#acavs");st.textContent="تعذّر فتح مُقص الصورة.";return}PhotoCropper.open({src:src,onSave:cropSave})};$("#acavf").onchange=e=>{const fl=e.target.files[0];e.target.value="";if(!fl)return;openCrop(URL.createObjectURL(fl))};$("#acave").onclick=()=>{const im=row.querySelector("img.av");openCrop(im?im.src:"")}}catch(e){row.innerHTML='<span class="mut">صورة الحساب تتاح بعد تهيئة خدمة الأعضاء.</span>'}})()}
  Chats.list().then(l=>{$("#convs").innerHTML=l.length?l.map(c=>`<a class="bk" href="#/ask?id=${encodeURIComponent(c.id)}"><b>${esc(c.title||"محادثة")}</b><span>${esc((c.updated_at||"").slice(0,10))}</span></a>`).join(""):"لا توجد محادثات بعد."}).catch(()=>{$("#convs").textContent="تعذر تحميل المحادثات."});return}
 if(!Auth.ready&&CFG.supabaseUrl){view(`<h2>تسجيل الدخول</h2><p class="mut">جارٍ تجهيز خدمة الحسابات…</p>`);const t=setInterval(()=>{if(Auth.ready){clearInterval(t);if(parse().p[0]==="account")route()}},200);return}
 const signup=q.m==="signup",back=q.next||"#/ask",cloud=Auth.mode==="cloud";
 view(`<h2>${signup?"إنشاء حساب":"تسجيل الدخول"}</h2>
 <div class="atabs"><a class="${signup?"":"on"}" href="#/account?next=${encodeURIComponent(back)}">دخول</a><a class="${signup?"on":""}" href="#/account?m=signup&next=${encodeURIComponent(back)}">حساب جديد</a></div>
 <div class="perks"><b>مزايا الأعضاء</b><ul><li>«اسأل المكتبة»: مساعد بحثي يجيب من نصوص المكتبة ويحيل إلى الكتاب والصفحة.</li><li>إعداد بحث علمي موثق في أي مسألة.</li><li>شرح أي صفحة أو مقال بضغطة من القارئ.</li><li>حفظ محادثاتك والرجوع إليها من أي جهاز.</li></ul></div>
 ${cloud?`<div id="oauthw"></div>`:''}
 <form data-form="${signup?"signup":"signin"}" data-next="${esc(back)}">${signup?'<label>اسم العضو (يظهر في الموقع)</label><input name="name" required minlength="2" maxlength="40" autocomplete="nickname" placeholder="مثال: عبد الله المصري">':""}
 <label>البريد الإلكتروني</label><input name="email" type="email" required autocomplete="email">
 ${cloud?`<label>كلمة المرور${signup?" (ثمانية أحرف على الأقل)":""}</label><div class="pwrow"><input name="pw" type="password" minlength="8" required dir="ltr" autocomplete="${signup?"new-password":"current-password"}"><button type="button" class="lnk" data-act="pwshow" aria-label="إظهار كلمة المرور">👁</button></div>${signup?'<label>تأكيد كلمة المرور</label><input name="pw2" type="password" minlength="8" required dir="ltr" autocomplete="new-password">':`<p class="mut" style="margin:6px 0 0"><a href="javascript:void 0" data-act="pwreset">نسيت كلمة المرور؟</a></p>`}`:""}
 <p class="mut" style="margin:8px 0 0">${cloud?"يبقى دخولك محفوظًا على هذا الجهاز، فلا تحتاج إلى الدخول كل مرة، حتى تختار «تسجيل الخروج».":""}</p>
 <button class="btn p" style="margin-top:12px">${signup?"إنشاء الحساب":"دخول"}</button></form><p id="aerr" role="alert"></p>${CFG.supabaseUrl&&!cloud?`<p class="note">تعذر تحميل خدمة الحسابات${Auth.loadErr?" ("+esc(Auth.loadErr)+")":""}، فيعمل الحساب على هذا الجهاز فقط. أعد تحميل الصفحة بعد قليل.</p>`:""}
 <p>${signup?`لديك حساب؟ <a href="#/account?next=${encodeURIComponent(back)}">سجّل الدخول</a>`:`ليس لديك حساب؟ <a href="#/account?m=signup&next=${encodeURIComponent(back)}">أنشئ حسابًا مجانيًا</a>`}</p>
 ${cloud?"":'<p class="note">وضع تجريبي: لم تُربط قاعدة الحسابات بعد، فيُحفظ الحساب على هذا الجهاز فقط ودون كلمة مرور.</p>'}`);
 arValid(document.querySelector('form[data-form="signup"],form[data-form="signin"]'));
 if(cloud)Auth.providers().then(p=>{const w=$("#oauthw");if(!w)return;
  w.innerHTML=`<div class="oauth"><button data-oauth="google"${p.google?"":' data-off="1"'}>${GICON} ${signup?"إنشاء حساب":"الدخول"} بحساب Gmail (Google) مباشرة</button>${p.apple?'<button class="apple" data-oauth="apple">المتابعة بحساب Apple</button>':""}${p.phone?'<button data-alt="phone">📱 الدخول برقم الهاتف</button>':""}<button data-alt="link">✉️ رابط دخول إلى بريدي (دون كلمة مرور)</button></div><div id="altw"></div><div class="or">أو ${signup?"أنشئ حسابًا":"ادخل"} بالبريد وكلمة المرور</div>`;
  if(Auth.gsiOn()&&p.google){const gb=document.createElement("div");gb.id="gsib";gb.style.cssText="display:flex;justify-content:center;margin:0 0 8px";const og=w.querySelector('[data-oauth="google"]');if(og)og.parentNode.insertBefore(gb,og);Auth.gsi(gb,back,e=>{$("#aerr").textContent=authMsg(e)}).then(okk=>{if(okk&&og)og.style.display="none";else gb.remove()})}
  $$("[data-oauth]").forEach(b=>b.onclick=async()=>{if(b.dataset.off){$("#aerr").textContent="الدخول بحساب Gmail قيد التفعيل؛ استخدم البريد وكلمة المرور الآن، ويمكنك لاحقًا الدخول بـ Gmail بالبريد نفسه.";return}try{await Auth.oauth(b.dataset.oauth,back)}catch(e){$("#aerr").textContent=authMsg(e)}});
  $$("[data-alt]").forEach(b=>b.onclick=()=>altLogin(b.dataset.alt,back))})}
// الدخول برقم الهاتف (رمز SMS) أو برابط يُرسل إلى البريد
function altLogin(kind,back){const w=$("#altw"),err=$("#aerr");err.textContent="";
 if(kind==="link"){w.innerHTML=`<div class="card"><label>بريدك الإلكتروني</label><input id="lkem" type="email" autocomplete="email" dir="ltr"><button class="btn p" id="lkgo" style="margin-top:8px">أرسل رابط الدخول</button></div>`;
  $("#lkgo").onclick=async()=>{const em=$("#lkem").value.trim();if(!em)return;try{await Auth.emailLink(em,back);w.innerHTML='<p class="note">أرسلنا رابط الدخول إلى بريدك؛ افتحه من هذا الجهاز وستدخل مباشرة. (تفقد مجلد الرسائل غير المرغوبة)</p>'}catch(e){err.textContent=authMsg(e)}};return}
 w.innerHTML=`<div class="card"><label>رقم الهاتف مع رمز الدولة</label><input id="ph" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="+9665xxxxxxxx"><button class="btn p" id="phgo" style="margin-top:8px">أرسل رمز التحقق</button><div id="phv" hidden><label>الرمز الذي وصلك</label><input id="phc" inputmode="numeric" autocomplete="one-time-code" dir="ltr"><button class="btn p" id="phok" style="margin-top:8px">تأكيد الدخول</button></div></div>`;
 const num=()=>{let v=$("#ph").value.replace(/[\s\-()]/g,"").replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));if(v.startsWith("00"))v="+"+v.slice(2);return v};
 $("#phgo").onclick=async()=>{const n=num();if(!/^\+\d{8,15}$/.test(n)){err.textContent="اكتب الرقم كاملًا مع رمز الدولة، مثل +9665xxxxxxxx";return}try{await Auth.phoneOtp(n);$("#phv").hidden=false;err.textContent="أرسلنا رمزًا إلى هاتفك."}catch(e){err.textContent=authMsg(e)}};
 $("#phok").onclick=async()=>{try{await Auth.phoneVerify(num(),$("#phc").value.trim());paintAuth();location.hash=back}catch(e){err.textContent=authMsg(e)}}}
// حماية كلمات المرور: طول كافٍ، ورفض كلمات المرور المسرّبة (فحص Have I Been Pwned بطريقة إخفاء الهوية: يُرسل أول 5 أحرف من بصمة SHA-1 فقط)
const AI={s:undefined,
 async sample(){if(this.s!==undefined)return this.s;try{this.s=window.claude&&window.claude.use?await window.claude.use("sample"):null}catch(e){this.s=null}return this.s},
 scopeLine(o){return o.bookId?"\nنطاق البحث: كتاب واحد معرفه "+o.bookId+" ("+((B(o.bookId)||{}).title||"")+").":o.col?"\nنطاق البحث: "+(o.col==="turath"?"كتب التراث فقط.":"كتب مشايخ الدعوة السلفية ومقالاتهم فقط."):""},
 async ask(o){const s=await this.sample();if(s)return this.viaSample(s,o);
  try{return await this.viaServer(o)}catch(e){if(e&&(e.code==="nokey"||e.code==="quota"||e.code==="fallback"))return this.viaLocal(o,e.code,e.reason);throw e}},
 // البحث المجاني: يعمل في المتصفح دون أي خادم أو تكلفة، ويعرض نصوص المكتبة المطابقة مرتبة بالكتب
 async viaLocal(o,why,reason){o.onStatus("يبحث في نصوص المكتبة…");await this.ensure(o);
  const q=o.turns[o.turns.length-1].content.split("\n\nالنص المطلوب")[0].replace(/^(اكتب بحثًا علميًا عن|قارن بين الأقوال في مسألة|اجمع ما ورد في المكتبة عن|لخّص كتاب|اشرح هذا النص|أريد أن أناقش|ضع لي منهجًا لدراسة|اختبرني في|عندي مشكلة)\s*:?/,"");
  const wide=/research|gather|compare|summarize/.test(o.mode),hits=SS.search(lib,q,{col:o.col,bookId:o.bookId,k:wide?24:12,max:wide?600:800}).map(h=>tgated(B(String(h.ref).split(":")[0]))?{...h,text:TGAT}:h);o.searches=[q.trim()];
  const head=why==="fallback"?`تعذر الوصول إلى المساعد الذكي الآن${reason?" — "+reason:""}، فهذه نتائج **البحث المباشر** في نصوص المكتبة:`:why==="quota"?"نفدت الحصة المجانية للمساعد الذكي مؤقتًا، فهذه نتائج **البحث المباشر** في نصوص المكتبة:":"هذه نتائج **البحث المجاني** في نصوص المكتبة (دون ذكاء اصطناعي)، مرتبة حسب الكتب:";
  let t;if(!hits.length)t=`لم أجد في نصوص المكتبة ما يطابق «${q.trim()}». جرّب كلمات أقل أو مرادفات أو لفظ الحديث نفسه.`;
  else{const g=new Map();hits.forEach(h=>{const k=h.book+" — "+h.author;if(!g.has(k))g.set(k,[]);g.get(k).push(h)});
   t=head+`\n\nوُجد ${toAr(hits.length)} موضعًا في ${toAr(g.size)} ${g.size>2&&g.size<11?"مصادر":"مصدرًا"}.\n`+[...g].map(([k,l])=>`\n## ${k}\n`+l.map(h=>h.text===TGAT?`- ${TGAT} [[${h.ref}]]`:`- «${h.text.replace(/\s+/g," ").trim()}» [[${h.ref}]]`).join("\n")).join("\n")}
  const w=q.trim().split(/\s+/).slice(0,5).join(" ");
  t+=`\n\n## للمتابعة\n- اجمع ما ورد في المكتبة عن ${w}\n- ${o.col==="turath"?"ابحث في كتب الدعوة عن "+w:"ابحث في كتب التراث عن "+w}`;
  o.onText(t);return t},
 async ensure(o){const need=lib.books.filter(b=>!b.demo&&(!o.col||bc(b)===o.col)&&(o.bookId?b.id===o.bookId:!b.big));await loadMany(need,(i,n)=>o.onStatus(`يحمّل نصوص المكتبة للبحث (${toAr(i)} من ${toAr(n)})`))},
 async viaSample(sample,o){const scope={col:o.col,bookId:o.bookId};
  const head=SS.SYSTEM+"\n\nالمهمة: "+SS.MODES[o.mode]+this.scopeLine(o)+"\n\nفيما يلي أسئلة الباحث.";
  let tools=null;try{const lim=await sample.limits();if(lim&&lim.tools)tools=SS.TOOLS.map(t=>({name:t.name,description:t.description,inputSchema:t.input_schema,execute:async inp=>{
   await this.ensure(o);if(t.name==="search_library")o.onStatus("يبحث عن: «"+String(inp.query||"")+"»");else if(t.name==="get_page")o.onStatus("يقرأ "+String(inp.ref||""));return SS.runTool(lib,t.name,inp,scope)}}))}catch(e){}
  const turns=o.turns.map(m=>({role:m.role,content:m.content}));
  if(!tools){await this.ensure(o);const last=turns[turns.length-1],hits=SS.search(lib,last.content,{col:o.col,bookId:o.bookId,k:10});
   last.content+="\n\nمقاطع من المكتبة (لا تُحِل إلا إليها):\n"+hits.map(h=>`[[${h.ref}]] ${h.book} — ${h.author} — ${h.page}:\n${h.text}`).join("\n\n")}
  const r=await sample([{role:"user",content:head},...turns],tools?{tools,signal:o.signal,onText:({text})=>o.onText(text)}:{cache:false,signal:o.signal,onText:({text})=>o.onText(text)});return r.text},
 async viaServer(o){let r;
  try{r=await fetch(CFG.askEndpoint,{method:"POST",signal:o.signal,headers:Object.assign({"content-type":"application/json"},Auth.token?{Authorization:"Bearer "+Auth.token}:{}),body:JSON.stringify({messages:o.turns,mode:o.mode,col:o.col,bookId:o.bookId})})}
  catch(e){if(e.name==="AbortError")throw{code:"cancelled"};throw{code:"offline",message:"تعذر الوصول إلى خادم المساعد. تأكد من الاتصال بالإنترنت."}}
  if(!r.ok||!/ndjson/.test(r.headers.get("content-type")||"")){let j={};try{j=await r.json()}catch(e){}
   if(j.code==="no_key"||r.status===404||r.status===405||r.status===501)throw{code:"nokey"};
   if(!r.ok)throw{code:"server",message:(j.error==="paused"&&j.message)||j.error||(r.status===404?"خدمة المساعد لم تُفعَّل على هذا الخادم بعد.":"تعذرت الإجابة، حاول لاحقًا.")};o.onText(j.text||"");o.searches=j.searches;return j.text||""}
  // بث الإجابة: يصل النص أولًا بأول مع خطوات البحث
  const rd=r.body.getReader(),dec=new TextDecoder();let buf="",acc="",err=null;
  try{for(;;){const {value,done}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});let nl;
   while((nl=buf.indexOf("\n"))>=0){const line=buf.slice(0,nl).trim();buf=buf.slice(nl+1);if(!line)continue;let ev;try{ev=JSON.parse(line)}catch(e){continue}
    if(ev.t==="text"){acc+=ev.v;o.onText(acc)}else if(ev.t==="reset"){if(acc.trim())o.onStatus(acc.trim().split("\n").pop().slice(0,140));acc=""}
    else if(ev.t==="status")o.onStatus(ev.v);else if(ev.t==="done")o.searches=ev.searches||[];else if(ev.t==="error"){err=ev.v;if(!acc.trim())throw{code:ev.code==="quota"?"quota":"fallback",reason:ev.v+(ev.detail?" ("+ev.detail+")":"")}}}}}
  catch(e){if(e&&(e.code==="quota"||e.code==="fallback"))throw e;if(e.name==="AbortError"){if(acc)throw{text:acc};throw{code:"cancelled"}}if(acc)throw{text:acc};throw{code:"offline",message:"انقطع الاتصال أثناء الإجابة."}}
  if(err){if(acc)throw{text:acc};throw{code:"server",message:err}}return acc}};
const AIERR={not_granted:"لم يُسمح لهذه الصفحة باستخدام الذكاء الاصطناعي.",sampling_disabled:"الذكاء الاصطناعي غير متاح لهذا الحساب.",rate_limited:"كثرت الأسئلة، انتظر قليلًا ثم أعد المحاولة.",refused:"تعذرت الإجابة عن هذا السؤال، أعد صياغته.",prompt_too_large:"المحادثة طويلة، ابدأ محادثة جديدة.",session_expired:"انتهت الجلسة، سجّل الدخول من جديد."};
/* المراجع والحواشي في صندوق صغير ينبثق بجوار النص (طلب المدير ٢١ نوفمبر ٢٠٢٦، كصناديق الدرر السنية):
   .cbt العزو بالأسلوب الكتابي المعتاد — يظهر إذا اختار القارئ «داخل النص» (S.citeplain) وفي الطباعة والتصدير؛ و.cbx زر الصندوق (رقم الحاشية في الكتب). */
const CBXI='<svg viewBox="0 0 20 16" aria-hidden="true"><rect x="1" y="1.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5 5.5h10M5 8.3h10M5 11h6.5" stroke="currentColor" stroke-width="1.3"/></svg>';
function citeBox(plain,lbl){return`<span class="cit"><span class="cbt">${plain}</span><button type="button" class="cbx" aria-expanded="false" aria-label="${esc(lbl||"المرجع والعزو")}">${CBXI}</button></span>`}
const CPOP={el:null,src:null};
function cpopClose(){if(!CPOP.el)return;CPOP.el.remove();if(CPOP.src)CPOP.src.setAttribute("aria-expanded","false");CPOP.el=CPOP.src=null}
function cpopOpen(src,html,txt){cpopClose();const d=document.createElement("div");d.className="cpop";d.setAttribute("role","dialog");
 d.innerHTML=`<button type="button" class="cpcopy" aria-label="نسخ" title="نسخ"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="6" y="6" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4 13V4.5A1.5 1.5 0 0 1 5.5 3H13" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button><div class="cpb">${html}</div><span class="cpar"></span>`;
 document.body.appendChild(d);CPOP.el=d;CPOP.src=src;src.setAttribute("aria-expanded","true");
 d.querySelector(".cpcopy").onclick=ev=>{ev.stopPropagation();try{navigator.clipboard.writeText(txt||d.querySelector(".cpb").innerText);toast("نُسخ")}catch(x){}};
 const r=src.getBoundingClientRect(),vw=document.documentElement.clientWidth,w=Math.min(360,vw-24);d.style.width=w+"px";
 const left=Math.max(12,Math.min(vw-w-12,r.left+r.width/2-w/2));d.style.left=left+scrollX+"px";
 const h=d.offsetHeight,up=r.top>h+16&&(innerHeight-r.bottom<h+16);d.classList.toggle("up",up);
 d.style.top=(up?r.top-h-10:r.bottom+10)+scrollY+"px";d.querySelector(".cpar").style.left=Math.max(14,Math.min(w-14,r.left+r.width/2-left))+"px"}
document.addEventListener("keydown",e=>{if(e.key==="Escape")cpopClose()});addEventListener("resize",()=>cpopClose());addEventListener("popstate",()=>cpopClose());
document.addEventListener("click",e=>{const cb=e.target.closest(".cbx");
 if(!cb){if(CPOP.el&&(!e.target.closest(".cpop")||e.target.closest(".cpop a")))setTimeout(cpopClose,0);return}
 e.preventDefault();e.stopPropagation();if(CPOP.src===cb)return cpopClose();
 if(cb.dataset.fn){const dg=x=>String(x).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)),k=dg(cb.dataset.fn),fb=cb.closest(".rd")&&cb.closest(".rd").querySelector(".fnb");
  const hp=fnParas(fb,k),ht=hp&&hp.map(x=>x.textContent);
  return cpopOpen(cb,ht?ht.map(x=>`<p>${esc(x)}</p>`).join(""):'<p class="mut">لم يُعثر على نص الحاشية في هذه الصفحة؛ قد تكون في الصفحة التالية.</p>',ht&&ht.join("\n"))}
 const t=cb.parentNode.querySelector(".cbt");cpopOpen(cb,t?t.innerHTML:"",t&&t.innerText)},true);
function md(t){const lines=esc(t).split("\n");let h="",inList=false;
 const inline=x=>x.replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/\[\[([^\]\s]+?):(\d+)\]\]/g,(m,id,p)=>{const b=B(id);if(!b||+p<1||(b.n&&+p>b.n))return'<span class="mut">[مرجع غير موجود]</span>';return citeBox(`<a class="cite" href="#/book/${id}/${p}">(${esc(b.title)}${PL(b,+p-1)?"، "+esc(PL(b,+p-1)):""})</a>`)});
 for(const l of lines){const li=/^\s*[-*•]\s+(.*)/.exec(l)||/^\s*\d+[.)-]\s+(.*)/.exec(l);
  if(li){if(!inList){h+="<ul>";inList=true}h+="<li>"+inline(li[1])+"</li>";continue}
  if(inList){h+="</ul>";inList=false}
  if(/^\s*\|.*\|\s*$/.test(l)){if(/^\s*\|[\s:|-]+\|\s*$/.test(l))continue;const cells=l.trim().slice(1,-1).split("|").map(c=>inline(c.trim()));if(!h.endsWith("</tr>"))h+='<div class="tblw"><table>';h+="<tr>"+cells.map(c=>"<td>"+c+"</td>").join("")+"</tr>";continue}
  if(h.endsWith("</tr>"))h+="</table></div>";const hd=/^#{1,4}\s+(.*)/.exec(l);if(hd){h+="<h3>"+inline(hd[1])+"</h3>";continue}
  const nt=/^&gt;\s?(.*)/.exec(l);if(nt){if(nt[1].trim())h+='<p class="mdnt">'+inline(nt[1])+"</p>";continue}
  if(l.trim())h+="<p>"+inline(l)+"</p>"}
 return h+(inList?"</ul>":"")+(h.endsWith("</tr>")?"</table></div>":"")}
let CONV=null,ASKCTL=null;
const newConv=()=>({id:"c"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),title:"",mode:"ask",col:"",bookId:"",messages:[]});
const AISVC=[
 ["ask","سؤال موثّق","إجابة مركزة من نصوص المكتبة مع الإحالة إلى الكتاب والصفحة.","",'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>'],
 ["fatwa","حكم شرعي بأدلته","الحكم مختصرًا ثم الأدلة مرتبة وأقوال العلماء وفتاوى مشايخ الدعوة، من نصوص المكتبة.","ما حكم ",'<path d="M12 3v18M5 7h14M7 7l-3 7a3 3 0 0 0 6 0L7 7M17 7l-3 7a3 3 0 0 0 6 0l-3-7"/>'],
 ["hadith","تخريج حديث وحكمه","من أخرجه، وحكم العلماء عليه، ومعناه وفوائده من شروح الحديث.","خرّج حديث: ",'<path d="M6 3h11a2 2 0 0 1 2 2v14l-4-2-4 2-4-2-3 2V5a2 2 0 0 1 2-2z"/>'],
 ["tafsir","تفسير آية","الغريب والمعنى من التفاسير وما قاله مشايخ الدعوة والفوائد.","فسّر قوله تعالى: ",'<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M8 7h7M8 11h7"/>'],
 ["research","بحث علمي","بحث منظم: مقدمة ومسائل وأدلة ونقول موثقة وخلاصة ومراجع.","اكتب بحثًا علميًا عن: ",'<path d="M4 4h12l4 4v12H4z"/><path d="M8 10h8M8 14h8M8 18h5"/>'],
 ["compare","دراسة تحليلية مقارنة","يحرر المسألة ويوازن بين الأقوال وأدلتها ويبيّن الراجح.","قارن بين الأقوال في مسألة: ",'<path d="M12 3v18M5 7h4l-2 6H3zM19 7h-4l2 6h4z"/>'],
 ["gather","جامع النصوص","يجمع كل ما في المكتبة عن موضوع، مصنفًا تحت عناوين.","اجمع ما ورد في المكتبة عن: ",'<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 12l9 4 9-4M3 17l9 4 9-4"/>'],
 ["summarize","تلخيص كتاب","نبذة وتلخيص للأبواب وأهم المسائل والفوائد بالصفحات.","لخّص كتاب: ",'<path d="M4 5h16M4 10h10M4 15h16M4 20h8"/>'],
 ["explain","شرح نص","الصق نصًا أو افتح صفحة من القارئ، فيشرح ألفاظه ومعناه وفوائده.","اشرح هذا النص: ",'<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M9 7h6M9 11h4"/>'],
 ["discuss","مناقشة وحوار","يناقشك في مسألة أو إشكال بالحجة والدليل خطوة بخطوة.","أريد أن أناقش: ",'<path d="M4 5h11v8H8l-4 3z"/><path d="M15 9h5v8l-3-2h-6v-2"/>'],
 ["plan","منهج تعلّم","خطة قراءة متدرجة من كتب المكتبة حسب مستواك ووقتك.","ضع لي منهجًا لدراسة ",'<path d="M4 20h16M6 16l4-5 3 3 5-7"/>'],
 ["quiz","اختبر فهمك","أسئلة متنوعة من كتاب أو موضوع مع الإجابات وتعليلها.","اختبرني في ",'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8l1.5 1.5L12 7M8 14l1.5 1.5L12 13M14 8h3M14 14h3"/>'],
 ["lugha","تحليل لغوي وإعراب","معاني المفردات من المعاجم، والإعراب، والصرف، والبلاغة.","أعرب وحلّل لغويًّا: ",'<path d="M4 7h16M4 12h10M4 17h7"/><path d="M17 14l3 6M17 14l-3 6M15 18h4"/>'],
 ["irab","أعرب أي كلمة أو نص","إعراب آية أو حديث أو جملة كلمةً كلمةً بوجهه وعلامته وسببه، مؤصَّلًا بقواعد كتب النحو في المكتبة.","أعرب: ",'<path d="M4 7h16M4 12h10M4 17h7"/><circle cx="18" cy="16" r="3"/>'],
 ["balagha","فوائد بلاغية","الفوائد البلاغية لآية أو حديث (المعاني والبيان والبديع) منقولة من كلام أهل العلم بعزوها.","اذكر الفوائد البلاغية في: ",'<path d="M5 19c3-1 4-4 4-7s2-6 6-8M9 12h8M14 20l5-5"/>'],
 ["hidayat","هدايات الآيات","مقاصد الآية وهداياتها وفوائدها العقدية والفقهية والتربوية والدعوية من كتب التفسير، موثقة.","اذكر هدايات وفوائد ومقاصد: ",'<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><circle cx="12" cy="12" r="3.5"/>'],
 ["alam","التعريف بعَلَم","ترجمة العالم أو الراوي وأقوال الأئمة فيه من كتب التراجم والجرح والتعديل.","عرّف بـ: ",'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'],
 ["solve","حلول عملية","يعرض مشكلتك على توجيهات العلماء ويقترح خطوات عملية (ليست فتوى).","عندي مشكلة: ",'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>']];
const AISHORT=["ask","fatwa","hadith","tafsir","research","summarize","explain"];
const AIEX=["ما شروط التوبة؟","اجمع ما ورد في المكتبة عن علو الهمة","قارن بين أقوال العلماء في حكم تارك الصلاة","ضع لي منهجًا لدراسة العقيدة وأنا مبتدئ","لخّص كتاب رياض الصالحين","كيف أنظّم وقتي لطلب العلم مع العمل؟"];
const AISTEPS=["يفهم السؤال ويخطط للبحث…","يبحث في الكتب والمقالات…","يقرأ سياق النصوص…","يوازن بين النصوص ويحلّلها…","يرتّب الإجابة ويوثّقها…"];
const svcIcon=d=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
/* «هكذا يجيب المساعد» (ق-٧٧): أجوبة للمساعد محفوظة بعد مقابلتها بمصادرها (data/ask-samples.json) يراها الزائر قبل التسجيل، بلا نموذج ولا حصة */
async function aiSamples(i){const box=$("#aismp");if(!box)return;let S;try{const r=await fetch("data/ask-samples.json",{cache:"no-cache"});S=r.ok?await r.json():null}catch(e){}
 if(S&&!ARTS_IDX.length){const j=await loadArticleIndex();if(!ARTS_IDX.length){ARTS_IDX=(j.items||[]).map(artFromIdx);merge()}}/* روابط المقالات في الجواب */
 const L=(S&&S.items||[]).filter(x=>x.st==="ok");if(!L.length||!document.contains(box))return;i=Math.min(+i||0,L.length-1);const x=L[i],open=box.dataset.open==="1";
 box.innerHTML=`<h3 class="aih">هكذا يجيب المساعد</h3><div class="aiex" role="tablist" aria-label="أمثلة الأسئلة">${L.map((y,k)=>`<button type="button" role="tab" data-smp="${k}" aria-selected="${k===i}">${esc(y.q)}</button>`).join("")}</div>
 <article class="card aismp"><div class="aimd smpb${open?"":" clip"}">${md(aiSplit(x.a).body)}</div>${open?"":'<button type="button" class="btn s" data-smp="more">اقرأ الجواب كاملًا</button>'}
 <h4>مصادر هذا الجواب</h4><ul class="smps">${(x.src||[]).map(s=>`<li><a href="#/book/${esc(s.r.replace(":","/"))}"><b>${esc(s.t)}</b></a><small class="mut">${esc([s.a,s.l,s.d?fmtDate(s.d):""].filter(Boolean).join(" • "))}</small></li>`).join("")}</ul>
 <p class="mut">كتبه المساعد${x.at?" في "+fmtDate(x.at):""}، ثم قوبل بمصادره وصُحّح قبل عرضه مثالًا.</p></article>
 <details class="aifrom"><summary>من أين يأتي الجواب؟</summary><p>يبحث المساعد في نصوص الكتب والمقالات والفتاوى المنشورة في هذه المكتبة، ثم يكتب جوابه منها ويضع بعد كل نقل رابطًا إلى موضعه. فافتح الرابط وقابل النقل بأصله قبل أن تعتمد عليه. وإن كان سؤالك عن حالة تخصك فاسأل عنها عالمًا تعرفه.</p></details>`;
 box.onclick=e=>{const b=e.target.closest("[data-smp]");if(!b)return;const k=b.dataset.smp;if(k==="more"){box.dataset.open="1";aiSamples(i);return}box.dataset.open="";aiSamples(+k).then(()=>{const n=box.querySelector(`[data-smp="${k}"]`);if(n)n.focus()})}}
async function vAsk(q){
 const sh=typeof ASKSH!=="undefined"?await ASKSH.route(q):null;if(sh==="stop")return;if(sh){/* إجابة مشارَكة: تُعرض محادثةً يمكن متابعتها */}else
 if(q.id&&Auth.user){try{CONV=(await Chats.get(q.id))||newConv()}catch(e){CONV=newConv()}}else if(!CONV||q.new||q.b||q.q||q.a||q.m)CONV=newConv();
 if(q.m&&SS.MODES[q.m])CONV.mode=q.m;
 let pre="";if(q.b&&B(q.b)){CONV.mode="explain";CONV.bookId=q.b;CONV.ctx={b:q.b,p:+q.p||1};pre=isArt(B(q.b))?"اشرح هذا المقال ولخّص أهم مسائله":"اشرح هذه الصفحة"}else if(q.q)pre=q.q;else if(q.a)pre=`ما أهم الموضوعات في كتب ${A(q.a).name}؟`;
 if((await swx()).ask===false)setTimeout(()=>{const el=$("#app");if(el&&!el.querySelector(".note.warn"))el.insertAdjacentHTML("afterbegin",pausedNote("المساعد العلمي"))},0);
 const so=(v,l,c)=>`<option value="${v}"${c===v?" selected":""}>${l}</option>`,cb=CONV.bookId&&B(CONV.bookId),fresh=!CONV.messages.length;
 let recent="";if(fresh&&Auth.user){try{const l=(await Chats.list()).slice(0,4);if(l.length)recent=`<h3 class="aih">محادثاتك الأخيرة</h3><div class="airecent">${l.map(c=>`<a href="#/ask?id=${encodeURIComponent(c.id)}"><b>${esc(c.title||"محادثة")}</b><span>${esc(ago(c.updated_at))}</span></a>`).join("")}</div>`}catch(e){}}
 if(parse().p[0]!=="ask"&&parse().p[0]!=="ai")return;
 /* إعادة رسم الصفحة (تأخر الفهرس أو الجلسة) لا تُضيع ما كُتب ولا تغلق اللوحة */const was=$(".askbox [name=m]"),wasP=was&&!$("#axpanel").hidden,wasF=was&&document.activeElement===was;if(was&&!pre&&!q.new)pre=was.value;
 view(`<div class="aiwrap${fresh?" fresh":""}">
 <section class="aihero" id="aihub"${fresh?"":" hidden"}>
  <h2>المساعد العلمي</h2><p>اسأل، فيجيبك من كتب المكتبة ومقالاتها وفتاواها، ويوثّق كل نقل بالكتاب والصفحة.</p></section>
 <div class="askhead" id="askhead"${fresh?" hidden":""}><h2>المساعد العلمي</h2><div class="row" style="flex:none"><a class="btn s nf" href="#/ask?new=1">محادثة جديدة</a>${Auth.user?'<a class="btn s nf" href="#/account">محادثاتي</a>':""}</div></div>
 ${CONV.ctx&&B(CONV.ctx.b)?`<p class="note">النص المرفق: ${esc(B(CONV.ctx.b).title)}${B(CONV.ctx.b).n>1?"، صفحة "+CONV.ctx.p:""}</p>`:""}
 ${sh?ASKSH.banner():""}<div id="msgs" aria-live="polite"></div>
 <form data-form="ask" class="askbox"><div class="aiin"><div id="axatt" class="axatt"></div><textarea name="m" rows="2" data-voice data-nosubmit placeholder="اكتب سؤالك هنا…" aria-label="رسالتك">${esc(pre)}</textarea>
  <div class="aibar"><button type="button" class="axtog" data-act="axtog" aria-controls="axpanel" aria-expanded="false">${svcIcon('<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>')}<span>خيارات الإجابة</span></button><button class="aisend" id="asend" data-mic aria-label="إرسال">${svcIcon('<path d="M12 19V5M6 11l6-6 6 6"/>')}</button><button type="button" class="aisend stop" id="astop" hidden aria-label="إيقاف">${svcIcon('<rect x="7" y="7" width="10" height="10" rx="1.5"/>')}</button></div></div>
  <div class="axpanel" id="axpanel" hidden><div class="aiopts"><div class="axf"><label for="am">نوع الخدمة</label><select id="am">${AISVC.filter(x=>AISHORT.includes(x[0])||x[0]===CONV.mode).map(([m,t])=>so(m,t,CONV.mode)).join("")}</select></div>
  <div class="axf"><label for="ac">نطاق البحث</label><select id="ac">${so("","كل المكتبة",CONV.bookId?"x":CONV.col)}${so("dawah",COL.dawah+" فقط (كامل القسم)",CONV.bookId?"x":CONV.col)}${so("turath",COL.turath,CONV.bookId?"x":CONV.col)}${so("ithra",COL.ithra,CONV.bookId?"x":CONV.col)}${CONV.col&&CONV.col.includes(",")?`<option value="${esc(CONV.col)}" selected>${CONV.col.split(",").map(c=>COL[c]).join(" + ")}</option>`:""}<option value="multi">اختيار متعدد…</option>${cb?`<option value="book:${cb.id}" selected>${isArt(cb)?"هذا المقال":"هذا الكتاب"}: ${esc(cb.title)}</option>`:""}<option value="pick">اختيار كتاب…</option></select></div></div></div>
  <span id="ast" class="mut aist"></span></form>
 <p class="mut aidisc">إجابات المساعد آلية وقد تخطئ، فراجع المراجع المحال إليها، وليست فتوى. ${Auth.user?"":'المساعد متاح للأعضاء: <a href="#/account?m=signup&next=%23%2Fask">أنشئ حسابًا مجانيًا</a>.'}</p>
 <div id="aisvcw"${fresh?"":" hidden"}>${recent}
  <h3 class="aih">جرّب أن تسأل</h3><div class="aiex">${AIEX.map(t=>`<button data-act="aiex">${esc(t)}</button>`).join("")}</div>${Auth.user?"":'<section id="aismp"></section>'}</div></div>`);aiSamples();
 CONV.messages.forEach(m=>addMsg(m));
 const ta=$(".askbox [name=m]"),grow=()=>{ta.style.height="auto";if(ta.value)ta.style.height=ta.scrollHeight+"px";else ta.style.height=""};/* الخانة تكبر مع النص حتى الحد الأعلى في style.css */ta.addEventListener("input",grow);if(pre)grow();
 ta.form.addEventListener("change",aiOptLbl);aiOptLbl();if(wasP&&!q.new)aiOptOpen(true);if(wasF)ta.focus();
 ta.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&(!e.isTrusted/* إرسال الحوار الصوتي */||matchMedia("(pointer:fine)").matches)){e.preventDefault();ta.form.requestSubmit()}});
 $("#am").onchange=e=>{CONV.mode=e.target.value;$$("[data-act=aisvc]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.m===CONV.mode))};
 $("#ac").onchange=e=>{const v=e.target.value;if(v==="multi"){/* اختيار أكثر من قسم (طلب المدير ١٤ نوفمبر) */const cur=(CONV.col||"").split(",").filter(Boolean),box=document.createElement("div");box.className="card acmulti";box.innerHTML=`<b>ابحث في:</b> ${["dawah","turath","ithra"].map(c=>`<label class="chk"><input type="checkbox" value="${c}"${cur.includes(c)?" checked":""}> ${esc(COL[c])}</label>`).join(" ")} <button type="button" class="btn s p">تم</button>`;const old=$(".acmulti");if(old)old.remove();e.target.closest("div").after(box);box.querySelector("button").onclick=()=>{const sel=[...box.querySelectorAll("input:checked")].map(x=>x.value);CONV.bookId="";CONV.col=sel.length===3?"":sel.join(",");box.remove();const s=$("#ac");let o=s.querySelector("option[value*=',']");if(o)o.remove();if(CONV.col.includes(",")){o=document.createElement("option");o.value=CONV.col;o.textContent=sel.map(c=>COL[c]).join(" + ");s.insertBefore(o,s.querySelector('option[value="multi"]'))}s.value=CONV.col;aiOptLbl()};e.target.value=CONV.bookId?"book:"+CONV.bookId:CONV.col;return}if(v==="pick"){e.target.value=CONV.bookId?"book:"+CONV.bookId:CONV.col;return pickBook()}if(v.startsWith("book:")){CONV.bookId=v.slice(5);CONV.col=""}else{CONV.bookId="";CONV.col=v}};
 $("#astop").onclick=()=>ASKCTL&&ASKCTL.abort();if(sh)window.scrollTo(0,0);else if(!fresh)$("#msgs").lastElementChild&&window.scrollTo(0,document.body.scrollHeight)}
function pickBook(){const all=lib.books.filter(b=>!b.demo&&!isArt(b)).sort((x,y)=>x.title.localeCompare(y.title,"ar"));
 openSheet("اختر كتابًا",`<input id="pbq" type="search" placeholder="ابحث بالعنوان أو المؤلف"><div id="pbl" class="pbl"></div>`,()=>{const draw=()=>{const w=norm($("#pbq").value).split(/\s+/).filter(Boolean);$("#pbl").innerHTML=all.filter(b=>w.every(k=>norm(b.title+" "+A(b.authorId).name).includes(k))).slice(0,60).map(b=>`<button data-act="aipick" data-id="${b.id}"><b>${esc(b.title)}</b><span>${esc(A(b.authorId).name)}</span></button>`).join("")||'<p class="mut">لا نتائج.</p>'};$("#pbq").oninput=draw;draw()})}
function setBookScope(id){const b=B(id);if(!b)return;CONV.bookId=id;CONV.col="";const s=$("#ac");if(!s)return;let o=s.querySelector('option[value^="book:"]');if(!o){o=document.createElement("option");s.insertBefore(o,s.lastElementChild)}o.value="book:"+id;o.textContent=(isArt(b)?"هذا المقال":"الكتاب")+": "+b.title;s.value=o.value;aiOptLbl()}
/* زر الخيارات يذكر ما غُيّر عن الأصل، فلا يخفى على السائل ما يعمل به المساعد */
function aiOptLbl(){const b=$(".axtog");if(!b)return;const f=b.closest("form"),on=[["#am","ask"],["#ac",""],["[data-o=form]","generated"],["[data-o=src]","auto"]].map(([q,d])=>{const s=f.querySelector(q);return s&&s.value!==d&&s.selectedOptions[0]?s.selectedOptions[0].textContent:""}).filter(Boolean);
 b.classList.toggle("on",!!on.length);b.querySelector("span").textContent=on.join("، ")||"خيارات الإجابة"}
function aiOptOpen(on){const b=$(".axtog"),p=$("#axpanel");if(!b||!p)return;p.hidden=!on;b.setAttribute("aria-expanded",!!on)}
document.addEventListener("click",e=>{const p=$("#axpanel");if(p&&!p.hidden&&document.contains(e.target)&&!e.target.closest("#axpanel,.axtog,dialog,.sheet"))aiOptOpen(false)});
document.addEventListener("keydown",e=>{const p=$("#axpanel");if(e.key==="Escape"&&p&&!p.hidden){aiOptOpen(false);$(".axtog").focus()}});
function aiSplit(t){const m=/\n#{1,4}\s*للمتابعة\s*\n([\s\S]*)$/.exec(t||"");if(!m)return{body:t,follow:[]};return{body:t.slice(0,m.index),follow:m[1].split("\n").map(l=>l.replace(/^\s*[-*•\d.)]+\s*/,"").trim()).filter(l=>l.length>3).slice(0,4)}}
function addMsg(m){const d=document.createElement("div");d.className="msg "+(m.role==="user"?"u":"a");
 if(m.role==="user")d.textContent=m.display||m.content;else fillAnswer(d,m);
 const box=$("#msgs");box.appendChild(d);return d}
function fillAnswer(d,m){const {body,follow}=aiSplit(m.content);d.classList.add("aimd");d.innerHTML=(m.expert&&m.expert.name?(isAdmin()?`<a class="xpb" href="#/experts/${esc(m.expert.id)}" title="الخبير الذي أجاب (سجل الخبراء)">أجاب: ${esc(m.expert.name)}</a>`:`<span class="xpb">أجاب: ${esc(m.expert.name)}</span>`):"")+md(body)+(m.searches&&m.searches.length?`<details class="srch"><summary>بحث في المكتبة ${toAr(m.searches.length)} مرة</summary>${m.searches.map(s=>`<span>${esc(s)}</span>`).join("")}</details>`:"")+(follow.length?`<div class="aifollow">${follow.map(f=>`<button data-act="aifollow">${esc(f)}</button>`).join("")}</div>`:"");
 const bar=document.createElement("div");bar.className="mact";const c=document.createElement("button");c.className="btn s";c.textContent="نسخ";
 c.onclick=async()=>{try{await navigator.clipboard.writeText(body.replace(/\[\[([^\]\s]+?):(\d+)\]\]/g,(x,id,p)=>{const b=B(id);return b?`(${b.title}${PL(b,+p-1)?"، "+PL(b,+p-1):""})`:""})+"\n— "+SITENAME);c.textContent="تم النسخ"}catch(e){}};
 const q=document.createElement("button");q.className="btn s";q.textContent="صمّم الاقتباس";q.onclick=()=>{const t=plain(body.replace(/\[\[[^\]]+\]\]/g,"").replace(/^#+\s*/gm,"").replace(/\*\*/g,"")).trim();pendingQ={t:t.length>600?t.slice(0,600)+"…":t,src:"المساعد العلمي — "+SITENAME};location.hash="#/qabasat"};
 if(typeof ASKSH!=="undefined"&&m.content.length>30)bar.append(ASKSH.button(m));bar.append(c);if(typeof ASKL!=="undefined")bar.append(ASKL.bar(m));const mr=document.createElement("details");mr.className="mmore";mr.innerHTML='<summary class="btn s">المزيد</summary><div></div>';mr.lastElementChild.append(q);bar.append(mr);d.appendChild(bar)}
async function askSubmit(f){const ta=f.querySelector("[name=m]"),text=ta.value.trim();if(!text||ASKCTL)return;
 if(!Auth.user)return needLogin("المساعد العلمي متاح لأعضاء المكتبة مجانًا. أنشئ حسابك أو سجّل الدخول، ثم اسأل ما شئت.");
 ["aihub","aisvcw"].forEach(id=>{const e=$("#"+id);if(e)e.hidden=true});const w=$(".aiwrap");if(w)w.classList.remove("fresh");const hd=$("#askhead");if(hd)hd.hidden=false;aiOptOpen(false);
 let content=text;if(CONV.ctx&&!CONV.messages.length){try{const b=await loadBook(CONV.ctx.b),i=CONV.ctx.p-1;content+=`\n\nالنص المطلوب (المرجع [[${b.id}:${i+1}]] — ${b.title}${PL(b,i)?"، "+PL(b,i):""}):\n«${plain(b.pages[i]).slice(0,6000)}»`}catch(e){}}
 const um={role:"user",content,display:text};CONV.messages.push(um);addMsg(um);ta.value="";ta.style.height="";if(!CONV.title)CONV.title=text.slice(0,70);
 const out=addMsg({role:"assistant",content:""});out.innerHTML=`<div class="think"><span class="dots"><i></i><i></i><i></i></span><span class="tl">${AISTEPS[0]}</span></div>`;out.scrollIntoView({behavior:"smooth",block:"center"});
 const st=$("#ast"),stop=$("#astop"),send=$("#asend");ASKCTL=new AbortController();stop.hidden=false;send.hidden=true;st.textContent="";
 let k=0,live=false;const tick=setInterval(()=>{const tl=out.querySelector(".tl");if(tl&&k<AISTEPS.length-1)tl.textContent=AISTEPS[++k]},4000);
 const status=t=>{const tl=out.querySelector(".tl");if(tl)tl.textContent=t;else st.textContent=t};
 const turns=CONV.messages.slice(-10).map(m=>({role:m.role,content:m.content}));while(turns.length&&turns[0].role!=="user")turns.shift();
 const o={turns,mode:CONV.mode,col:CONV.col,bookId:CONV.bookId,signal:ASKCTL.signal,onStatus:status,
  onText:t=>{if(!t.trim())return;live=true;clearInterval(tick);st.textContent="";out.classList.add("aimd");out.innerHTML=md(aiSplit(t).body)+'<span class="caret"></span>'}};
 try{const ans=await AI.ask(o);const am={role:"assistant",content:ans||"لم تصل إجابة، أعد المحاولة.",searches:o.searches||[]};if(o.meta&&o.meta.expert)am.expert=o.meta.expert;if(o.meta&&o.meta.rq)am.rq=o.meta.rq;if(o.sign&&ans){const i=ans.indexOf(o.sign.a);if(i>=0)am.sv={s:o.sign.s,i,n:o.sign.a.length}/* ختم الجواب وموضعه من النص، لرابط المشاركة */}if(ans&&typeof ASKL!=="undefined")ASKL.log(am,text,o);CONV.messages.push(am);out.classList.add("done");fillAnswer(out,am);await Chats.save(CONV)}
 catch(e){const part=e&&e.text;if(part){const am={role:"assistant",content:part+"\n\n(انقطعت الإجابة)"};CONV.messages.push(am);fillAnswer(out,am)}
  else if(e&&e.code==="cancelled")out.innerHTML='<span class="mut">أُوقفت الإجابة.</span>';
  else out.innerHTML=`<span class="mut">${esc((e&&(AIERR[e.code]||e.message))||"تعذرت الإجابة، حاول مرة أخرى.")}</span>`}
 finally{clearInterval(tick);ASKCTL=null;stop.hidden=true;send.hidden=false;st.textContent=""}}

/* ---------- إدارة البنية: أسماء الأقسام والتقسيم الموضوعي والمؤلفون وبيانات الكتب ---------- */
function authorEditDlg(id){const a=A(id);if(!GH.on)return alert("سجّل الدخول بحساب الإدارة أولًا.");
 const tj=(typeof TJ!=="undefined"&&TJ.items&&TJ.items[id])||null,secs2txt=ss=>(ss||[]).map(s=>s[0]+"\n"+s[1]).join("\n===\n"),txt2secs=t=>t.split(/\n===\n/).map(x=>{const L=x.split("\n");return[String(L[0]||"").trim(),L.slice(1).join("\n").trim()]}).filter(x=>x[0]&&x[1]);
 openDlg(`<h3>تعديل بيانات المؤلف</h3><label>الاسم</label><input id="aen" value="${esc(a.name)}"><label>النبذة التعريفية (تظهر في صدر صفحة المؤلف وفي ترجمته)</label><textarea id="aeb" rows="5">${esc(a.bio||"")}</textarea>${tj?`<label>الترجمة المفصلة — لكل قسم: العنوان في سطر ثم النص، وافصل الأقسام بسطر ===</label><textarea id="aetj" rows="9">${esc(secs2txt(tj.sections))}</textarea>`:""}<label>سنة الوفاة (اتركها فارغة للحي أو غير المعروف)</label><input id="aed" value="${esc(a.died||"")}" inputmode="numeric"><p class="mut">يُثبَّت التصحيح اليدوي (pin) فلا تكتب فوقه المعالجة الآلية لاحقًا.</p><div class="row" style="margin-top:10px"><button class="btn p" id="aesave">حفظ</button></div><p id="aest" class="mut"></p>`);
 $("#aesave").onclick=async()=>{const nm=$("#aen").value.trim(),bio=$("#aeb").value.trim(),died=$("#aed").value.trim(),tjtxt=tj?$("#aetj").value:"";if(!nm)return $("#aest").textContent="الاسم مطلوب";$("#aest").textContent="جارٍ الحفظ…";
  const apply=x=>{const y=x.authors.find(q=>q.id===id);if(!y)throw new Error("المؤلف غير موجود في الفهرس المنشور.");if(y.name!==nm){y.aliases=[...new Set([...(y.aliases||[]),y.name])].filter(n=>n!==nm);y.name=nm}y.bio=bio;y.pin=true;if(died)y.died=/^\d+$/.test(died)?+died:died;else y.died=null;x.version=Date.now();return x};
  try{await GH.editJSON("data/catalog.json",apply,"تعديل بيانات المؤلف: "+nm,true);if(tj)await GH.editJSON("data/tarajim.json",o=>{const e=o.items[id]=o.items[id]||{};e.brief=bio;e.sections=txt2secs(tjtxt);e.pin=true;return o},"تصحيح ترجمة المؤلف يدويًا: "+nm,true);try{apply(CAT)}catch(e){}if(tj&&typeof TJ!=="undefined"&&TJ.items&&TJ.items[id]){TJ.items[id].brief=bio;TJ.items[id].sections=txt2secs(tjtxt);TJ.items[id].pin=true}merge();dlg().close();toast("حُفظت البيانات، وتظهر للجميع خلال دقيقة.");route()}catch(e){$("#aest").textContent="تعذّر: "+(e.message||e)}}}
function photoDlg(id){const a=A(id);if(!GH.on)return alert("سجّل الدخول بحساب الإدارة أولًا.");
 openDlg(`<h3>صورة ${esc(a.name)}</h3><p class="mut">اختر صورة من معرض الصور أو التقط صورة، ثم حرّكها بإصبعك وكبّرها حتى يكون الوجه في وسط الدائرة.</p>
 <label class="btn p nf" style="display:inline-block;cursor:pointer">اختيار صورة<input type="file" id="phf" accept="image/*" hidden></label>
 <div class="phbox" id="phbox" hidden><canvas id="phc" width="320" height="320"></canvas><label for="phz">التكبير</label><input type="range" id="phz" min="1" max="4" step="0.01" value="1"></div>
 <div class="row" style="margin-top:10px"><button class="btn p" id="phsave" disabled>حفظ الصورة</button>${a.photo?'<button class="btn danger" id="phdel">إزالة الصورة</button>':""}</div><p id="phst" class="mut"></p>`);
 let img=null,z=1,ox=0,oy=0;const c=$("#phc"),g=c.getContext("2d"),S=320;
 const draw=()=>{if(!img)return;const base=Math.max(S/img.width,S/img.height)*z,w=img.width*base,h=img.height*base;ox=Math.min(0,Math.max(S-w,ox));oy=Math.min(0,Math.max(S-h,oy));g.clearRect(0,0,S,S);g.drawImage(img,ox,oy,w,h)};
 $("#phf").onchange=e=>{const f=e.target.files[0];if(!f)return;const i=new Image();i.onload=()=>{img=i;z=1;const base=Math.max(S/i.width,S/i.height);ox=(S-i.width*base)/2;oy=(S-i.height*base)/2;$("#phbox").hidden=false;$("#phz").value=1;$("#phsave").disabled=false;draw()};i.src=URL.createObjectURL(f)};
 $("#phz").oninput=e=>{const nz=+e.target.value,cx=S/2,cy=S/2;ox=cx-(cx-ox)*nz/z;oy=cy-(cy-oy)*nz/z;z=nz;draw()};
 let drag=null;c.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,ox,oy};c.setPointerCapture(e.pointerId)};c.onpointermove=e=>{if(!drag)return;const k=S/c.getBoundingClientRect().width;ox=drag.ox+(e.clientX-drag.x)*k;oy=drag.oy+(e.clientY-drag.y)*k;draw()};c.onpointerup=()=>{drag=null};
 const save=async photo=>{const st=$("#phst");st.textContent="جارٍ الحفظ…";
  const apply=x=>{const y=x.authors.find(q=>q.id===id);if(!y)throw new Error("المؤلف غير موجود في الفهرس المنشور.");if(photo)y.photo=photo;else delete y.photo;x.version=Date.now();return x};
  await GH.editJSON("data/catalog.json",apply,(photo?"صورة المؤلف: ":"إزالة صورة المؤلف: ")+a.name,true);try{await GH.editJSON("data/author-photos.json",o=>{o=o||{};if(photo)o[id]=photo;else delete o[id];return o},"صور المؤلفين الحديثة: "+a.name,true)}catch(e){}try{apply(CAT)}catch(e){}merge();dlg().close();toast("حُفظت الصورة، وتظهر للجميع خلال دقيقة.");route()};
 $("#phsave").onclick=async()=>{const b=$("#phsave");b.disabled=true;const st=$("#phst");let done=0;const prog=t=>{const p=[10,55,85][Math.min(done,2)]||10;st.innerHTML=esc(t)+` <progress value="${p}" max="100" style="width:110px;vertical-align:middle;margin-inline-start:6px"></progress>`};try{
  prog("جارٍ تجهيز الصورة…");const blob=await new Promise(ok=>c.toBlob(ok,"image/jpeg",.86)),bytes=new Uint8Array(await blob.arrayBuffer()),path="assets/authors/"+id+".jpg",photo=path+"?v="+Date.now().toString(36);
  const apply=x=>{const y=x.authors.find(q=>q.id===id);if(!y)throw new Error("المؤلف غير موجود في الفهرس المنشور.");y.photo=photo;x.version=Date.now();return x};
  prog("جارٍ رفع الصورة وتحديث الفهرس معًا…");
  /* الصورة أولًا ثم الفهرس، حتى لا يشير الفهرس إلى صورة لم تُرفع (صيانة ١٨ ديسمبر) */
  await GH.put(path,bytes,"صورة المؤلف: "+a.name);done++;prog("رُفعت الصورة، جارٍ تحديث الفهرس…");
  await Promise.all([GH.editJSON("data/catalog.json",apply,"صورة المؤلف: "+a.name,true).then(()=>{done++;prog("حُدّث الفهرس، جارٍ إتمام الحفظ…")}),
   GH.editJSON("data/author-photos.json",o=>{o=o||{};o[id]=photo;return o},"صور المؤلفين الحديثة: "+a.name,true).catch(()=>{})]);done=3;st.textContent="✓ حُفظت";
  try{apply(CAT)}catch(e){}merge();dlg().close();toast("حُفظت الصورة، وتظهر للجميع خلال دقيقة.");route();
  try{const u=URL.createObjectURL(blob);[CAT.authors,lib.authors].forEach(L=>{const y=(L||[]).find(q=>q.id===id);if(y)y.photo=u});route()}catch(e){}}catch(e){st.textContent=e.message;b.disabled=false}};
 if($("#phdel"))$("#phdel").onclick=async()=>{if(confirm("إزالة صورة "+a.name+" من الموقع؟"))try{await save("")}catch(e){$("#phst").textContent=e.message}}}
/* دفتر البحث: تصدير المختارات والتعليقات الخاصة بحثًا موثقًا (حواشٍ بالمصادر وثبت مراجع) */
async function nbExport(f){const l=(await Mine.allNotes()).map(n=>n.kind==="pg"?Object.assign({},n,{quote:"(مفكرة الصفحة)"}):n);if(!l.length)return toast("لا توجد تعليقات بعد.");const g={};l.forEach(n=>(g[n.book_id]=g[n.book_id]||[]).push(n));
 const books=Object.keys(g).map(id=>{const b=B(id)||{},au=A(b.authorId).name||"";return{id,b,au,title:g[id][0].title||b.setTitle||b.title||id,ns:g[id].sort((x,y)=>x.page-y.page)}});
 const ref=(k,n)=>{const lb=k.b.pages?PL(k.b,n.page-1):"";return`${k.au?k.au+"، ":""}${k.title}، ${lb||"ص "+n.page}`};
 const today=new Date().toLocaleDateString("ar-EG",{year:"numeric",month:"long",day:"numeric"}),who=(Auth.user&&Auth.user.name)||"";let fn=0;
 if(f==="txt"){const t=`دفتر البحث${who?" — "+who:""}\n${today}\n\n`+books.map(k=>`■ ${k.title}${k.au?" — "+k.au:""}\n\n`+k.ns.map(n=>`«${expTash(n.quote)}»\n[${ref(k,n)}]${n.note?"\nتعليق: "+n.note:""}`).join("\n\n")).join("\n\n————\n\n")+`\n\nالمراجع:\n`+books.map((k,i)=>`${i+1}. ${k.au?k.au+"، ":""}${k.title}.`).join("\n")+`\n\n${SITENAME}`;return dl("دفتر-البحث.txt",t,"text/plain")}
 const body=books.map(k=>`<h2>${esc(k.title)}${k.au?` — <span style="font-weight:normal">${esc(k.au)}</span>`:""}</h2>`+k.ns.map(n=>{fn++;return`<p class="q">«${esc(expTash(n.quote))}»<sup>(${fn})</sup></p>${n.note?`<p class="n"><b>تعليق:</b> ${esc(n.note)}</p>`:""}`}).join("")).join("");
 let k2=0;const notes=books.map(k=>k.ns.map(n=>`<p class="fn">(${++k2}) ${esc(ref(k,n))}.</p>`).join("")).join("");
 const html=`<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>دفتر البحث</title><style>body{font-family:"Traditional Arabic","Amiri",serif;direction:rtl;font-size:16pt;line-height:1.8}h1{text-align:center}h2{font-size:17pt;color:#0f5c4d;border-bottom:1px solid #ccc}.q{text-align:justify}.n{color:#444;font-size:14pt}.fn{font-size:12pt;margin:2px 0}.meta{text-align:center;color:#666}</style></head><body dir="rtl"><h1>دفتر البحث</h1><p class="meta">${esc(who)}${who?" — ":""}${esc(today)}</p>${body}<hr><h2>الحواشي</h2>${notes}<h2>المراجع</h2>${books.map((k,i)=>`<p>${i+1}. ${esc(k.au?k.au+"، ":"")}${esc(k.title)}.</p>`).join("")}<p class="meta">${esc(SITENAME)}</p></body></html>`;
 dl("دفتر-البحث.doc",html,"application/msword")}

/* تعديل مؤلف الكتاب: من صفحة الكتاب ومن لوحة الإدارة، بسجل تراجع في data/author-log.json (لا حذف) */
function authOpts(v){return [...lib.authors].sort((x,y)=>x.name.localeCompare(y.name,"ar")).map(x=>`<option value="${x.id}"${x.id===v?" selected":""}>${esc(x.name)}</option>`).join("")}
function authDlg(id){const b=B(id);if(!b)return;if(!GH.on)return alert("فعّل الإدارة المباشرة أولًا من صفحة الإدارة.");
 openDlg(`<h3>تعديل المؤلف</h3><p class="mut">${esc(b.setTitle||b.title)}${b.set?" (يشمل كل مجلدات العمل)":""}</p><label>ابحث عن مؤلف</label><input id="aqf" type="search" placeholder="اكتب جزءًا من الاسم"><label>المؤلف</label><select id="aqs" size="6" style="width:100%">${authOpts(b.authorId)}</select><div class="row" style="margin-top:8px"><button class="btn" id="aqok">حفظ</button><button class="btn s nf" data-act="closeSheet" onclick="dlg().close()">إلغاء</button></div><p id="aqst" class="mut"></p>`);
 const s=$("#aqs"),all=[...s.options].map(o=>[o.value,o.textContent]);
 $("#aqf").oninput=e=>{const w=norm(e.target.value);s.innerHTML=all.filter(x=>!w||norm(x[1]).includes(w)).map(x=>`<option value="${x[0]}"${x[0]===b.authorId?" selected":""}>${esc(x[1])}</option>`).join("")};
 $("#aqok").onclick=async()=>{const nid=s.value;if(!nid)return;const st=$("#aqst");st.textContent="جارٍ الحفظ…";try{await setBookAuthor(id,nid);dlg().close();toast("حُفظ المؤلف، ويظهر للجميع خلال دقيقة.");route()}catch(e){st.textContent=e.message||e}}}
async function setBookAuthor(id,nid){const b=B(id);if(!b)throw new Error("الكتاب غير موجود");const ids=b.set?lib.books.filter(x=>x.set===b.set).map(x=>x.id):[id],old={};
 const apply=c=>{let n=0;c.books.forEach(x=>{if(!ids.includes(x.id))return;n++;old[x.id]=x.authorId||"";x.authorId=nid});if(!n)throw new Error("الكتاب غير موجود في الفهرس المنشور.");c.version=Date.now();return c};
 await GH.editJSON("data/catalog.json",apply,"تعديل مؤلف كتاب: "+(b.setTitle||b.title),true);apply(CAT);merge();
 try{await GH.editJSON("data/author-log.json",o=>{o=o||{items:[]};o.items=o.items||[];Object.keys(old).forEach(k=>o.items.push({b:k,from:old[k],to:nid,at:new Date().toISOString()}));return o},"سجل تعديل المؤلف: "+(b.setTitle||b.title))}catch(e){}}
function bauthDraw(q){const el=$("#bauth");if(!el)return;const w=norm(q||"").split(/\s+/).filter(Boolean),seen=new Set();
 const rows=lib.books.filter(b=>!isArt(b)).filter(b=>{const k=b.set||b.id;if(seen.has(k))return false;seen.add(k);return !w.length||w.every(t=>norm((b.setTitle||b.title)+" "+(A(b.authorId).name||"")).includes(t))}).slice(0,80);
 el.innerHTML=`<input id="bauq" type="search" placeholder="ابحث بعنوان الكتاب أو باسم المؤلف" value="${esc(q||"")}"><p class="mut">يظهر أول ٨٠ نتيجة. التعديل يشمل كل مجلدات العمل ويُسجَّل للتراجع في data/author-log.json.</p>${rows.map(b=>`<div class="bk"><b>${esc(b.setTitle||b.title)}${b.hidden?" (مخفي)":""}</b><span>${esc(A(b.authorId).name||"بلا مؤلف")}</span><button class="btn s nf" data-act="authq" data-id="${b.id}">تعديل المؤلف</button></div>`).join("")||'<p class="note">لا نتائج.</p>'}`;
 const i=$("#bauq");i.oninput=()=>{clearTimeout(window._bq);window._bq=setTimeout(()=>{bauthDraw(i.value);const n=$("#bauq");n.focus();n.setSelectionRange(n.value.length,n.value.length)},250)}}
/* بيانات الكتاب من القارئ */
function metaDlg(){const c=cur();if(!c)return;closeSheet();const b=c.b;if(isArt(b)&&b.f)return alert("تعديل بيانات المقالات المستوردة يأتي لاحقًا؛ يمكنك تعديل نصها من «تعديل النص».");
 const tags=b.tags||[],o=(arr,v)=>arr.map(x=>`<option value="${x.id}"${x.id===v?" selected":""}>${esc(x.name)}</option>`).join("");
 openDlg(`<h3>بيانات الكتاب</h3>${needGH()}<form data-form="bookmeta" data-id="${b.id}"><label>العنوان</label><input name="title" value="${esc(b.set?b.setTitle||b.title:b.title)}">
 <div class="row"><div><label>المؤلف</label><select name="aid">${o([...lib.authors].sort((x,y)=>x.name.localeCompare(y.name,"ar")),b.authorId)}</select></div><div><label>القسم</label><select name="col"><option value="dawah"${bc(b)==="dawah"?" selected":""}>${esc(COL.dawah)}</option><option value="turath"${bc(b)==="turath"?" selected":""}>${esc(COL.turath)}</option></select></div><div><label>الموضوع</label><select name="tid">${o(lib.topics.filter(t=>t.for!=="articles"),b.topicId)}</select></div></div>
 <label>بيانات الطبعة أو المصدر</label><input name="source" value="${esc(b.source||"")}">
 <fieldset class="secs"><legend>يظهر أيضًا في</legend><label class="inl"><input type="checkbox" name="tafrigh" value="1"${isTranscript(b)?" checked":""}> التفريغات</label>${FURQAN.map(([n])=>`<label class="inl"><input type="checkbox" name="furqan" value="${esc(n)}"${tags.includes("furqan:"+n)?" checked":""}> قضايا الفرقان: ${esc(n)}</label>`).join("")}</fieldset>
 ${b.set?`<p class="mut">يُطبَّق التعديل على مجلدات الكتاب كلها (${toAr(b.vols)}).</p>`:""}
 <div class="row" style="margin-top:8px"><button class="btn p nf">حفظ</button>${(b.pdfLocal||b.pdf)&&/^pdf\//.test(b.pdfLocal||b.pdf)?`<button type="button" class="btn nf" data-act="reocr" data-id="${b.id}">إعادة تحويل النص بالذكاء الاصطناعي</button>`:""}<button type="button" class="btn nf danger" data-act="bookdel" data-id="${b.id}">حذف الكتاب من المكتبة</button></div><p id="bmst" class="mut"></p></form>`)}
async function reocr(id){const b=B(id),st=$("#bmst");if(!GH.on){st.textContent="فعّل الإدارة المباشرة أولًا.";return}
 if(!confirm("إعادة تحويل «"+b.title+"» من نسخته المصورة بالذكاء الاصطناعي؟ يُستبدل النص الحالي (وتضيع التصحيحات اليدوية عليه)."))return;
 try{st.textContent="جارٍ الطلب…";await GH.put("ocr-inbox/"+id+".redo","","طلب إعادة تحويل: "+b.title);st.textContent="✓ بدأ التحويل على خوادم GitHub، ويظهر النص الجديد بعد انتهائه (نحو 3 دقائق لكل 10 صفحات)."}catch(e){st.textContent=e.message}}
async function saveBookMeta(f){const st=$("#bmst"),fd=new FormData(f),id=f.dataset.id,b=B(id);if(!GH.on){st.textContent="فعّل الإدارة المباشرة أولًا من صفحة الإدارة.";return}
 const tags=(b.tags||[]).filter(t=>t!=="tafrigh"&&!t.startsWith("furqan:"));if(fd.get("tafrigh"))tags.push("tafrigh");fd.getAll("furqan").forEach(n=>tags.push("furqan:"+n));
 const title=String(fd.get("title")).trim(),up={authorId:fd.get("aid"),col:fd.get("col"),topicId:fd.get("tid"),source:String(fd.get("source")||"").trim(),tags};
 const ids=b.set?lib.books.filter(x=>x.set===b.set).map(x=>x.id):[id];st.textContent="جارٍ الحفظ…";
 const apply=c=>{let n=0;c.books.forEach(x=>{if(!ids.includes(x.id))return;n++;Object.assign(x,up);if(!x.tags.length)delete x.tags;if(!fd.get("tafrigh")&&/تفريغ|دروس صوتية/.test(up.source))x.notf=1;else delete x.notf;if(x.set){x.setTitle=title;x.title=title+" — ج "+x.vol}else x.title=title});if(!n)throw new Error("الكتاب غير موجود في الفهرس المنشور.");c.version=Date.now();return c};
 try{await GH.editJSON("data/catalog.json",apply,"تعديل بيانات كتاب: "+title,true);apply(CAT);merge();dlg().close();toast("حُفظت بيانات الكتاب، وتظهر للجميع خلال دقيقة.");route()}catch(e){st.textContent=e.message}}
async function deleteBook(id){const b=B(id);if(!b||!GH.on)return alert("فعّل الإدارة المباشرة أولًا.");
 const ids=b.set?lib.books.filter(x=>x.set===b.set).map(x=>x.id):[id];if(!confirm(`حذف «${b.setTitle||b.title}»${ids.length>1?" بمجلداته ("+toAr(ids.length)+")":""} من المكتبة؟ يُحذف من الفهرس فيختفي من الموقع.`))return;
 const apply=c=>{c.books=c.books.filter(x=>!ids.includes(x.id));c.version=Date.now();return c};
 try{await GH.editJSON("data/catalog.json",apply,"حذف كتاب: "+(b.setTitle||b.title),true);apply(CAT);merge();dlg().close();renderTicker();toast("حُذف الكتاب.");location.hash="#/library?c="+bc(b)}catch(e){alert(e.message)}}

/* ---------- الإدارة ---------- */

function ghBox(){return GH.proxied?`<div class="ghbox on"><b>✓ الإدارة المباشرة مفعّلة بحسابك</b><p>أنت مسجّل بحساب الإدارة، فكل ما تضيفه أو تعدّله يُحفظ في المكتبة مباشرة ويظهر للجميع خلال دقيقة، دون مفتاح على هذا الجهاز.</p></div>`:GH.on?`<div class="ghbox on"><b>✓ وضع الإدارة المباشرة مفعّل</b><p>كل ما تضيفه أو تصححه يُحفظ في المكتبة مباشرة، ويظهر للجميع خلال دقيقة تقريبًا.</p><button class="btn s" data-act="ghout">خروج من هذا الجهاز</button></div>`
 :`<div class="ghbox"><b>الإدارة المباشرة</b><p>أدخل مفتاح المشرف ليُحفظ ما تضيفه وتصححه في المكتبة مباشرة ويظهر للجميع. وبدونه تُحفظ الإضافات على هذا الجهاز وتُنشر بـ«ملف التحديث».</p>
 <form data-form="ghlogin" class="stepper"><input name="t" type="password" placeholder="مفتاح المشرف (github_pat_…)" dir="ltr" autocomplete="off" required><button class="btn p">دخول</button></form><p id="gherr" class="mut" role="alert"></p>
 <details><summary>كيف أحصل على مفتاح المشرف؟ (مرة واحدة)</summary><ol>
 <li>ادخل github.com بحساب <b>dawah-library</b>، ثم: صورة الحساب ← Settings ← Developer settings ← Personal access tokens ← <b>Fine-grained tokens</b> ← <b>Generate new token</b>.</li>
 <li>الاسم: «مشرف المكتبة»، والمدة: سنة.</li><li>Repository access: <b>Only select repositories</b> ← <b>sdsl-library</b>.</li>
 <li>Permissions ← Repository permissions ← <b>Contents: Read and write</b>.</li><li>Generate token، ثم انسخه والصقه هنا. يُحفظ على هذا الجهاز فقط، ولكل مشرف أن ينشئ مفتاحه.</li></ol></details></div>`}
async function ghLogin(f){const t=String(new FormData(f).get("t")).trim(),err=$("#gherr");err.textContent="جارٍ التحقق…";GH.token=t;
 try{await GH.verify();toast("تم الدخول. الإدارة المباشرة مفعّلة على هذا الجهاز.");S.admin=true;saveS();route()}catch(e){GH.token="";err.textContent=e.message}}
// يرفع ملف PDF واحدًا إلى صندوق التحويل مع إعداداته (cfg): مخزن الموقع أولًا، وإلا أجزاء في المستودع. يستعمله رفع الكتب المصورة ورفع المجلدات
async function pdfUpload(file,base,cfg,say,dir){dir=dir||"ocr-inbox";say=say||(()=>{});
   await GH.put(dir+"/"+base+".json",JSON.stringify(cfg,null,1),"إعدادات كتاب مصور: "+cfg.title);
   // الأسرع: رفع الملف كاملًا إلى مخزن الموقع (Supabase Storage) دفعة واحدة، ثم رابط تنزيل مؤقت يأخذه التحويل
   let viaStore=false;if(GH.proxied&&Cloud.on()&&file.size<=50*1048576){try{say(`جارٍ رفع ${cfg.title} (${toAr(Math.round(file.size/1048576))} ميجابايت)…`);
    const S_=Auth.sb.storage.from("inbox"),{error:ue}=await S_.upload(base+".pdf",file,{contentType:"application/pdf",upsert:true});if(ue)throw ue;
    // لا يُحفظ رابط موقَّع في المستودع العام: يُحفظ اسم الملف فقط، ويطلب التحويل رابطًا مؤقتًا من الخادم
    await GH.put(dir+"/"+base+".store",base+".pdf","ملف كتاب مصور: "+cfg.title,null);await GH.put(dir+"/"+base+".ready","0","اكتمل رفع: "+cfg.title,null);viaStore=true}catch(e){console.warn("storage upload",e)}}
   if(viaStore)return "store";
   if(dir!=="ocr-inbox")throw new Error("تحضير النص يرفع عبر صندوق الموقع الخاص فقط (الملف حتى 50 ميجابايت وبحساب الإدارة). تعذر الرفع، أعد المحاولة.");
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(GH.proxied){const CH=2500000,n=Math.ceil(bytes.length/CH);for(let k=0;k<n;k++){say(`جارٍ رفع ${cfg.title}: الجزء ${toAr(k+1)} من ${toAr(n)}…`);await GH.put(dir+"/"+base+".pdf.part"+String(k+1).padStart(3,"0"),bytes.subarray(k*CH,(k+1)*CH),"رفع كتاب مصور (جزء "+(k+1)+"): "+cfg.title,null)}
    await GH.put(dir+"/"+base+".ready",String(n),"اكتمل رفع: "+cfg.title,null)}
   else await GH.put(dir+"/"+base+".pdf",bytes,"رفع كتاب مصور: "+cfg.title);
   return "repo"}
function cfg_dual_msg(fd){const t=fd.get("txtfile");return t&&t.size?"رُفع النص مع المصورة ككتاب واحد: يُنشأ خلال دقائق بلا تعرّف ضوئي، ثم يُدقَّق النص آليًا على صور الصفحات.":""}
async function ghDrive(f,fd,link){const st=$("#pdfst"),btn=f.querySelector("button");const setK="s"+Date.now().toString(36);
 if(!/^https:\/\/(drive|docs)\.google\.com\//i.test(link)){st.textContent="الرابط ليس من Google Drive. الصق رابط مشاركة الملف (drive.google.com/file/d/…).";return}
 if(/\/folders\//.test(link)){st.textContent="هذا رابط مجلد. الصق رابط ملف PDF واحد.";return}
 const title=String(fd.get("title")||"").trim();if(!title){st.textContent="اكتب عنوان الكتاب في خانة العنوان أعلاه (مطلوب مع رابط Drive).";return}
 if(!(GH.on&&Cloud.on()&&Auth.sb)){st.textContent="رابط Drive يحتاج تسجيل الدخول بحساب المشرف مع تفعيل الإدارة المباشرة.";return}
 btn.disabled=true;try{
  const tags=talaTags(fd);if(fd.get("tafrigh"))tags.push("tafrigh");if(fd.get("dwh"))tags.push("dawah-hist","dawah-intro");else if(fd.get("dwi"))tags.push("dawah-intro");fd.getAll("furqan").forEach(n=>tags.push("furqan:"+n));
  let au=String(fd.get("author")||"");if(au==="__new")au=String(fd.get("authornew")||"").trim();else if(au)au=A(au).name;
  const base="dv"+Date.now().toString(36),cfg={title,author:au||undefined,topic:fd.get("tid"),col:fd.get("col"),offset:+fd.get("off")||0,ocr:true};if(tags.length)cfg.tags=tags;
  {const ck=contKey(fd),v0=+fd.get("vol")||0;volCfg(cfg,fd,0,ck,v0,0,1,setK);if(ck){cfg.cont=ck;if(v0)cfg.vol=v0}}
  st.textContent="جارٍ تسجيل الطلب…";
  // الرابط يُحفظ في الصندوق الخاص لا في المستودع العام (الملف قد يكون خاصًا بالأعضاء)
  const{error:ue}=await Auth.sb.storage.from("inbox").upload(base+".drive.txt",new Blob([link],{type:"text/plain"}),{contentType:"text/plain",upsert:true});if(ue)throw ue;
  await GH.put("drive-inbox/"+base+".json",JSON.stringify(cfg,null,1),"إعدادات كتاب من رابط Drive: "+title);
  await GH.put("drive-inbox/"+base+".ready","1","طلب جلب من Drive: "+title,null);
  st.innerHTML="✓ سُجّل الطلب: «"+esc(title)+"». يجلب الموقع الملف من Drive على خوادم GitHub، ثم يضيفه <b>مخفيًا</b> في مكانه ويبدأ تحويله إلى نص (قد يستغرق من دقائق إلى ساعة بحسب الحجم). إن لم يكن الرابط مشاركًا لأي شخص لديه الرابط فستصلك رسالة على تليجرام بالسبب.";f.reset()}
 catch(e){st.textContent=e.message||String(e)}finally{btn.disabled=false}}
function volCfg(cfg,fd,i,ck,v0,vf,nf,setK){/* رقم المجلد وعدد المجلدات كحقول منظمة: بلا كتاب أصل يُنشأ «عمل» خاص (set) يُربط به لاحقًا بتأكيد الإدارة */const vs=+fd.get("vols")||0;if(vs>0&&vs<100)cfg.vols=vs;if(ck)return;const v=v0?v0+i:(nf>1?vf:0);if(v>0){cfg.set=setK;cfg.setTitle=cfg.title;cfg.vol=v}}
async function ghPdf(f){const setK="s"+Date.now().toString(36),fd=new FormData(f),files=fd.getAll("file").filter(x=>x&&x.size),st=$("#pdfst");if(!files.length){const dl=String(fd.get("drive")||"").trim();if(dl)return ghDrive(f,fd,dl);st.textContent="اختر ملف PDF أو الصق رابط Google Drive.";return}
 const ck=contKey(fd),v0=+fd.get("vol")||0,vN=x=>volSplit(x.name.replace(/\.pdf$/i,"").split(/\s+-\s+/)[0])[1]||0;if(ck&&files.length>1&&!v0)files.sort((a,b)=>vN(a)-vN(b));
 const big=files.filter(x=>x.size>45*1048576);if(big.length){st.textContent="ملفات أكبر من 45 ميجابايت: "+big.map(x=>x.name).join("، ")+". ارفع كل واحد منها إلى Google Drive (أي شخص لديه الرابط) والصق رابطه في خانة «رابط Google Drive»، أو قسّمها.";return}
 const btn=f.querySelector("button");btn.disabled=true;const done=[],link=files.length===1?fd.get("book"):"";
 const tags=talaTags(fd);if(fd.get("tafrigh"))tags.push("tafrigh");if(fd.get("dwh"))tags.push("dawah-hist","dawah-intro");else if(fd.get("dwi"))tags.push("dawah-intro");fd.getAll("furqan").forEach(n=>tags.push("furqan:"+n));
 let author0=String(fd.get("author")||"");if(author0==="__new")author0=String(fd.get("authornew")||"").trim();else if(author0)author0=A(author0).name;
 try{for(let i=0;i<files.length;i++){const file=files[i],nm=file.name.replace(/\.pdf$/i,"").replace(/[_]+/g," ").trim(),parts=nm.split(/\s+-\s+/);
   st.textContent=`جارٍ رفع ${files.length>1?"الكتاب "+toAr(i+1)+" من "+toAr(files.length)+": ":""}${nm}…`;
   const base="up"+Date.now().toString(36)+i,cfg={title:(files.length===1&&String(fd.get("title")||"").trim())||parts[0],author:author0||parts[1]||undefined,topic:fd.get("tid"),col:fd.get("col"),offset:+fd.get("off")||0,ocr:link?!!fd.get("ocr"):true};
   if(tags.length)cfg.tags=tags;if(link)cfg.book=link;
   volCfg(cfg,fd,i,ck,v0,vN(file),files.length,setK);
   const tf=fd.get("txtfile");if(files.length===1&&tf&&tf.size){cfg.dual=true;cfg.ocr=false;await GH.put("ocr-inbox/"+base+".txt",new Uint8Array(await tf.arrayBuffer()),"نص كتاب مرفوع مع مصورته: "+cfg.title)}
   if(ck&&!link){cfg.cont=ck;const vv=v0?v0+i:vN(file);if(vv)cfg.vol=vv;if(!String(fd.get("title")||"").trim()||files.length>1)cfg.title="";delete cfg.author}
   const prep=!!fd.get("prep");await pdfUpload(file,base,cfg,t=>st.textContent=t,prep?"prep-inbox":undefined);done.push(cfg.cont?(cfg.vol?"المجلد "+toAr(cfg.vol):"المجلد التالي")+" من «"+((contWorks().find(w=>w.k===cfg.cont)||{}).t||"")+"»":cfg.title)}
  if(fd.get("prep")){st.innerHTML=`✓ رُفع ${toAr(done.length)} للتحضير فقط: ${done.map(esc).join("، ")}.<br>لا يُنشر شيء في المكتبة. يبدأ تحضير النص على خوادم GitHub، ويُسلَّم لك ملف النص (علامات [ص n]) وتقرير الكتاب.`;return}
  st.innerHTML=`✓ رُفع ${toAr(done.length)} ${done.length>1?"كتب":"كتاب"}: ${done.map(esc).join("، ")}.<br>${link&&!fd.get("ocr")?"سيُربط بالكتاب خلال دقيقة.":cfg_dual_msg(fd)||"بدأ التحويل إلى نص على خوادم GitHub (نحو دقيقة لكل 10–15 صفحة)، ثم تظهر الكتب في أقسامها تلقائيًا. تابع التقدم من تبويب Actions في المستودع."}`;f.reset()}
 catch(e){st.textContent=(done.length?"رُفع: "+done.join("، ")+". ثم توقف: ":"")+e.message}finally{btn.disabled=false}}
async function addPost(f){const fd=new FormData(f),st=$("#postst");const text=String(fd.get("text")||"").trim();if(!text)return;
 const dd=fd.get("date"),x={id:"po"+Date.now().toString(36),date:!dd||dd===today()?new Date().toISOString():dd,text};const aid=fd.get("aid");if(aid)x.authorId=aid;
 if(fd.get("url"))x.url=String(fd.get("url")).trim();if(fd.get("src"))x.src=String(fd.get("src"));
 try{const img=fd.get("img");
  if(GH.on){st.textContent="جارٍ النشر…";if(img&&img.size){if(img.size>(GH.proxied?2.5:4)*1048576)throw new Error("الصورة كبيرة؛ الحد "+(GH.proxied?"2.5":"4")+" ميجابايت");const ext=(img.name.match(/\.(jpe?g|png|webp|gif)$/i)||[".jpg"])[0].toLowerCase();const path="assets/posts/"+x.id+ext;await GH.put(path,new Uint8Array(await img.arrayBuffer()),"صورة منشور");x.image=path}else if(fd.get("imgurl"))x.image=String(fd.get("imgurl"));
   await GH.editJSON("data/posts.json",o=>{o=o||{items:[]};o.items.unshift(x);return o},"منشور: "+text.slice(0,40));(POSTS||[]).unshift(x);st.textContent="✓ نُشر المنشور، ويظهر للجميع خلال دقيقة."}
  else{if(fd.get("imgurl"))x.image=String(fd.get("imgurl"));const l=ls.get("posts_local",[]);l.unshift(x);ls.set("posts_local",l);POSTS=null;st.textContent="✓ حُفظ على هذا الجهاز. فعّل الإدارة المباشرة لنشره للجميع."}
  f.reset()}catch(e){st.textContent=e.message}}

// حالة المنظومة: آخر الحفظ والنشر، ومهام التحويل الجارية (من واجهة GitHub العامة للمستودع)
/* متابعة إنجاز الكتب: نسبة كل كتاب من رفعه حتى اكتمال خدماته، ووقته المتوقع، وما يعمل الآن (data/progress.json تحدّثه مهمة progress.yml) */
const PRG_WF={"تحويل الكتب المصورة إلى نص":"التحويل والتدقيق","تشكيل الكتب (تشكيل مدقق نحويًا ولغويًا)":"التشكيل","انتقاء منشورات المشايخ وتدقيق سؤال وجواب":"انتقاء الفوائد وسؤال وجواب","تشجير الكتب (للكتب التي تختارها الإدارة)":"التشجير","فحص الآيات في الكتب":"فحص الآيات","صوتيات المكتبة (تحويل النص إلى صوت)":"الصوتيات","الفهارس الفنية (الآيات والأحاديث والأعلام)":"الفهارس الفنية","بطاقات التعريف بالكتب":"بطاقات التعريف"};
/* جاهزية الرفع (طلب المدير، ٢١ نوفمبر): مؤشر يحدد ملاءمة رفع كتب مصورة وتفريغات جديدة بناءً على إنجاز المرفوع (progress.json ← ready، tools/progress.py) */
async function readyBanner(){const el=$("#rdyban");if(!el)return;let R=null;try{const r=await fetch("https://raw.githubusercontent.com/"+(CFG.repo||"dawah-library/sdsl-library")+"/main/data/progress.json?t="+Math.floor(Date.now()/300e3));if(r.ok)R=(await r.json()).ready}catch(e){}
 if(!R){try{const r=await fetch("data/progress.json");if(r.ok)R=(await r.json()).ready}catch(e){}}if(!R||!$("#rdyban"))return;
 const ic={green:"🟢",yellow:"🟡",red:"🔴"}[R.lv]||"⚪",bar=(v,t)=>`<div class="rdybar" title="${esc(t)}"><span style="width:${Math.max(2,Math.min(100,v))}%"></span></div>`;
 el.className="rdyban rdy-"+R.lv;el.innerHTML=`<div class="rdyh"><b>${ic} جاهزية الرفع: ${esc(R.msg)}</b><small class="mut">منذ ${esc(R.since||"")}</small></div>
 <div class="rdyg"><div><span>تدقيق المصورات</span>${bar(R.core,"نسبة صفحات الكتب المصورة المدققة")}<small>${toAr(R.core)}٪ • ${toAr(R.done_books)} من ${toAr(R.ocr_books)} كتابًا مكتمل التدقيق</small></div>
 <div><span>متوسط إنجاز الكتب بخدماتها</span>${bar(R.avg,"")}<small>${toAr(R.avg)}٪</small></div>
 <div><span>المنتظر للتدقيق</span><small>${toAr(R.pending)} صفحة${R.banned?" • السرعة الآن صفر (حظر Gemini)":R.speed?` • ${toAr(Math.round(R.speed))} صفحة/يوم • نحو ${toAr(R.days)} يوم`:""}${R.stall_days?` • لا انخفاض منذ ${toAr(R.stall_days)} أيام`:""}</small></div>
 <div><span>الطوابير</span><small>صندوق التحويل ${toAr(R.inbox)} • التفريغات ${toAr(R.tf_queue)}</small></div>
 ${R.prep&&R.prep.books?`<div><span>مسار التجهيز المجاني (لا يعتمد Gemini)</span><small>${toAr(R.prep.books)} كتابًا • التحويل النصي ${toAr(Math.round(100*R.prep.ocr_done/Math.max(1,R.prep.pages)))}٪ (${toAr(R.prep.ocr_done)} من ${toAr(R.prep.pages)} صفحة)${R.hidden_books?" • "+toAr(R.hidden_books)+" كتابًا مخفيًا":""}</small></div>`:""}</div>
 ${R.cap_pages?`<p class="rdycap">السعة المقترحة الآن: نحو <b>${toAr(R.cap_pages)}</b> صفحة (≈ ${toAr(Math.max(1,R.cap_books))} كتاب متوسط الحجم) خلال ${toAr((R.cfg||{}).horizon||5)} أيام.</p>`:""}${(R.why||[]).length?`<p class="mut">${R.why.map(esc).join("؛ ")}</p>`:""}`}
async function progAdmin(){const el=$("#progadm");if(!el)return;let P=null,runs=[];
 try{const r=await fetch("https://raw.githubusercontent.com/"+GH.repo+"/main/data/progress.json?t="+Date.now());if(r.ok)P=await r.json()}catch(e){}
 try{const r=await fetch("https://api.github.com/repos/"+GH.repo+"/actions/runs?status=in_progress&per_page=30");if(r.ok)runs=((await r.json()).workflow_runs||[]);const q=await fetch("https://api.github.com/repos/"+GH.repo+"/actions/runs?status=queued&per_page=30");if(q.ok)runs=runs.concat(((await q.json()).workflow_runs||[]).map(x=>Object.assign(x,{_q:1})))}catch(e){}
 if(!P){el.innerHTML='<p class="note">لم تُحسب المتابعة بعد؛ تظهر بعد أول تشغيل لمهمة «متابعة إنجاز الكتب».</p>';return}
 const days=d=>d==null?"غير معروف بعد":d<1?"أقل من يوم":"نحو "+toAr(Math.ceil(d))+" "+(Math.ceil(d)<=10&&Math.ceil(d)>2?"أيام":"يوم");
 const bar=(p,c)=>`<div style="height:10px;border-radius:6px;background:var(--line,#ddd);overflow:hidden;margin:6px 0"><div style="height:100%;width:${Math.max(2,p)}%;background:${c||"var(--acc,#2a7)"}"></div></div>`;
 const act=runs.filter(r=>PRG_WF[r.name]).map(r=>`<li>${r._q?"⏳ ينتظر دوره":"⚙️ يعمل الآن"}: <b>${esc(PRG_WF[r.name])}</b> <small class="mut">منذ ${toAr(Math.max(1,Math.round((Date.now()-new Date(r.run_started_at||r.created_at))/60000)))} دقيقة</small></li>`).join("");
 const bk=Object.entries(P.books||{}).sort((a,b)=>a[1].pct-b[1].pct);
 const avg=bk.length?bk.reduce((s,x)=>s+x[1].pct,0)/bk.length:0;
 el.className="";el.innerHTML=`<p class="mut">معايير منضبطة: ٧٥ نقطة لسلامة النص ومطابقته للمصورة (مرور الصفحات بالتدقيق على صورها، والمطابقة المقيسة بعينة من الصفحات تُقارَن بصورها، وصحة الألفاظ، وترتيب الصفحات، وأرقام صفحات المطبوع، والعناوين والفهرس)، و٢٥ للخدمات (التشكيل الآلي، والصوت، والتشجير وغيرها) ولا تُحتسب إلا بعد اعتماد النص. ونسبة الكتاب لا تتجاوز نسبة سلامة نصه، ولا تتجاوز ٦٠٪ ما لم تثبت مطابقته بالقياس. تُحدَّث آليًا بعد كل مهمة وكل ست ساعات. آخر تحديث: ${esc(P.upd||"")} (بتوقيت غرينتش).</p>
 <div class="card"><b>مكتبة الدعوة إجمالًا: ${toAr(Math.round(avg))}٪</b>${bar(avg)}<small class="mut">${toAr(bk.length)} كتابًا • صفحات تنتظر التدقيق: ${toAr(P.pending_pages||0)}${P.speed>0?` • سرعة التدقيق: نحو ${toAr(Math.round(P.speed))} صفحة يوميًا`:""}</small></div>
 ${act?`<div class="card"><b>الآن</b><ul style="margin:6px 0 0">${act}</ul></div>`:'<p class="mut">لا مهمة تعمل الآن.</p>'}
 ${(P.inbox||[]).map(x=>`<div class="bk"><b>${esc(x.t)}</b><span>${toAr(x.pct)}٪ • ${esc(x.next)}</span>${bar(x.pct,"#c90")}</div>`).join("")}
 ${bk.map(([id,x])=>`<div class="bk"><b><a href="#/book/${id}/1">${esc(x.t)}</a> — ${toAr(Math.round(x.pct))}٪</b>${bar(x.pct,x.pct>=99?"#2a7":x.pct>=60?"#39c":"#c90")}<span>${x.text!=null?`سلامة النص: ${toAr(Math.round(x.text))}٪${x.grade?" • "+esc(x.grade):""}${x.ver!=null?" • المطابقة: "+toAr(x.ver)+" خطأ لكل ألف كلمة":x.unproven?" • لم تُقس مطابقته بعد":""} • `:""}التالي: ${esc(x.next)} • المتوقع: ${x.pct>=99.5?"اكتمل":days(x.eta)}${x.path?" • ضمن مسار علمي":""}</span>
  <details style="margin-top:4px"><summary class="mut">المراحل</summary><ul style="margin:4px 0">${x.st.map(s=>`<li>${s.f>=1?"✅":s.f>0?"🔄":"⬜"} ${esc(s.t)} <small class="mut">(${toAr(Math.round(s.f*100))}٪ من ${toAr(s.w)} نقاط${s.note?" • "+esc(s.note):""})</small></li>`).join("")}</ul></details></div>`).join("")}
 <p class="mut">تستمر المهام على خوادم GitHub دون الحاجة إلى المحادثة؛ وهذه الصفحة تعرض آخر ما وصلت إليه.</p>`}
async function sysStatus(){const el=$("#sysst");if(!el)return;const R_=GH.repo,api=u=>fetch("https://api.github.com/repos/"+R_+u).then(r=>r.ok?r.json():Promise.reject(new Error(r.status)));
 try{const [cm,runs]=await Promise.all([api("/commits?per_page=8"),api("/actions/runs?per_page=12")]);
  // حالة النشر من مهمة «النشر على Cloudflare Pages» نفسها (حالة Vercel القديمة لم تعد معبّرة: الحساب موقوف والاستضافة على Cloudflare)؛
  // وإيداعات المهام الآلية لا تشغّل النشر وحدها فتُنشر مع أول نشر لاحق (أي أحدث نشر ناجح بعدها)
  const dp=await api("/actions/workflows/cf-deploy.yml/runs?branch=main&per_page=30").catch(()=>({workflow_runs:[]})),DR=dp.workflow_runs||[];
  const lastOk=DR.find(r=>r.conclusion==="success"),okAt=lastOk?Date.parse(lastOk.created_at):0;
  const st=cm.slice(0,8).map(c=>{const r=DR.find(x=>x.head_sha===c.sha);if(r)return r.status!=="completed"?"pending":r.conclusion==="success"?"success":"failure";
   const at=Date.parse(c.commit.committer?c.commit.committer.date:c.commit.author.date);return at&&okAt>=at?"success":DR.some(x=>x.status!=="completed")?"pending":"later"});
  const ic={success:"✓ منشور",pending:"… يُنشر الآن",failure:"✗ تعذر النشر",error:"✗ تعذر النشر",later:"⏳ يُنشر مع النشر القادم"},rs={completed:"",in_progress:"… جارٍ",queued:"في الانتظار"},cs={success:"✓",failure:"✗",cancelled:"أُلغي",skipped:"تُخطي"};
  el.innerHTML=`<h3 style="font-size:1rem">آخر الحفظ والنشر على الموقع</h3>${cm.map((c,i)=>`<div class="card"><b>${esc(c.commit.message.split("\n")[0].slice(0,140))}</b><span class="mut">${esc(ago(c.commit.author.date))} • ${esc(c.commit.author.name)} • ${ic[st[i]]||"—"}</span></div>`).join("")}
  <h3 style="font-size:1rem">المهام الآلية (التحويل والاستيراد والفهارس)</h3>${(runs.workflow_runs||[]).map(r=>`<div class="card"><b>${esc(r.name)}</b><span class="mut">${esc(ago(r.created_at))} • ${r.status==="completed"?(cs[r.conclusion]||r.conclusion):rs[r.status]||r.status} • <a href="${esc(r.html_url)}" target="_blank" rel="noopener">التفاصيل</a></span></div>`).join("")}`}
 catch(e){el.innerHTML='<p class="note">تعذر جلب الحالة الآن ('+esc(e.message)+').</p>'}}
/* إدارة وصايا الأسبوع: كل المجموعات المحفوظة، وتنزيل كل مجموعة أو كلها: نص منسوخ أو Word (.doc) أو PDF (طباعة المتصفح)، بلا مكتبات خارجية */
async function wsAdmin(){const el=$("#wsadm");if(!el)return;
 try{if(!QUOTES){const r=await fetch("data/quotes.json");QUOTES=r.ok?(await r.json()).items||[]:[]}}catch(e){QUOTES=QUOTES||[]}
 const m={};QUOTES.forEach(q=>{(m[q.g||1]=m[q.g||1]||[]).push(q)});const ks=Object.keys(m).map(Number).sort((a,b)=>a-b);
 const w=Math.floor((Date.now()/864e5+3)/7),full=ks.filter(k=>m[k].length>=40),cur=full.length?full[w%full.length]:ks[0];
 const hd=q=>q.k==="آية"?"قال الله تعالى:":q.k==="حديث"?"قال رسول الله ﷺ:":q.who?"قال "+q.who+":":q.author?"ذكر "+q.author+":":"";
 const tx=q=>(q.k==="آية"?"﴿"+q.t+"﴾":q.k==="حديث"||q.k==="أثر"?"«"+q.t+"»":q.t);
 const one=(q,n)=>`${n}. ${hd(q)?hd(q)+" ":""}${tx(q)}${q.ref?" "+q.ref:""}\n   [${q.title}${q.author?"، "+q.author:""}، ص ${q.p}]`;
 const txt=l=>l.map(k=>`== المجموعة ${k} (${m[k].length} وصية) ==\n`+m[k].map((q,i)=>one(q,i+1)).join("\n\n")).join("\n\n\n");
 const html=l=>`<html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>وصايا الأسبوع</title><style>body{font-family:'Amiri','Traditional Arabic',serif;line-height:2;font-size:16pt}h1{font-size:20pt}h2{font-size:18pt;page-break-before:always}h2:first-of-type{page-break-before:avoid}p{margin:0 0 10pt}.s{font-size:11pt;color:#555}</style></head><body><h1>وصايا الأسبوع — ${esc(SITENAME)}</h1>`+l.map(k=>`<h2>المجموعة ${toAr(k)} (${toAr(m[k].length)} وصية)</h2>`+m[k].map((q,i)=>`<p><b>${toAr(i+1)}.</b> ${hd(q)?esc(hd(q))+" ":""}${esc(tx(q))}${q.ref?" "+esc(q.ref):""}<br><span class="s">[${esc(q.title)}${q.author?"، "+esc(q.author):""}، ص ${toAr(q.p)}]</span></p>`).join("")).join("")+`<p class="s">${esc(siteLink(""))}</p></body></html>`;
 el.className="";el.innerHTML=`<p class="mut">المجموعات المحفوظة (نحو ٥٠ وصية لكل مجموعة). تعمل مجموعة واحدة أسبوعًا كاملًا على الرئيسية ثم تحل التالية بالتناوب؛ والمجموعة التي دون ٤٠ وصية تنتظر اكتمالها. الحالية هذا الأسبوع: <b>المجموعة ${toAr(cur)}</b>.</p>
 <div class="row"><b>كل المجموعات:</b><button class="btn" data-ws="txt" data-k="all">نسخ نصًا</button><button class="btn" data-ws="doc" data-k="all">وورد</button><button class="btn" data-ws="pdf" data-k="all">بي دي إف</button></div>
 ${ks.map(k=>`<div class="card" style="margin:8px 0"><b>المجموعة ${toAr(k)}</b> — ${toAr(m[k].length)} وصية${m[k].length<40?" (قيد الإكمال)":""}${k===cur?" — الحالية":""}<details><summary>عرض</summary><ol>${m[k].map(q=>`<li>${esc(tx(q))} <span class="mut">[${esc(q.title)}، ص ${toAr(q.p)}]</span></li>`).join("")}</ol></details><div class="row"><button class="btn s" data-ws="txt" data-k="${k}">نسخ نصًا</button><button class="btn s" data-ws="doc" data-k="${k}">وورد</button><button class="btn s" data-ws="pdf" data-k="${k}">بي دي إف</button></div></div>`).join("")}<span id="wsmsg" class="mut" role="status"></span>`;
 el.onclick=async e=>{const b=e.target.closest("[data-ws]");if(!b)return;const l=b.dataset.k==="all"?ks:[+b.dataset.k],nm="wasaya-"+(b.dataset.k==="all"?"all":"g"+b.dataset.k),a=b.dataset.ws,msg=t=>{$("#wsmsg").textContent=t};
  if(a==="txt"){try{await navigator.clipboard.writeText(txt(l));msg("نُسخ النص.")}catch(x){dl(nm+".txt",txt(l),"text/plain");msg("حُفظ كملف نصي.")}}
  else if(a==="doc"){dl(nm+".doc",html(l),"application/msword");msg("حُفظ ملف Word.")}
  else{const f=document.createElement("iframe");f.style.cssText="position:fixed;width:0;height:0;border:0";document.body.appendChild(f);f.srcdoc=html(l);f.onload=()=>{f.contentWindow.focus();f.contentWindow.print();setTimeout(()=>f.remove(),60000)};msg("اختر «حفظ بصيغة PDF» من نافذة الطباعة.")}}}
/* شبكة أيقونات الإدارة في مجموعات بدل الصف الأفقي الطويل من التبويبات (طلب المدير، ٢٧ نوفمبر) — الوظائف نفسها كلها، ولا يُحذف منها شيء */
const ADMG=[["إضافة المحتوى",["book","tafrigh","sharhin","pdf","edition","article","post","import","srcbooks"]],["المواد والفهرسة",["items","vols","dups","imports","reports","struct","bauth","log"]],["التحويل والتدقيق",["review","tashkeel","prog","corr","status"]],["الأقسام والخدمات",["health","mstudio","releases","majalla","quizzes","talaea","welcome","support","wasaya","audio","radioadm","switches"]],["الأعضاء والتواصل",["sheikhs","tarajim","claims","notify","msgs","community"]],["الشبهات والردود",["shubuhat","shbres"]],["أدوات",["offline"]]];
const ADMI={support:"🤲",health:"🩺",mstudio:"🎬",welcome:"🔊",book:"📕",tafrigh:"🎙️",sharhin:"🔗",pdf:"🖨️",edition:"🆕",article:"📰",post:"✍️",import:"⤵️",srcbooks:"📖",items:"🗂️",vols:"📚",tarajim:"👤",dups:"🧬",imports:"📥",reports:"📊",struct:"🧱",log:"🕘",review:"🔍",tashkeel:"ـَ",prog:"📈",corr:"✏️",status:"🚦",releases:"🗞️",majalla:"📘",quizzes:"❓",talaea:"🌱",wasaya:"📜",audio:"🎧",radioadm:"📻",switches:"🎛️",sheikhs:"🕌",notify:"🔔",msgs:"✉️",claims:"🪪",community:"👥",shubuhat:"🛡️",shbres:"📎",offline:"📴"};
function admGrid(T_,tab,open,up){const have=new Map(T_),used=new Set(),tile=k=>{used.add(k);return`<a class="admt${tab===k?" on":""}" href="${up?"#/uploads":"#/admin"}?t=${k}"${tab===k?' aria-current="page"':""}><i aria-hidden="true">${ADMI[k]||"⚙️"}</i><span>${esc(have.get(k))}</span></a>`};
 const groups=ADMG.map(([g,ks])=>{const l=ks.filter(k=>have.has(k));return l.length?`<section class="admg"><h3>${g}</h3><div class="admgrid">${l.map(tile).join("")}</div></section>`:""}).join("");
 const rest=T_.filter(([k])=>!used.has(k));const all=groups+(rest.length?`<section class="admg"><h3>أخرى</h3><div class="admgrid">${rest.map(([k])=>tile(k)).join("")}</div></section>`:"");
 const cur=have.get(tab);return`<details class="admnav"${open||!cur?" open":""}><summary>${cur?`<span class="admcur">${ADMI[tab]||"⚙️"} ${esc(cur)}</span><span class="mut">كل أدوات الإدارة ▾</span>`:"<b>أدوات الإدارة</b>"}</summary>${all}</details>`}
function vAdmin(q){const UPT=["book","tafrigh","sharhin","pdf","edition","article","post","srcbooks","vols"],up=!!q.u||UPT.includes(q.t);let tab=q.t||(up?"book":Cloud.role==="admin"||GH.token?"health":"__first");const opt=(a,v)=>a.map(x=>`<option value="${x.id}"${x.id===v?" selected":""}>${esc(x.name)}</option>`).join("");
 const T0_=(isAdmin()?[["book","إضافة كتاب"],["tafrigh","رفع تفريغات"],["sharhin","درس أو شرح لكتاب قائم"],["pdf","كتاب مصور"],["edition","طبعة جديدة لكتاب"],["article","إضافة مقال"],["post","إضافة منشور"],["srcbooks","كتاب من المصادر"],["offline","دون إنترنت"],["health","صحة النظام"]]:can("upload")?[["book","إضافة كتاب"],["tafrigh","رفع تفريغات"],["sharhin","درس أو شرح لكتاب قائم"],["pdf","كتاب مصور"],["edition","طبعة جديدة لكتاب"],["article","إضافة مقال"]]:can("tafrigh_upload")?[["tafrigh","رفع تفريغات"],["sharhin","درس أو شرح لكتاب قائم"],["pdf","تفريغ مصور (PDF)"]]:[]).concat(!isAdmin()&&can("convert")?[["review","مراجعة التحويل"]]:[]).concat(isAdmin()?[["struct","الأقسام والأسماء"],["review","مراجعة التحويل"],["tashkeel","التشكيل"],["bauth","مؤلفو الكتب"],["tarajim","تراجم المشايخ"],["sheikhs","حسابات المشايخ والمراسلة"]]:[]).concat(!Cloud.staff()&&!GH.token&&can("upload")?[["vols","كتاب متعدد المجلدات"]]:[]).concat(Cloud.staff()||GH.token?MG.tabs().concat([["mstudio","استوديو الموقع"],["releases","جديد الإصدارات"],["majalla","مجلة المكتبة"],["quizzes","اختبارات الكتب"],["talaea","الطلائع"],["welcome","الترحيب الصوتي"],["support","دعم الموقع"]]):[]).concat(Cloud.staff()||GH.token||can("wasaya")?[["wasaya","وصايا الأسبوع"]]:[]).concat(Cloud.staff()?[["prog","متابعة إنجاز الكتب"],["corr","تصحيحات القراء"],["notify","إشعار للأعضاء"],["msgs","رسائل الأعضاء"],["claims","ربط الأعضاء بصفحاتهم"],["community","مراقبة المجتمع"],["audio","إدارة الصوتيات"],["radioadm","إدارة الراديو"],["status","حالة النشر والتحويل"]]:[]).concat(isAdmin()||can("shubuhat")?[["shubuhat","تسجيل الشبهات"],["shbres","موارد الردود"]]:[]);
 const T_=T0_.filter(([k])=>up?UPT.includes(k):!UPT.includes(k));if(tab==="__first"){if(!T_.length){location.hash="#/uploads";return}tab=T_[0][0]}
 const authSel=(name,col)=>`<select name="${name}">${opt(lib.authors.filter(a=>!col||bc(a)===col))}<option value="__new">+ مؤلف جديد</option></select><input name="${name}new" placeholder="اسم المؤلف الجديد (عند اختيار «مؤلف جديد»)" style="margin-top:4px">`;
 let body="";
 if(tab==="book")body=`<form data-form="addbook"><label>العنوان</label><input name="title" required>
  <div class="row"><div><label>القسم</label><select name="col"><option value="dawah">${COL.dawah}</option><option value="turath">${COL.turath}</option><option value="ithra">${COL.ithra}</option></select></div><div><label>المؤلف</label>${authSel("aid")}</div><div><label>الموضوع</label><select name="tid">${opt(lib.topics.filter(t=>t.for!=="articles"))}</select></div></div>
  <label>المصدر أو الناشر والسنة (اختياري)</label><input name="source">
  <label>ملف نصي (.txt) أو الصق النص أدناه</label><input type="file" name="file" accept=".txt,text/plain"><textarea name="text" placeholder="نص الكتاب"></textarea>
  <div class="row"><div><label>تقسيم الصفحات</label><select name="split"><option value="mark">عند السطر ----- أو فاصل الصفحة</option><option value="auto">تلقائيًا بالحجم</option></select></div><div><label>حجم الصفحة التلقائي (حرف)</label><input name="size" type="number" value="1800"></div></div>
  <label>الفهرس (سطر لكل عنوان: العنوان|رقم الصفحة)</label><textarea name="toc" style="min-height:60px"></textarea>
  <div class="row"><div><label>رابط النسخة المصورة PDF (اختياري)</label><input name="pdf" type="url" placeholder="https://archive.org/download/…/book.pdf" dir="ltr"></div><div><label>فرق ترقيم الصفحات</label><input name="off" type="number" value="0"></div></div>
  ${contFields()}
  <fieldset class="secs"><legend>موجّه للطلائع (٥–٢٠ سنة)؟ يظهر في قسم الطلائع</legend>${[["t1","٥–٨"],["t2","٩–١٢"],["t3","١٢–١٥"],["t4","١٥–٢٠"]].map(([k,l])=>`<label class="inl"><input type="checkbox" name="tala" value="${k}"> ${l}</label>`).join("")}<select name="talag" style="width:auto"><option value="">للبنين والفتيات</option><option value="b">للبنين</option><option value="g">للفتيات</option></select></fieldset>
  <label class="inl"><input type="checkbox" name="tafrigh" value="1"${!isAdmin()&&!can("upload")&&can("tafrigh_upload")?" checked onclick=\"return false\"":""}> هذا تفريغ لدروس صوتية</label><label>ضمن «قضايا الفرقان» (اختياري)</label><select name="furqan"><option value="">—</option>${FURQAN.map(([n])=>`<option>${esc(n)}</option>`).join("")}</select>
  <button class="btn p" style="margin-top:10px">حفظ الكتاب</button></form>`;
 else if(tab==="sharhin")body='<div id="shi" class="mut">جارٍ التحميل…</div>';
 else if(tab==="tafrigh")body=`<p class="mut">ارفع تفريغات الدروس والشروح الصوتية فتُجهَّز وتُنسب إلى الشيخ وتظهر في <a href="#/tafrighat">التفريغات</a> وفي صفحة الشيخ. يقبل Word (.docx) والنص (.txt) وملفات الترجمة النصية للمقاطع (.srt/.vtt)، أو لصق النص، وكذلك <b>التفريغات المصورة PDF</b>: تُرفع وتُحوَّل إلى نص على خوادم GitHub (يقرأ الذكاء الاصطناعي كل صفحة ويراجعها)، وتبقى نسختها المصورة في القارئ، وتُنسب إلى الشيخ المختار وتظهر في التفريغات بعد التحويل.</p>
  <form data-form="addtfg"><label>ملفات التفريغ (يمكن اختيار عدة ملفات)</label><input type="file" name="files" multiple accept=".docx,.txt,.md,.srt,.vtt,.pdf,text/plain,application/pdf">
  <div class="row"><div><label>طريقة الحفظ عند تعدد الملفات</label><select name="mode"><option value="series">سلسلة واحدة: كل ملف درس في فهرسها</option><option value="each">كل ملف درس مستقل (مجلدات سلسلة)</option></select></div><div><label>عنوان السلسلة أو الدرس</label><input name="title" placeholder="مثل: شرح كتاب التوحيد"></div></div>
  <div class="row"><div><label>الشيخ</label>${authSel("aid")}</div><div><label>القسم</label><select name="col"><option value="dawah">${COL.dawah}</option><option value="turath">${COL.turath}</option></select></div><div><label>الموضوع</label><select name="tid">${opt(lib.topics.filter(t=>t.for!=="articles"))}</select></div></div>
  <div class="row"><div><label>تكملة لسلسلة شرح أو دروس سابقة (اختياري)</label><select name="cont">${serOpts()}</select></div><div><label>الكتاب المشروح إن لم يكن في المكتبة (اختياري)</label><input name="matn" maxlength="120" placeholder="مثل: فقه السنة — السيد سابق"></div></div>
  <div class="row"><div><label>الكتاب المشروح (اختياري)</label><select name="sharh"><option value="">—</option>${BOOKS().map(b=>`<option value="${b.id}">${esc(b.setTitle||b.title)}</option>`).join("")}</select></div><div><label>رابط التسجيل الصوتي أو المرئي (اختياري)</label><input name="audio" type="url" dir="ltr" placeholder="https://"></div></div>
  <div class="row"><div><label>المفرِّغ (اختياري)</label><input name="by" maxlength="80"></div><div><label>تاريخ الإلقاء (اختياري)</label><input name="date" maxlength="40" placeholder="مثل: ١٤٤٥ هـ"></div><div><label>حجم الصفحة (حرف)</label><input name="size" type="number" value="1800"></div></div>
  <fieldset class="secs"><legend>تجهيز النص</legend><label class="inl"><input type="checkbox" name="ts" value="1" checked> حذف التوقيتات وأرقام المقاطع</label><label class="inl"><input type="checkbox" name="join" value="1" checked> دمج الأسطر المتقطعة في فقرات</label><label class="inl"><input type="checkbox" name="heads" value="1" checked> جعل «الدرس/المجلس/المحاضرة…» عناوين في الفهرس</label></fieldset>
  <label>أو الصق نص التفريغ</label><textarea name="text" style="min-height:120px"></textarea>
  <label>ضمن «قضايا الفرقان» (اختياري)</label><select name="furqan"><option value="">—</option>${FURQAN.map(([n])=>`<option>${esc(n)}</option>`).join("")}</select>
  <div class="savebar"><button class="btn" type="button" data-act="tfgpv">معاينة التجهيز</button> <button class="btn p">حفظ التفريغ</button> <span id="tfgst" class="mut"></span></div></form><div id="tfgpv"></div>`;
 else if(tab==="article")body=`<form data-form="addart"><label>عنوان المقال</label><input name="title" required>
  <div class="row"><div><label>الكاتب</label>${authSel("aid","dawah")}</div><div><label>الموضوع</label><select name="tid">${opt(lib.topics.filter(t=>t.for==="articles"))}</select></div><div><label>تاريخ النشر</label><input name="date" type="date" value="${today()}"></div></div>
  <label>رابط المصدر (اختياري)</label><input name="url" type="url" placeholder="https://salafvoice.com/article.aspx?a=…">
  <fieldset class="secs"><legend>موجّه للطلائع (٥–٢٠ سنة)؟ يظهر في قسم الطلائع</legend>${[["t1","٥–٨"],["t2","٩–١٢"],["t3","١٢–١٥"],["t4","١٥–٢٠"]].map(([k,l])=>`<label class="inl"><input type="checkbox" name="tala" value="${k}"> ${l}</label>`).join("")}<select name="talag" style="width:auto"><option value="">للبنين والفتيات</option><option value="b">للبنين</option><option value="g">للفتيات</option></select></fieldset>
  <label>نص المقال</label><textarea name="text" required style="min-height:220px"></textarea><p class="mut">السطر الذي يبدأ بـ «# » يظهر عنوانًا فرعيًا.</p><button class="btn p">حفظ المقال</button></form>`;
 else if(tab==="edition")body=GH.on&&typeof ED!=="undefined"?ED.panel(q):`<p class="note">رفع الطبعات يحتاج تفعيل الإدارة المباشرة (تسجيل الدخول بحساب المشرف).</p>`;
 else if(tab==="pdf")body=GH.on?`<p class="mut">ارفع ملف PDF لكتاب مصور، فيُحفظ في المكتبة وتُتاح نسخته المصورة في القارئ، ويُحوَّل إلى نص آليًا على خوادم GitHub. والنص الآلي يحتاج مراجعة، ويمكن تصحيحه من القارئ بزر «تعديل النص». والكتاب المصور المرفوع إلى المكتبة العامة يأخذ الخدمات كلها ككتب مكتبة الدعوة: المراجعة الدورية على الصور، وبطاقة التعريف والفهرس، والتشكيل، والصوت، وفحص الآيات، والاختبارات، وسؤال وجواب، ومتابعة الإنجاز.</p>
  <form data-form="ghpdf"><label>ملفات PDF (يمكن اختيار عدة كتب معًا، حتى 45 ميجابايت للملف)</label><input type="file" name="file" accept="application/pdf,.pdf" multiple>
  <label>أو رابط Google Drive لملف PDF (للملفات الأكبر من 45 ميجابايت)</label><input type="url" name="drive" placeholder="https://drive.google.com/file/d/…/view" dir="ltr" autocomplete="off"><p class="mut" style="font-size:.8rem">اجعل الملف «أي شخص لديه الرابط» (مشاهد) ثم الصق رابطه هنا بدل اختيار ملف: يجلبه الموقع بنفسه على خوادم GitHub ويضيفه مخفيًا في مكانه بحسب العنوان والقسم المختارين أعلاه، ويبدأ تحويله إلى نص. العنوان مطلوب مع الرابط، وكتاب واحد لكل رابط.</p>
  <details class="adv"><summary>خيارات متقدمة</summary>  <label class="inl"><input type="checkbox" name="prep" value="1"> تحضير نص فقط (لا يُنشر كتاب): يُحوَّل إلى نص مرقّم الصفحات ويُسلَّم لك ملفًا، بلا تغيير في المكتبة ولا استهلاك مفاتيح Gemini</label></details>
  <label>ملف النص مع المصورة (اختياري، رفع مزدوج: كتاب واحد واحد من نص ومصورة)</label><input type="file" name="txtfile" accept=".txt,.md,text/plain"><p class="mut" style="font-size:.8rem">مع ملف PDF واحد فقط. يُقسَّم النص على الصفحات بعلامة «[ص 12]» أو سطر «--- 12 ---» أو فاصل صفحة، وإلا يُوزَّع على صفحات المصورة بالتناسب، ثم يُدقَّق آليًا على صور الصفحات. لا يُجرى تعرّف ضوئي على المصورة.</p>
  <label>العنوان</label><input name="title" placeholder="عند رفع عدة ملفات يُؤخذ عنوان كل كتاب من اسم ملفه">
  <p class="mut" style="font-size:.8rem">تسمية الملف «العنوان - المؤلف.pdf» تجعل المؤلف يُعرف تلقائيًا إن لم تختره.</p>
  <div class="row"><div><label>المؤلف</label><select name="author"><option value="">—</option>${opt(lib.authors)}<option value="__new">+ مؤلف جديد</option></select><input name="authornew" placeholder="اسم المؤلف الجديد" style="margin-top:4px"></div><div><label>القسم</label><select name="col"><option value="dawah">${COL.dawah}</option><option value="turath">${COL.turath}</option></select></div><div><label>الموضوع</label><select name="tid">${opt(lib.topics.filter(t=>t.for!=="articles"))}</select></div></div>
  ${contFields()}
  <fieldset class="secs"><legend>يظهر الكتاب أيضًا في</legend><label class="inl"><input type="checkbox" name="tafrigh" value="1"> التفريغات (دروس صوتية مفرغة)</label><label class="inl"><input type="checkbox" name="dwh" value="1"> تاريخ الدعوة والتعريف بها</label><label class="inl"><input type="checkbox" name="dwi" value="1"> التعريف بالدعوة ومنهجها</label>${FURQAN.map(([n])=>`<label class="inl"><input type="checkbox" name="furqan" value="${esc(n)}"> قضايا الفرقان: ${esc(n)}</label>`).join("")}</fieldset>
  <fieldset class="secs"><legend>كتاب تربوي للطلائع؟ (اختياري)</legend>${[["t1","٥–٨"],["t2","٩–١٢"],["t3","١٢–١٥"],["t4","١٥–٢٠"]].map(([k,l])=>`<label class="inl"><input type="checkbox" name="tala" value="${k}"> ${l}</label>`).join("")}<select name="talag" style="width:auto"><option value="">للبنين والفتيات</option><option value="b">للبنين</option><option value="g">للفتيات</option></select></fieldset>
  <p class="note">🔗 <b>تفعيل آلي:</b> يُربط الكتاب بالأقسام المتوافقة معه بحسب عنوانه وموضوعه وإن لم تختر شيئًا (تاريخ الدعوة ← قسم التعريف بالدعوة وتاريخها، والكتاب التربوي ← الطلائع، وقضايا الفرقان بمضمونه)، ثم تُفعَّل خدماته كلها بعد تحويله: التدقيق على الصور، وبطاقة التعريف والفهرس، والخريطة الذهنية، والاختصار، والاختبار، والكراسة، والصوت.</p>
  <p class="mut">طبعة أخرى لكتاب موجود في المكتبة؟ ارفعها من <a href="#/admin?t=edition">«طبعة جديدة لكتاب»</a> فتبقى الطبعتان معًا.</p><details><summary>ربطه بكتاب نصي موجود بدل إنشاء كتاب جديد</summary><div class="row"><div><label>الكتاب الموجود</label><select name="book"><option value="">— كتاب جديد —</option>${lib.books.filter(b=>kindOf(b)==="book").map(b=>`<option value="${b.id}">${esc(b.title)}</option>`).join("")}</select></div><div><label>فرق ترقيم الصفحات</label><input name="off" type="number" value="0"></div></div><label class="inl"><input type="checkbox" name="ocr" value="1"> تحويله إلى نص أيضًا (يستبدل النص الحالي)</label></details>
  <button class="btn p" style="margin-top:10px">رفع وتحويل</button></form><p id="pdfst" class="mut" role="status"></p>
  <p class="note">للملفات الكبيرة (أكثر من 45 ميجابايت): الصق رابط Google Drive في الخانة أعلاه (الملف مشارك لأي شخص لديه الرابط) وسيجلبه الموقع بنفسه. والبديل اليدوي: ارفعه إلى مجلد <code>ocr-inbox</code> في المستودع باسم «العنوان - المؤلف.pdf».</p>`:`<p class="note">رفع الكتب المصورة يحتاج تفعيل الإدارة المباشرة (مفتاح المشرف أعلاه). أو ارفع ملف PDF إلى مجلد <code>ocr-inbox</code> في المستودع باسم «العنوان - المؤلف.pdf» فيُحوَّل تلقائيًا.</p>`;
 else if(tab==="post")body=`<form data-form="addpost"><div class="row"><div><label>الكاتب</label><select name="aid"><option value="">المكتبة نفسها</option>${opt(lib.authors.filter(a=>bc(a)==="dawah"))}</select></div><div><label>التاريخ</label><input name="date" type="date" value="${today()}"></div><div><label>المصدر</label><select name="src"><option value="فيس بوك">فيس بوك</option><option value="تويتر / X">تويتر / X</option><option value="تليجرام">تليجرام</option><option value="">أخرى</option></select></div></div>
  <label>نص المنشور</label><textarea name="text" required style="min-height:160px"></textarea>
  <div class="row"><div><label>صورة (اختياري)</label><input type="file" name="img" accept="image/*"></div><div><label>أو رابط صورة</label><input name="imgurl" type="url" dir="ltr"></div></div>
  <label>رابط المنشور الأصلي (اختياري)</label><input name="url" type="url" dir="ltr"><button class="btn p" style="margin-top:10px">نشر</button></form><p id="postst" class="mut" role="status"></p>`;
 else if(tab==="srcbooks")body=`<p class="mut">ابحث عن كتاب في «تراث» (نص المكتبة الشاملة المنقح بطبعته ومصورته) وفي «جامع الكتب الإسلامية» (الكتب المجانية)، ثم «استورد» فيُجلب إلى المكتبة العامة بطبعته وترقيمه، ويُربط بمصورته ويُدقَّق آليًّا. انظر <a href="#/ops">لوحة التشغيل</a> لمتابعة المهمة.</p>
  <form id="srcf" data-form="noop" class="row"><input name="q" placeholder="اسم الكتاب أو المؤلف" required style="flex:1"><select name="tp">${lib.topics.filter(t=>t.for!=="articles").map(t=>`<option value="${t.id}"${t.id==="t4"?" selected":""}>${esc(t.name)}</option>`).join("")}</select><button class="btn p">ابحث</button></form><div id="srcr" class="mut"></div>`;
 else if(tab==="struct")body=structBody();
 else if(tab==="quizzes"&&(Cloud.staff()||GH.token)){body='<div id="qzadm" class="mut">جارٍ التحميل…</div>';LRN.admin(q).then(h=>{const el=$("#qzadm");if(el){el.className="";el.innerHTML=h}})}
 else if(tab==="support"&&(Cloud.staff()||GH.token)){body='<div id="supadm"></div>';setTimeout(()=>{const el=$("#supadm");if(el&&typeof SUP!=="undefined")SUP.admin(el)},0)}
 else if(tab==="welcome"&&(Cloud.staff()||GH.token)){body='<div id="weladm"></div>';setTimeout(()=>{const el=$("#weladm");if(el&&typeof WEL!=="undefined")WEL.card(el)},0)}
 else if(tab==="talaea"&&(Cloud.staff()||GH.token)){body='<div id="taladm" class="mut">جارٍ التحميل…</div>';TALA.admin().then(h=>{const el=$("#taladm");if(el){el.className="";el.innerHTML=h}})}
 else if(tab==="majalla"&&(Cloud.staff()||GH.token)){body='<div id="majadm" class="mut">جارٍ التحميل…</div>';MAJ.admin(q).then(h=>{const el=$("#majadm");if(el){el.className="";el.innerHTML=h}})}
 else if(tab==="releases"&&(Cloud.staff()||GH.token)){body='<div id="reladm" class="mut">جارٍ التحميل…</div>';REL.admin().then(h=>{const el=$("#reladm");if(el){el.className="";el.innerHTML=h}})}
 else if(tab==="vols"&&(Cloud.staff()||GH.token||can("upload")))body=MG.body(tab,q);
 else if(/^(items|dups|imports|reports|log|switches)$/.test(tab)&&(Cloud.staff()||GH.token))body=MG.body(tab,q);
 else if(tab==="wasaya"&&(Cloud.staff()||GH.token||can("wasaya"))){body='<div id="wsadm" class="mut">جارٍ التحميل…</div>';setTimeout(wsAdmin,0)}
 else if(tab==="msgs"){location.hash="#/messages";return}
 else if(tab==="community"){location.hash="#/community?k=admin";return}
 else if(tab==="bauth"&&(isAdmin()||GH.token)){body='<div id="bauth" class="mut">جارٍ التحميل…</div>';setTimeout(()=>bauthDraw(""),0)}
 else if(tab==="sheikhs"){body='<div id="shadm" class="mut">جارٍ التحميل…</div>';setTimeout(shAdmin,0)}
 else if(tab==="tarajim"){const as=(CAT.authors||[]).filter(x=>x.col==="dawah").sort((x,y)=>x.name.localeCompare(y.name,"ar"));body=pgHead("tarajim")+'<h2>تعريف المؤلفين ومشايخ الدعوة</h2><p class="mut">تصحيح يدوي للنبذة التعريفية والترجمة المفصلة؛ يُثبَّت التصحيح (pin) فلا تكتب فوقه المعالجة الآلية. ويمكن التصحيح أيضًا من صفحة المؤلف نفسها بزر «تعديل البيانات»، وكلا الطريقين يكتب في الحقل الثابت نفسه.</p><div class="row"><select id="tjadm-s">'+as.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("")+'</select> <button class="btn p nf" data-act="tjadm-e">✏️ تعديل التعريف</button> <a class="btn nf" id="tjadm-v" href="#/author/'+esc(as[0]?as[0].id:"")+'">صفحة المؤلف</a></div><p class="mut" style="margin-top:8px">المثبتون يدويًا: '+(as.filter(x=>x.pin).map(x=>esc(x.name)).join("، ")||"لا أحد بعد")+'</p>';setTimeout(()=>{const sel=document.getElementById("tjadm-s");if(sel)sel.onchange=()=>{const v=document.getElementById("tjadm-v");if(v)v.href="#/author/"+sel.value}},0)}
 else if(tab==="tashkeel"){body='<div id="tkadm" class="mut">جارٍ التحميل…</div>';setTimeout(tkAdmin,0)}
 else if(tab==="audio"){location.hash="#/audio?k=admin";return}
 else if(tab==="radioadm"){location.hash="#/audio?k=radio-admin";return}
 else if(tab==="mstudio"&&(Cloud.staff()||GH.token)){location.hash="#/videos/studio";return}
 else if(tab==="prog"){body='<div id="progadm" class="mut">جارٍ التحميل…</div>';setTimeout(progAdmin,0)}
 else if(tab==="health"){body='<div id="admh"><p class="mut">جارٍ التحميل…</p></div>';setTimeout(async()=>{try{if(typeof ADMH==="undefined")await loadScript("health.js?v=3");ADMH.render($("#admh"))}catch(e){const z=$("#admh");if(z)z.textContent="تعذر تحميل اللوحة"}},0)}
 else if(tab==="status"){body='<p class="mut">كل ما تحفظه من الإدارة يُكتب في المستودع ثم يُنشر تلقائيًا على الموقع خلال دقيقة أو اثنتين. هنا آخر عمليات النشر والتحويل.</p><h3 style="font-size:1rem">إشعارات تليجرام</h3><div id="tgst" class="card"><p class="mut">جارٍ التحميل…</p></div><div id="sysst"><p class="mut">جارٍ التحميل…</p></div>';setTimeout(()=>{sysStatus();if(typeof tgPanel==="function")tgPanel()},0)}
 else if(tab==="review"){const ob=lib.books.filter(b=>b.ocr).sort((x,y)=>(y.added||"").localeCompare(x.added||""));body=`<p class="mut">الكتب المحوّلة آليًا من نسخها المصورة. يقرأ Gemini صورة كل صفحة ويراجع مسودة Tesseract ويصححها، ويعلّم الكلمات التي شكّ فيها لتراجعها أنت: تظهر مظللة بالبرتقالي في القارئ (لك وحدك)، وتختفي العلامة بعد «تعديل النص» وحفظه.</p>${ob.map(b=>`<div class="bk"><b>${esc(b.title)}</b><span>${esc(A(b.authorId).name)} • ${b.ocrEngine==="gemini+tesseract"||b.ocrEngine==="gemini"?"Gemini + Tesseract":"Tesseract وحده"} • ${toAr(b.unc||0)} موضع للمراجعة${b.unrev?` • ${toAr(b.unrev)} صفحة لم يراجعها Gemini`:""}</span><div class="row" style="margin-top:6px"><button class="btn s nf" data-act="revlist" data-id="${b.id}">مواضع المراجعة</button><a class="btn s nf" href="#/book/${b.id}/1">فتح الكتاب</a>${(b.pdfLocal||b.pdf)&&/^pdf\//.test(b.pdfLocal||b.pdf)?`<button class="btn s nf" data-act="reocr" data-id="${b.id}">إعادة التحويل بالذكاء الاصطناعي</button>`:""}</div><div class="revl" id="rv-${b.id}"></div></div>`).join("")||'<p class="note">لا توجد كتب محوّلة بعد.</p>'}<p id="bmst" class="mut"></p>`}
 else if(tab==="notify")body=`<p class="mut">يظهر الإشعار في جرس الإشعارات لكل الأعضاء، ويصل إلى أجهزة من فعّل إشعارات الجهاز خلال ساعة.</p><form data-form="bcast"><label>العنوان</label><input name="title" required maxlength="200" placeholder="مثال: صدر كتاب جديد للشيخ…"><label>نص مختصر (اختياري)</label><textarea name="body" style="min-height:80px"></textarea><label>رابط داخل المكتبة (اختياري)</label><input name="url" placeholder="#/book/… أو #/posts" dir="ltr"><button class="btn p" style="margin-top:8px">إرسال الإشعار</button> <span id="bcst" class="mut"></span></form><h3>آخر الإشعارات</h3><div id="bclist" class="mut">جارٍ التحميل…</div>`;
 else if(tab==="claims"&&Cloud.staff()){body='<div id="clmadm" class="mut">جارٍ التحميل…</div>';setTimeout(async()=>{if(typeof CLM==="undefined"&&typeof MODS!=="undefined"){MODS.start();await MODS.ready}if(typeof CLM!=="undefined")CLM.admin($("#clmadm"))},0)}
 else if(tab==="corr")body=`<p class="mut">تصحيحات أرسلها القراء. راجع النص المقترح وعدّله إن لزم، ثم اعتمده فيُنشر مباشرة (يحتاج مفتاح الإدارة المباشرة).</p><div id="corrs"><p class="mut">جارٍ التحميل…</p></div>`;
 else if(tab==="shubuhat")body=`<div class="card"><b>تسجيل شبهة جديدة</b>
  <form data-form="shbadd">
   <label>عنوان الشبهة</label><input name="t" required maxlength="200" placeholder="صيغة الشبهة كما وردت">
   <label>نص الشبهة أو تفصيلها — يمكن إملاؤه صوتيًا بزر 🎤 على الخانة</label><textarea name="x" data-voice rows="4" maxlength="6000" placeholder="اختياري: نص الشبهة كاملًا، أو مصدرها ومن قالها"></textarea>
   <div class="row"><div><label>المحور (اختياري)</label><select name="ax"><option value="">—</option>${SHBADM.AXES.map(a=>`<option>${a}</option>`).join("")}</select></div>
   <div><label>الركن (اختياري)</label><select name="cn"><option value="">—</option><option value="1">١: الدعوة وحزب النور ورموزها</option><option value="2">٢: الإسلام والسنة والمنهج السلفي</option></select></div></div>
   <button class="btn p">سجّل وأدخل أخرى</button> <span id="shbst" class="mut"></span>
  </form></div>
  <div class="card"><b>🎙️ تسجيل صوتي — يُحفظ المقطع ويُفرَّغ</b>
   <p class="mut">سجّل الشبهة بصوتك؛ يُحفظ المقطع في أرشيف الإدارة ويُفرَّغ نصه تلقائيًا لمراجعته قبل الحفظ.</p>
   <div class="row" style="align-items:center"><button type="button" class="btn" id="shbrec">🎙️ ابدأ التسجيل</button><span id="shbrecst" class="mut"></span></div>
   <div id="shbrecbox"></div></div>
  <h3 style="margin-top:14px">الشبهات المسجلة</h3><div id="shblist"><p class="mut">جارٍ التحميل…</p></div>`;
 else if(tab==="shbres")body=`<div class="card"><b>إضافة مورد للردود</b>
  <p class="mut">رابط (Drive أو PDF أو فيديو أو صوت أو YouTube) أو ملف مرفوع، مربوط بشبهة مسجلة أو بموضوع. يتولى الوكيل تفريغه والبحث فيه وتوزيع الاستفادة منه دون نشر.</p>
  <form data-form="shbresadd">
   <label>عنوان المورد</label><input name="t" required maxlength="200" placeholder="مثل: ملفات جهود حزب النور">
   <label>رابط</label><input name="u" type="url" dir="ltr" placeholder="https://">
   <label>أو ارفع ملفات (حتى ٤٥ ميجابايت للملف — الأكبر ارفعه إلى Drive والصق رابطه)</label><input type="file" name="f" multiple accept=".pdf,.doc,.docx,.txt,.md,.mp3,.m4a,.wav,.ogg,.webm,.mp4,.png,.jpg,.jpeg">
   <div class="row"><div><label>يرتبط بشبهة مسجلة (اختياري)</label><select name="to" id="shbresto"><option value="">—</option></select></div>
   <div><label>أو موضوع (اختياري)</label><input name="tp" maxlength="120" placeholder="مثل: شبهات حزب النور"></div></div>
   <label>ملاحظة (اختياري)</label><input name="n" maxlength="300">
   <button class="btn p">حفظ المورد</button> <span id="shbresst" class="mut"></span>
  </form></div>
  <h3 style="margin-top:14px">الموارد المسجلة</h3><div id="shbreslist"><p class="mut">جارٍ التحميل…</p></div>`;
 else body=`<h3>ملف التحديث</h3><p class="mut">كل ما تضيفه أو تعدّله هنا يُحفظ على هذا الجهاز. لنشره للجميع: نزّل «ملف التحديث» وارفعه إلى مجلد <code>updates</code> في مستودع GitHub، فيدمجه الموقع تلقائيًا ويُعاد نشره (التفاصيل في دليل التفعيل).</p>
  <div class="row"><button class="btn p nf" data-act="expUpd">تنزيل ملف التحديث</button><label class="btn nf" style="margin:0">استيراد ملف تحديث<input type="file" id="impf" accept=".json" hidden></label></div>
  <h3 style="margin-top:14px">المضاف والمعدَّل على هذا الجهاز</h3>${LOCAL.catalog.books.map(b=>`<div class="bk"><b>${esc(b.title||b.id)}</b><span>${isArt(b)?"مقال":"كتاب"}${b.edited?" • معدَّل "+b.edited:""}</span> <button class="btn s" data-act="delb" data-id="${b.id}">حذف من الجهاز</button></div>`).join("")||'<p class="mut">لا يوجد.</p>'}<h3 style="margin-top:18px">العمل دون إنترنت</h3><p class="mut">نزّل نصوص المكتبة كلها على هذا الجهاز لتعمل دون إنترنت، وتتحدث تلقائيًا عند الاتصال. الحجم الكلي نحو ${Math.round(lib.books.reduce((s,b)=>s+(b.size||0),0)/1048576)} ميجابايت.</p><button class="btn p" data-act="offline">تنزيل المكتبة للعمل دون إنترنت</button><div id="offst"></div>`;
 if(["pdf","tafrigh","prog","book"].includes(tab)){body='<div id="rdyban" class="rdyban" role="status"></div>'+body;setTimeout(readyBanner,0)}
 view(`<h2>${up?"ركن الرفع":"الإدارة"}</h2><p class="mut">${up?'رفع الكتب والتفريغات والملفات والمجلدات. <a href="#/admin">الإدارة العامة ←</a>':(T0_.some(([k])=>UPT.includes(k))?'<a class="btn s" href="#/uploads">ركن الرفع ←</a>':"")}</p>${Cloud.role==="admin"||GH.token?'<div class="note"><b>صلاحيات الأعضاء:</b> امنح أي عضو صلاحية رفع الكتب، أو تعديل النصوص، أو الكراسات، أو التشجير، أو التحويل والتفريغ، أو تنزيل النص. <a class="btn p s" href="#/perms">🔑 صلاحيات التفويض</a></div>':!isAdmin()&&(Cloud.perms||[]).length?'<p class="note">لك صلاحيات مفوَّضة: '+esc((Cloud.perms||[]).join('، '))+'. تظهر لك أدواتها هنا وفي أقسامها.</p>':''}${Cloud.staff()?'<p><a class="btn p s" href="#/team">مساحة الفريق</a> <a class="btn s" href="#/perms">صلاحيات التفويض</a> <a class="btn s" href="#/challenges">تحدي القراءة</a> <span class="mut">التواصل والمهام والقرارات والاجتماعات (للفريق وحده)</span></p>':""}${ghBox()}<label class="inl"><input type="checkbox" id="adm"${S.admin?" checked":""}> وضع الإدارة (يظهر زر «تعديل النص» في القارئ)</label>
 ${admGrid(T_,tab,!q.t,up)}<div style="margin-top:10px">${body}</div>
 <p class="note">${GH.on?"أنت في وضع الإدارة المباشرة: احذر، فالتعديلات تُنشر للجميع.":"بدون مفتاح المشرف لا يستطيع أحد تغيير المكتبة المنشورة من هذه الصفحة؛ ما يُضاف يبقى على هذا الجهاز حتى يُرفع ملف التحديث."}</p>`);
 $("#adm").onchange=e=>{S.admin=e.target.checked;saveS()};
 if(tab==="tafrigh"&&(q.cont||q.sharh||q.aid)){const F=document.querySelector('[data-form="addtfg"]');if(F){["cont","aid","sharh"].forEach(k=>{if(q[k]&&F.elements[k]&&[...F.elements[k].options||[]].some(o=>o.value===q[k]))F.elements[k].value=q[k]});const n=document.createElement("p");n.className="note";n.textContent="مُعبَّأ من مشروع الشرح: الكتاب المشروح"+(q.cont?" وتكملة السلسلة":"")+(q.aid?" والشيخ":"")+"؛ ارفع التفريغ أو الصقه ثم احفظ.";F.prepend(n)}}
 const impf=$("#impf");if(impf)impf.onchange=async e=>{try{await applyUpdate(JSON.parse(await e.target.files[0].text()));alert("تم الاستيراد");route()}catch(x){alert("ملف غير صالح")}};
 if(tab==="corr"&&Cloud.staff())corrList();if(tab==="notify"&&Cloud.staff())bcList();if(tab==="struct")wireStruct();if(tab==="sharhin")shiInit();if(tab==="shubuhat"||tab==="shbres")SHBADM.init(tab)}
async function newAuthor(fd,key,col){let aid=fd.get(key);if(aid!=="__new")return aid;const n=String(fd.get(key+"new")||"").trim();if(!n)throw new Error("اكتب اسم المؤلف الجديد");
 const ex=lib.authors.find(a=>[a.name].concat(a.aliases||[]).some(x=>norm(x)===norm(n)));if(ex)return ex.id;
 // منع التكرار (ب2-16): اسم قريب من مؤلف قائم يُعرض للتأكيد قبل إنشاء سجل جديد
 const near=typeof MG!=="undefined"&&MG.sameish?lib.authors.find(a=>(!col||bc(a)===col)&&[a.name].concat(a.aliases||[]).some(x=>MG.sameish(x,n))):null;
 if(near&&confirm("يوجد مؤلف باسم قريب: «"+near.name+"». هل هو الشخص نفسه؟\n(موافق: تُنسب المادة إليه، إلغاء: يُنشأ مؤلف جديد)"))return near.id;aid="u_a"+Date.now().toString(36);const au={id:aid,name:n,col:col||"dawah",bio:""};if(GH.on)await ghSaveAuthor(au);else LOCAL.catalog.authors.push(au);return aid}
function splitPages(t,mode,size){t=t.replace(/\r/g,"").trim();if(mode==="mark")return t.split(/\n-{3,}\n|\f/).map(x=>x.trim()).filter(Boolean);
 const ps=[];let cur="";t.split(/\n+/).forEach(par=>{if(cur&&(cur+par).length>size){ps.push(cur.trim());cur=""}cur+=par+"\n"});if(cur.trim())ps.push(cur.trim());return ps}
async function saveItem(meta,pages,toc){if(GH.on)return ghSaveBook(meta,pages,toc);LOCAL.catalog.books=byId(LOCAL.catalog.books,[Object.assign(meta,{n:pages.length,size:JSON.stringify(pages).length,added:meta.added||new Date().toISOString()})]);
 LOCAL.shards[meta.id]={id:meta.id,pages,toc:toc||[]};await DB.set("local",LOCAL);SH.delete(meta.id);merge();renderTicker()}
// وسم «موجّه للطلائع» عند الرفع: tala:t1…t4 مع tala:b/tala:g للبنين أو الفتيات (يقرؤه قسم الطلائع)
const talaTags=fd=>{const t=fd.getAll("tala").map(k=>"tala:"+k);if(t.length&&fd.get("talag"))t.push("tala:"+fd.get("talag"));return t};
async function addBook(f){const fd=new FormData(f);try{let text=String(fd.get("text")||"");const file=fd.get("file");if(file&&file.size)text=await file.text();if(!text.trim())throw new Error("أدخل نص الكتاب");
 const col=fd.get("col"),aid=await newAuthor(fd,"aid",col),pages=splitPages(text,fd.get("split"),+fd.get("size")||1800);
 const toc=String(fd.get("toc")||"").split("\n").map(l=>l.split("|")).filter(x=>x[0]&&+x[1]).map(x=>({t:x[0].trim(),p:+x[1]}));
 const tags=talaTags(fd);if(fd.get("tafrigh"))tags.push("tafrigh");if(fd.get("furqan"))tags.push("furqan:"+fd.get("furqan"));const meta={id:"u"+Date.now().toString(36),title:String(fd.get("title")).trim(),authorId:aid,topicId:fd.get("tid"),col,type:"book",source:String(fd.get("source")||"")};
 if(tags.length)meta.tags=tags;if(fd.get("pdf")){meta.pdf=String(fd.get("pdf")).trim();meta.pdfOffset=+fd.get("off")||0}
 const ck=contKey(fd);if(ck){meta.cont=ck;meta.contVol=+fd.get("vol")||0}
 if(!ck&&!dupOk(meta.title,aid,false))return;
 await saveItem(meta,pages,toc);
 alert("تم حفظ الكتاب ("+pages.length+" صفحة)");f.reset()}catch(e){alert(e.message)}}
// منع تكرار المواد (ب2-16): العنوان نفسه للمؤلف نفسه يُنبَّه عليه، ويُقترح «طبعات الكتاب» للكتب
const dupKey=t=>norm(String(t||"").replace(/[«»"'()\[\]،,.:؛؟!\-–—]/g," ")).replace(/\s+/g," ").trim();
function dupOk(title,aid,art){const k=dupKey(title),hit=CAT.books.concat(ARTS_IDX.map(artFromIdx)).find(b=>b.authorId===aid&&isArt(b)===art&&dupKey(b.setTitle||b.title)===k);
 return!hit||confirm(`يوجد ${art?"مقال":"كتاب"} بالعنوان نفسه للمؤلف نفسه: «${hit.setTitle||hit.title}» (${hit.id}).${art?"":"\nإن كان طبعة أخرى فأضفه من «طبعات الكتاب» في صفحة الكتاب."}\nإضافة سجل جديد رغم ذلك؟`)}
/* ---------- رفع التفريغات (دروس صوتية مفرغة) وتجهيزها ونسبتها إلى الشيخ ---------- */
// يقبل Word (.docx) والنص (.txt/.md) وملفات الترجمة (.srt/.vtt) أو اللصق؛ كل ملف درس مستقل أو فصل في سلسلة واحدة
async function docxText(file){const u=new Uint8Array(await file.arrayBuffer()),dv=new DataView(u.buffer);let e=u.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error("ملف Word غير صالح: "+file.name);
 let o=dv.getUint32(e+16,true);const n=dv.getUint16(e+10,true);
 for(let i=0;i<n;i++){const m=dv.getUint16(o+10,true),cs=dv.getUint32(o+20,true),nl=dv.getUint16(o+28,true),xl=dv.getUint16(o+30,true),cl=dv.getUint16(o+32,true),lo=dv.getUint32(o+42,true),name=new TextDecoder().decode(u.slice(o+46,o+46+nl));
  if(name==="word/document.xml"){const st=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true),raw=u.slice(st,st+cs);
   const xml=m===0?new TextDecoder().decode(raw):await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
   return xml.replace(/<w:tab\/>/g," ").replace(/<w:br[^>]*\/>/g,"\n").replace(/<\/w:p>/g,"\n").replace(/<[^>]+>/g,"").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,"&")}
  o+=46+nl+xl+cl}
 throw new Error("لم يُعثر على نص في ملف Word: "+file.name)}
const tfgFileText=f=>/\.docx$/i.test(f.name)?docxText(f):f.text();
const TFGH=/^(الدرس|المحاضرة|المجلس|الحلقة|اللقاء|الشريط)\s+[^\n]{0,60}$/;
const tfgName=n=>n.replace(/\.[^.]+$/,"").replace(/[_]+/g," ").replace(/\s+/g," ").trim();
function tfgClean(t,o){t=String(t||"").replace(/\r/g,"").replace(/ /g," ");
 if(o.ts){t=t.replace(/^WEBVTT.*$/m,"").split("\n").filter(l=>!/^\s*\d+\s*$/.test(l)&&!/\d{1,2}:\d{2}(:\d{2})?([.,]\d+)?\s*-->/.test(l)).join("\n").replace(/[\[(]?\b\d{1,2}:\d{2}(:\d{2})?\b[\])]?/g,"")}
 if(o.join){const L=t.split("\n").map(x=>x.trim());const out=[];const H=x=>/^#/.test(x)||o.heads&&TFGH.test(x);L.forEach(l=>{if(!l){out.push("");return}const last=out[out.length-1];if(last&&!/[.!؟?:؛»"]$/.test(last)&&!H(last)&&!H(l))out[out.length-1]=last+" "+l;else out.push(l)});t=out.join("\n")}
 if(o.heads)t=t.split("\n").map(l=>TFGH.test(l.trim())?"# "+l.trim():l).join("\n");
 return t.replace(/[ \t]{2,}/g," ").replace(/\n{3,}/g,"\n\n").trim()}
function tfgToc(pages){const toc=[];pages.forEach((p,i)=>p.split("\n").forEach(l=>{if(/^#\s+/.test(l))toc.push({t:l.replace(/^#\s+/,"").trim(),p:i+1})}));return toc}
const tfgPdfs=f=>[...f.querySelector("[name=files]").files].filter(x=>/\.pdf$/i.test(x.name)||x.type==="application/pdf");
async function tfgBuild(f){const fd=new FormData(f),files=[...f.querySelector("[name=files]").files].filter(x=>!tfgPdfs(f).includes(x)),o={ts:!!fd.get("ts"),join:!!fd.get("join"),heads:!!fd.get("heads")},size=+fd.get("size")||1800;
 const parts=[];for(const fl of files)parts.push({name:tfgName(fl.name),text:tfgClean(await tfgFileText(fl),o)});
 const pasted=String(fd.get("text")||"").trim();if(pasted)parts.push({name:String(fd.get("title")||"").trim()||"تفريغ",text:tfgClean(pasted,o)});
 if(!parts.length)throw new Error("اختر ملفات التفريغ أو الصق النص");
 const title=String(fd.get("title")||"").trim(),series=fd.get("mode")==="series"||parts.length===1;
 if(series&&!title&&parts.length>1)throw new Error("اكتب عنوان السلسلة");
 return(series?[{title:title||parts[0].name,text:parts.length>1?parts.map(p=>"# "+p.name+"\n"+p.text).join("\n\n"):parts[0].text}]:parts.map((p,i)=>({title:(title?title+" — ":"")+p.name,text:p.text,no:i+1}))).map(r=>{const pages=splitPages(r.text,"auto",size);return Object.assign(r,{pages,toc:tfgToc(pages)})})}
async function tfgPreview(f){const el=$("#tfgpv"),P=tfgPdfs(f),pv=P.length?`<p><b>${toAr(P.length)} ملف PDF مصور</b> سيُرفع ويُحوَّل إلى نص آليًا ثم يظهر في «التفريغات»: ${P.map(x=>esc(tfgName(x.name))).join("، ")}</p>`:"";
 if(P.length&&P.length===f.querySelector("[name=files]").files.length&&!String(new FormData(f).get("text")||"").trim()){el.innerHTML=pv;return}
 try{const R=await tfgBuild(f);el.innerHTML=pv+`<p><b>${toAr(R.length)} ${R.length>1?"سجلات":"سجل"}</b> سيُحفظ ${R.length>1?"كل منها":""} في «التفريغات» منسوبًا إلى المؤلف المختار:</p>`+R.map(r=>`<div class="bk"><b>${esc(r.title)}</b><span>${toAr(r.pages.length)} صفحة • ${toAr(r.toc.length)} عنوان في الفهرس</span><small class="mut">${esc(r.pages[0].slice(0,220))}…</small></div>`).join("")}catch(e){el.innerHTML=`<p class="note">${esc(e.message)}</p>`}}
async function addTafrigh(f){const fd=new FormData(f),st=$("#tfgst"),P=tfgPdfs(f),onlyPdf=P.length&&P.length===f.querySelector("[name=files]").files.length&&!String(fd.get("text")||"").trim();try{const R=onlyPdf?[]:await tfgBuild(f),col=fd.get("col"),aid=await newAuthor(fd,"aid",col);
 const base={authorId:aid,topicId:fd.get("tid"),col,type:"book",tags:["tafrigh"].concat(fd.get("furqan")?["furqan:"+fd.get("furqan")]:[]),source:["تفريغ دروس صوتية",fd.get("by")&&"فرّغه: "+String(fd.get("by")).trim(),fd.get("date")&&"أُلقي في "+fd.get("date")].filter(Boolean).join(" — ")};
 if(fd.get("audio"))base.audio=String(fd.get("audio")).trim();if(fd.get("sharh"))base.sharh=fd.get("sharh");const mt=String(fd.get("matn")||"").split(/\s+[—-]\s+/);if(!base.sharh&&mt[0].trim()){base.matn=mt[0].trim();if(mt[1])base.matnA=mt[1].trim()}const cont=String(fd.get("cont")||"");
 for(const r of R)if(!dupOk(r.title,aid,false))return;
 // التفريغات المصورة: تُرفع إلى طابور التحويل بإعدادات التفريغ نفسها (النسبة والمصدر والتسجيل والكتاب المشروح)
 if(P.length){if(!GH.on)throw new Error("رفع التفريغات المصورة يحتاج تفعيل الإدارة المباشرة (مفتاح المشرف).");const big=P.filter(x=>x.size>45*1048576);if(big.length)throw new Error("ملفات أكبر من 45 ميجابايت: "+big.map(x=>x.name).join("، "));
  const ttl=String(fd.get("title")||"").trim(),ser=P.length>1&&fd.get("mode")==="series"&&ttl,sid="ut"+Date.now().toString(36);
  for(let i=0;i<P.length;i++){const nm=tfgName(P[i].name),cfg={title:P.length===1&&ttl?ttl:nm,authorId:aid,author:A(aid).name,topic:fd.get("tid"),col,ocr:true,tags:base.tags,source:base.source};
   if(base.audio)cfg.audio=base.audio;if(base.sharh)cfg.sharh=base.sharh;if(base.matn)cfg.matn=base.matn;if(cont)cfg.cont=cont;else if(ser)Object.assign(cfg,{set:sid,setTitle:ttl,vol:i+1,title:ttl+" — "+nm});
   await pdfUpload(P[i],"up"+Date.now().toString(36)+i,cfg,t=>{st.textContent=t})}
  if(!R.length){st.textContent="";alert(`رُفع ${toAr(P.length)} ${P.length>1?"ملفات":"ملف"} PDF، وبدأ تحويلها إلى نص على خوادم GitHub (نحو دقيقة لكل 10–15 صفحة)، ثم تظهر في «التفريغات» منسوبة إلى ${A(aid).name} ✓`);f.reset();$("#tfgpv").innerHTML="";return}}
 const stamp=Date.now().toString(36),metas=R.map((r,i)=>Object.assign({id:"u"+stamp+(R.length>1?"-"+(i+1):""),title:r.title},base,R.length>1?{set:"u"+stamp,setTitle:String(fd.get("title")||"").trim()||r.title,vol:i+1,vols:R.length}:{}));
 st.textContent="جارٍ الحفظ…";
 if(GH.on){const files=R.map((r,i)=>{const sh={id:metas[i].id,pages:r.pages,toc:r.toc},s=JSON.stringify(sh);metas[i].n=r.pages.length;metas[i].size=s.length;metas[i].added=today();SH.set(metas[i].id,sh);return{path:"data/books/"+metas[i].id+".json",text:s}});
  await GH.batch(files,"تفريغات: "+(fd.get("title")||metas[0].title),t=>{st.textContent=t});
  await GH.editJSON("data/catalog.json",c=>{const ids=new Set(metas.map(m=>m.id));if(cont)metas.forEach(m=>serCont(c,cont,m));c.books=c.books.filter(b=>!ids.has(b.id)).concat(metas);c.version=Date.now();return c},"فهرس التفريغات: "+(fd.get("title")||metas[0].title),true);
  CAT.books=CAT.books.filter(b=>!metas.some(m=>m.id===b.id)).concat(metas);merge();renderTicker()}
 else for(let i=0;i<R.length;i++)await saveItem(metas[i],R[i].pages,R[i].toc);
 st.textContent="";alert(`حُفظ ${R.length>1?R.length+" دروس":"التفريغ"} في «التفريغات» ✓`);f.reset();$("#tfgpv").innerHTML=""}catch(e){st.textContent="";alert(e.message)}}
async function addArticle(f){const fd=new FormData(f);try{const text=String(fd.get("text")||"").trim();if(!text)throw new Error("أدخل نص المقال");const aid=await newAuthor(fd,"aid","dawah");if(!dupOk(fd.get("title"),aid,true))return;
 const pages=text.length>7000?splitPages(text,"auto",5000):[text];
 await saveItem(Object.assign({id:"u"+Date.now().toString(36),title:String(fd.get("title")).trim(),authorId:aid,topicId:fd.get("tid"),col:"dawah",type:"article",date:fd.get("date")||today(),url:String(fd.get("url")||"")},talaTags(fd).length?{tags:talaTags(fd)}:{}),pages,[]);
 alert("تم حفظ المقال");f.reset()}catch(e){alert(e.message)}}
function matchAuthor(name){if(!name)return"";const n=norm(name).replace(/^(الشيخ|د\.?|الدكتور|م\.?|أ\.?)\s*/,"");return(lib.authors.find(a=>norm(a.name).includes(n)||n.includes(norm(a.name).replace(/^الشيخ\s*/,"")))||{}).id||""}
function matchTopic(cat){if(!cat)return"at1";const parts=String(cat).split(/[›>\/|]/).map(s=>norm(s.trim())).reverse();for(const p of parts){const t=lib.topics.find(t=>t.for==="articles"&&norm(t.name)===p);if(t)return t.id}return"at1"}
function vTarajim(q){q=q||{};const tab=q.t==="aam"?"aam":"dawah",s=(q.q||"").trim(),ws=s?norm(s).split(/\s+/).filter(Boolean):[];
 const hit=a=>!ws.length||ws.every(w=>norm(a.name+" "+((tj(a.id)||{}).brief||a.bio||"")).includes(w));
 const tabs=`<div class="tabs" role="tablist">${[["dawah","مشايخ الدعوة السلفية بمصر"],["aam","تراجم عامة"]].map(([k,l])=>`<a role="tab" aria-selected="${tab===k}" href="#/tarajim${k==="aam"?"?t=aam":""}">${l}</a>`).join("")}</div>
 <form class="stepper" data-form="tjq"><input type="hidden" name="t" value="${tab}"><input name="q" type="search" value="${esc(s)}" placeholder="ابحث بالاسم"><button class="btn p">بحث</button></form>`;
 const av=a=>`<span class="av">${esc(a.name.replace(/^(الشيخ|الإمام|الحافظ|العلامة|شيخ الإسلام|الدكتور|د\.)\s*/,"").trim()[0]||"")}</span>`;
 if(tab==="dawah"){
  const det=sheikhs().map(A).filter(hit);
  const rest=lib.authors.filter(a=>(a.col||"dawah")==="dawah"&&!a.mergedInto&&!tj(a.id)&&!NONPERSON.test(a.name)&&hit(a)).map(a=>[a,counts(a.id)]).filter(([,c])=>c.books+c.arts+c.fatwas>0).sort((x,y)=>(y[1].books*20+y[1].arts+y[1].fatwas)-(x[1].books*20+x[1].arts+x[1].fatwas));
  return view(`<h2>التراجم</h2><p class="mut">تعريف بمشايخ الدعوة السلفية بمصر وجهودهم العلمية والدعوية، وتراجم أئمة المكتبة العامة من كتب التراجم. اضغط مطولًا على اسم أي مؤلف في الموقع لترى تعريفه الموجز.</p>${tabs}
  ${det.length?`<h3>تراجم مفصلة</h3><div class="tgrid">${det.map(a=>{const t=tj(a.id);return`<a class="tcard" href="#/tarjama/${a.id}">${av(a)}<b>${esc(a.name)}</b><p>${esc(t.brief)}</p><em>${countLine(a.id)}</em></a>`}).join("")}</div>`:""}
  ${rest.length?`<h3>مشايخ وكتّاب مكتبة الدعوة</h3><p class="mut">تُستكمل تراجمهم المفصلة تباعًا من مصادر موثقة تراجعها الإدارة.</p><div class="tgrid">${rest.map(([a])=>`<a class="tcard" href="#/author/${a.id}" data-author="${a.id}">${av(a)}<b>${esc(a.name)}</b>${a.bio?`<p>${esc(a.bio.slice(0,160))}</p>`:""}<em>${countLine(a.id)}</em></a>`).join("")}</div>`:""}
  ${!det.length&&!rest.length?'<p class="mut">لا نتائج.</p>':""}<p class="note">${esc(TJ.note||"")}</p>`)}
 if(tab==="aam"&&q.m!=="lib")return vA3lam(q,tabs);
 const im=lib.authors.filter(a=>a.col==="turath"&&!a.mergedInto&&hit(a)).sort((x,y)=>(parseInt(x.died)||9999)-(parseInt(y.died)||9999));
 view(`<h2>التراجم</h2><p><a href="#/tarajim?t=aam">← موسوعة أعلام المسلمين</a></p><p class="mut">أئمة المكتبة العامة مرتبون بسنة الوفاة، ولكل إمام كتبه في المكتبة وترجمته منقولة بنصها من كتب التراجم المحفوظة فيها (سير أعلام النبلاء، وتهذيب التهذيب، والإصابة…). وللبحث في نحو ستين ألف علم وراوٍ: <a href="#/alam">التعريف بالأعلام والرواة</a>.</p>${tabs}
 <div class="tgrid">${im.map(a=>`<div class="tcard">${av(a)}<b><a href="#/author/${a.id}" data-author="${a.id}">${esc(a.name)}</a></b>${a.died?`<p class="mut">ت ${esc(String(a.died))}${/هـ/.test(a.died)?"":"هـ"}</p>`:""}${a.bio?`<p>${esc(a.bio.slice(0,160))}</p>`:""}<em>${countLine(a.id)}</em><a class="btn s nf" href="#/alam?q=${encodeURIComponent(a.name.replace(/^(الإمام|الحافظ|العلامة|شيخ الإسلام|الشيخ)\s*/,""))}">ترجمته في كتب التراجم</a></div>`).join("")||'<p class="mut">لا نتائج.</p>'}</div>`)}
/* التدقيق الحديثي (تخريج أحاديث الكتاب): data/takhrij/<الكتاب>.json من tools/takhrij.py — مواضع كل حديث في كتب السنة بالمكتبة
   بالمطابقة النصية، وعزو المؤلف، وحكم الترمذي إن ورد؛ ولا حكم من خارج المصادر، وما لم يوجد يُعلَّم للمراجعة. */
const TKH=new Map();const tkhGet=id=>{if(!TKH.has(id))TKH.set(id,fetch("data/takhrij/"+id+".json?v="+((B(id)||{}).tkh||"")).then(r=>r.ok?r.json():null).catch(()=>null));return TKH.get(id)};
async function vTakhrij(q,id){const b=B(id);view('<p class="mut">جارٍ تحميل التخريج…</p>');const d=await tkhGet(id);if(!d||!b)return view('<p class="note">لا يوجد تخريج لهذا الكتاب بعد.</p>');
 const f=q.f||"",L=d.items.filter(x=>f==="nf"?x.nf:f==="ok"?!x.nf:true),SN=(d.items.length&&d.items[0])||{};
 view(`<p><a href="#/book/${esc(id)}/1">← ${esc(b.setTitle||b.title)}</a></p><h2>تخريج أحاديث «${esc(b.setTitle||b.title)}»</h2>
 <p class="mut">${toAr(d.n)} حديثًا مرفوعًا في الكتاب، وُجدت مواضع ${toAr(d.found)} منها في كتب السنة بالمكتبة (الصحيحين والسنن والمسند والموطأ وغيرها) بالمطابقة النصية، مع عزو المؤلف وحكم الترمذي إن ورد في جامعه. لا يُذكر حكم من خارج المصادر؛ وما لم يُعثر عليه بلفظه يحتاج مراجعة يدوية (قد يكون بلفظ آخر أو في كتاب ليس في المكتبة). آخر تحديث ${esc(d.at)}.</p>
 <nav class="chips">${[["","الكل ("+toAr(d.n)+")"],["ok","وُجدت مواضعه ("+toAr(d.found)+")"],["nf","للمراجعة ("+toAr(d.n-d.found)+")"]].map(([k,l])=>`<a class="chip${f===k?" x":""}" href="#/takhrij/${esc(id)}${k?"?f="+k:""}">${l}</a>`).join("")}</nav>
 ${L.map(x=>`<div class="tkh${x.nf?" nf":""}"><p class="tkht">«${esc(x.t)}»</p><p class="mut"><a href="#/book/${esc(id)}/${x.p}">في الكتاب: ص ${toAr(x.p)}</a>${x.cite?` • عزو المؤلف: ${esc(x.cite)}`:""}</p>
  ${x.loc.length?`<div class="tkhl"><b>مواضعه في المكتبة:</b> ${x.loc.map(l=>`<a href="#/book/${esc(l[2])}/${l[3]}">${esc(l[1])} (ص ${toAr(l[3])})</a>`).join("، ")}</div>`:'<p class="warn">لم يُعثر عليه بلفظه في كتب السنة بالمكتبة — يحتاج مراجعة.</p>'}
  ${x.g&&x.g.length?`<p class="tkhg">${esc(x.g[0])} <a href="#/book/${esc(x.g[1])}/${x.g[2]}">(الموضع)</a></p>`:""}</div>`).join("")||'<p class="mut">لا نتائج.</p>'}`)}
/* موسوعة أعلام المسلمين (التراجم العامة): من «سير أعلام النبلاء» مرتبة زمنيًّا بالقرون (بحسب طبقات الذهبي)، أو موضوعيًّا بالفنون،
   لكل علم ترجمة موجزة بنصها وموضعها، ومراجع للتوسع من كتب التراجم والجرح والتعديل في المكتبة (data/a3lam من tools/a3lam.py). */
const A3={ix:null,c:new Map()};
const a3get=async c=>{if(!A3.c.has(c))A3.c.set(c,fetch("data/a3lam/c"+c+".json").then(r=>r.ok?r.json():[]).catch(()=>[]));return A3.c.get(c)};
const CENT=["","القرن الأول","القرن الثاني","القرن الثالث","القرن الرابع","القرن الخامس","القرن السادس","القرن السابع"];
async function vA3lam(q,tabs){
 if(!A3.ix){try{A3.ix=await (await fetch("data/a3lam/_index.json")).json()}catch(e){A3.ix={fields:[],c:{}}}}
 const F=A3.ix.fields||[],FL=k=>(F.find(x=>x[0]===k)||[k,k])[1],s=(q.q||"").trim(),ws=s?norm(s).split(/\s+/).filter(Boolean):[],c=+q.c||(ws.length?0:1),f=q.f||"",o=q.o==="f"?"f":"t";
 const u=x=>{const p=new URLSearchParams(Object.assign({t:"aam"},{c:q.c||"",f,o,q:s},x));[...p.keys()].forEach(k=>!p.get(k)&&p.delete(k));return"#/tarajim?"+p};
 view(`<h2>التراجم</h2>${tabs.replace(/<form[\s\S]*<\/form>/,"")}<p class="mut">موسوعة أعلام المسلمين: ${toAr(Object.values(A3.ix.c).reduce((n,x)=>n+x.n,0))} علمًا من «سير أعلام النبلاء» للذهبي، مرتبين زمنيًّا بطبقاتهم أو موضوعيًّا بفنونهم، ولكل علم ترجمة موجزة بنصها وموضعها، ومراجع للتوسع في كتب التراجم والجرح والتعديل بالمكتبة. <a href="#/tarajim?t=aam&m=lib">أئمة المكتبة العامة ومؤلفاتهم</a> • <a href="#/alam">البحث في ستين ألف علم وراوٍ</a></p>
 <div class="tabs sub" role="tablist">${[["t","الترتيب الزمني"],["f","الترتيب الموضوعي"]].map(([k,l])=>`<a role="tab" aria-selected="${o===k}" href="${u({o:k})}">${l}</a>`).join("")}</div>
 <nav class="chips a3c">${CENT.slice(1).map((n,i)=>`<a class="chip${c===i+1?" x":""}" href="${u({c:i+1})}">${n} <small>${toAr((A3.ix.c[i+1]||{}).n||0)}</small></a>`).join("")}<a class="chip${!c?" x":""}" href="${u({c:"",q:s||""})}">كل القرون</a></nav>
 <nav class="chips a3f"><a class="chip${!f?" x":""}" href="${u({f:""})}">كل الفنون</a>${F.map(([k,l])=>`<a class="chip${f===k?" x":""}" href="${u({f:k})}">${esc(l)}</a>`).join("")}</nav>
 <form class="stepper" data-form="a3q"><input name="q" type="search" value="${esc(s)}" placeholder="ابحث باسم العلم أو لقبه أو بلده"><button class="btn p">بحث</button></form>
 <div id="a3l" class="mut">جارٍ التحميل…</div>`);
 const cs=c?[c]:[1,2,3,4,5,6,7],all=(await Promise.all(cs.map(a3get))).flatMap((L,i)=>L.map(z=>Object.assign({c:cs[i]},z)));
 let L=all.filter(z=>(!f||z.f.includes(f))&&(!ws.length||ws.every(w=>norm(z.n+" "+z.x).includes(w))));
 if(ws.length){const sc=z=>{const n=norm(z.n);return(ws.every(w=>n.includes(w))?2:0)+(n.startsWith(ws[0])||n.includes(" "+ws[0])?1:0)};L=L.map(z=>[sc(z),z]).sort((a,b)=>b[0]-a[0]||a[1].c-b[1].c).map(x=>x[1])}
 const el=$("#a3l");if(!el)return;el.className="";
 const card=z=>`<div class="a3"><b>${esc(z.n)}</b><div class="a3m">${z.f.filter(x=>x!=="other").map(x=>`<span class="tag">${esc(FL(x))}</span>`).join("")}<span class="mut">${CENT[z.c]} تقريبًا</span></div><p>${esc(z.x)}</p>
  <div class="a3r"><span class="mut">مراجع للتوسع:</span> <a href="#/book/${esc(z.b)}/${z.p}">سير أعلام النبلاء ${esc(z.pl||"")}</a>${(z.r||[]).map(r=>` • <a href="#/book/${esc(r[1])}/${r[2]}">${esc(r[0].replace(/ ل.*$/,""))} ${esc(r[3]||"")}</a>`).join("")} • <a href="#/alam?q=${encodeURIComponent(z.n)}">كل ما ورد عنه في المكتبة</a>${A3D?` • <a href="${A3D(z.n)}" target="_blank" rel="noopener">ترجمته في الدرر السنية ↗</a>`:""}</div></div>`;
 const PER=60,pg=Math.max(1,+q.pg||1),pages=Math.ceil(L.length/PER);
 let body;
 if(o==="f"){const g=new Map();L.forEach(z=>{const k=z.f[0];if(!g.has(k))g.set(k,[]);g.get(k).push(z)});body=[...g.entries()].sort((a,b)=>F.findIndex(x=>x[0]===a[0])-F.findIndex(x=>x[0]===b[0])).map(([k,l])=>`<details class="a3g"${f||ws.length?" open":""}><summary><b>${esc(FL(k))}</b> <span class="mut">(${toAr(l.length)})</span></summary>${l.slice(0,f||ws.length?400:40).map(card).join("")}${l.length>(f||ws.length?400:40)?`<p><a class="btn s" href="${u({f:k})}">عرض الكل</a></p>`:""}</details>`).join("")}
 else body=L.slice((pg-1)*PER,pg*PER).map((z,i,arr)=>(i===0||arr[i-1].c!==z.c?`<h3 class="a3h">${CENT[z.c]}</h3>`:"")+card(z)).join("")+(pages>1?`<div class="pgn">${pg>1?`<a class="btn s" href="${u({pg:pg-1})}">السابقة</a>`:""}<span class="mut">صفحة ${toAr(pg)} من ${toAr(pages)}</span>${pg<pages?`<a class="btn s" href="${u({pg:pg+1})}">التالية</a>`:""}</div>`:"");
 el.innerHTML=`<p class="mut">${toAr(L.length)} علمًا${c?" في "+CENT[c]:""}${f?" • "+esc(FL(f)):""}. القرن تقريبي بحسب طبقات الذهبي، والمراجع الإضافية مطابقة بالاسم فتُراجع.</p>`+(body||'<p class="mut">لا نتائج.</p>')}
// الدرر السنية ترفض الجلب الآلي (403)، فالرابط بحث عن العلم داخل موقعها يفتحه القارئ بنفسه
const A3D=n=>"https://www.google.com/search?q="+encodeURIComponent("site:dorar.net "+n.split(" ").slice(0,5).join(" "));
document.addEventListener("submit",e=>{const f=e.target;if(!f.dataset||f.dataset.form!=="a3q")return;e.preventDefault();e.stopImmediatePropagation();const v=f.q.value.trim();location.hash="#/tarajim?t=aam"+(v?"&q="+encodeURIComponent(v):"")},true);
document.addEventListener("submit",e=>{const f=e.target;if(!f.dataset||f.dataset.form!=="tjq")return;e.preventDefault();e.stopImmediatePropagation();const p=new URLSearchParams();if(f.t.value==="aam")p.set("t","aam");if(f.q.value.trim())p.set("q",f.q.value.trim());go("#/tarajim"+(p+""?"?"+p:""))},true);
function vTarjama(id){const a=A(id),t=tj(id);if(!t)return vAuthor(id,{});
 const c=counts(id),art=t.article&&B(t.article);
 view(`<div class="tj"><div class="tj-h"><span class="av big">${esc(a.name.replace(/^الشيخ\s*/,"").trim()[0]||"")}</span><div><h1>${esc(a.name)}</h1>${t.born?`<p class="mut">المولد: ${esc(t.born)}</p>`:""}</div></div>
 <p class="brief">${esc(t.brief)}</p>
 <div class="row" style="margin:6px 0 14px">${c.books?`<a class="btn nf" href="#/author/${id}?k=books">كتبه (${c.books})</a>`:""}${c.arts?`<a class="btn nf" href="#/articles?a=${id}">مقالاته (${c.arts})</a>`:""}${c.fatwas?`<a class="btn nf" href="#/fatawa?a=${id}">فتاواه (${c.fatwas})</a>`:""}${art?`<a class="btn nf" href="#/book/${art.id}/1">الترجمة كاملة كما في صوت السلف</a>`:""}<a class="btn s nf" href="#/ask?a=${id}">اسأل المكتبة عن كتبه</a></div>
 ${t.sections.map(([h,body])=>`<section class="tj-s"><h3>${esc(h)}</h3><ul>${body.split("\n").map(l=>`<li>${esc(l)}</li>`).join("")}</ul></section>`).join("")}
 <section class="tj-s"><h3>المصادر</h3><ul>${t.sources.map(([n,u])=>`<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join("")}</ul></section>
 <p class="note">${esc(TJ.note||"")}</p><p><a href="#/tarajim">← كل التراجم</a></p></div>`)}

/* ---------- تنبيه عابر ---------- */
const linkify=h=>h.replace(/https?:\/\/[^\s<]+/g,u=>`<a href="${u}" target="_blank" rel="noopener">${u.length>48?u.slice(0,45)+"…":u}</a>`);
const KINDN={book:"كتاب جديد في المكتبة",article:"مقال",fatwa:"فتوى",statement:"بيان"};
/* تاريخ المادة المقتبسة من المكتبة في «منشورات» (طلب المدير ٢٩ نوفمبر): تاريخ صدورها الأصلي ظاهرًا، لا تاريخ إضافتها للمكتبة،
   حتى لا يُظن البيان أو الفتوى القديمة حديثة؛ وإن لم يثبت تاريخ صدورها قيل ذلك صراحة (ويستدركه tools/fill-dates.js من صفحتها الأصلية) */
const actIss=b=>/^\d{4}-\d{2}/.test(b.date||"")?String(b.date).slice(0,10):"";
function actWhen(b){const iss=actIss(b),ad=b.added?String(b.added).slice(0,10):"";
 if(iss)return"صدر في "+fmtDate(iss)+(ad&&ad!==iss?" • أُضيف إلى المكتبة "+ago(ad):"");
 return ad?"أُضيف إلى المكتبة "+ago(ad):""} // وغياب تاريخ الصدور تقوله شارة actBadge داخل البطاقة
function actBadge(b){if(kindOf(b)==="book")return"";const iss=actIss(b);
 return iss?`<span class="pdate">📅 تاريخ ${({article:"المقال",fatwa:"الفتوى",statement:"البيان"})[kindOf(b)]||"الصدور"}: ${esc(fmtDate(iss))}</span>`:`<span class="pdate und">تاريخ صدوره الأصلي غير مثبت</span>`}
/* مقتطف المادة في «منشورات» (طلب المدير ٢٩ نوفمبر): فقرات كاملة المعنى من صلبها، لا افتتاحيتها؛ يُحذف العنوان المكرر في أولها
   والبسملة وخطبة الحاجة («الحمد لله… أما بعد»)، ثم تؤخذ فقرات تامة حتى نحو ٧٠٠ حرف، وإن طالت الأولى قُطعت عند آخر جملة تامة */
function leadClean(t,title){t=String(t||"").trim();const nt=s=>String(s).replace(/[ً-ْـ«»"'():.،]/g,"").replace(/\s+/g," ").trim();
 const first=t.split("\n")[0];if(title&&nt(first)&&nt(title).startsWith(nt(first).slice(0,60)))t=t.slice(first.length).trim();
 const t0=t;t=t.replace(/^(?:بسم الله الرحمن الرحيم|بسم الله)\s*[.،]?\s*/,"");
 t=t.replace(/^(?:إن\s+)?و?الحمد لله[\s\S]{0,500}?(?:أما بعد|وبعد)\s*[؛:،.]?\s*/,"");
 if(t!==t0)t=t.replace(/^ف(?=[ء-ي]{2})/,"");return t.trim()}
function wholeParas(t,max=700){const ps=String(t||"").split(/\n+/).map(x=>x.trim()).filter(x=>x.length>1);let out="";
 for(const p of ps){if(!out){if(p.length<=max){out=p;continue}const cut=p.slice(0,max),m=cut.match(/^[\s\S]*[.؟!](?=\s|$)/);return(m&&m[0].length>200?m[0]:cut.replace(/\s+\S*$/,"")+"…")}
  if(out.length>=300||out.length+p.length+1>max)break;out+="\n"+p}return out}
function postText(x){if(!x.act)return x.text||"";const b=x.b;if(kindOf(b)==="book")return(b.card&&b.card.summary)||"";if(!b.pages)return"";
 const clean=t=>plain(t||"").replace(/-*\s*NO PAGE\s*NO\s*-*/gi," ").replace(/[ \t]+/g," ").trim();if(isArt(b))return wholeParas(leadClean(clean(b.pages[0]),b.title))||clean(b.pages[0]);
 return b.pages.slice(0,25).map(clean).find(t=>t.length>350&&!/(ت|هاتف|فاكس)\s*:\s*\d{5}|رقم الإيداع|الطبعة|حقوق الطبع/.test(t.slice(0,300)))||clean(b.pages[0])}
// نوع مصدر المنشور (طلب المدير، ٢٧ نوفمبر): كتاب أو مقال أو فتوى أو بيان أو تفريغ أو منشور فيسبوك
const PSRC={b:["📖","كتاب"],a:["📰","مقال"],f:["❓","فتوى"],s:["📜","بيان"],t:["🎙️","تفريغ"],fb:["ⓕ","منشور فيسبوك"],p:["✍️","منشور"]};
function postSrcK(x){const b=x.act?x.b:x.fw?B(x.fw.b):null;if(b)return isTranscript(b)?"t":({book:"b",article:"a",fatwa:"f",statement:"s"})[kindOf(b)]||"b";if(x.fw)return x.fw.k==="f"?"f":x.fw.k==="a"?"a":"b";if(isFbPost(x))return"fb";if(x.member&&x.quote)return"b";return"p"}
const postSrcBadge=x=>{const k=postSrcK(x),[i,t]=PSRC[k];return`<span class="psrc psrc-${k}" title="نوع المصدر: ${t}"><i aria-hidden="true">${i}</i>${t}</span>`};
// لقطة أسماء وصور من فهرس الإصدار العام، بلا تراجم أو بيانات حسابات. لا تُستخدم خارج «منشورات».
const POSTS_AUTHOR_SNAPSHOT=new Map([["a1",["الشيخ محمد إسماعيل المقدم","assets/authors/a1.jpg?v=mvl6qs78"]],["a10",["حزب النور","assets/authors/a10.jpg?v=mwx5yrda"]],["a11",["الشيخ سعيد محمود","assets/authors/a11.jpg?v=mwx6ektd"]],["a12",["الشيخ علاء بكر","assets/authors/a12.jpg?v=mvqtpkbx"]],["a2",["الشيخ ياسر برهامي","assets/authors/a2.jpg?v=mvl6f3b3"]],["a3",["الشيخ أحمد حطيبة","assets/authors/a3.jpg?v=mvl8symw"]],["a4",["الشيخ أحمد فريد","assets/authors/a4.jpg?v=mvl8p07k"]],["a5",["الشيخ سعيد عبدالعظيم","assets/authors/a5.jpg?v=mvl8veix"]],["a6",["الشيخ عبد المنعم الشحات","assets/authors/a6.jpg?v=mvl93m7z"]],["a7",["الشيخ السيد حسين العفاني","assets/authors/a7.jpg?v=mvl97pun"]],["a8",["صوت السلف"]],["a9",["الدعوة السلفية","assets/authors/a9.jpg?v=mwzav386"]],["ad_afifi",["عبد الرزاق عفيفي"]],["ad_ashakir",["أحمد محمد شاكر"]],["ad_badis",["عبد الحميد بن باديس"]],["ad_basha",["عبد الرحمن رأفت الباشا"]],["ad_bennabi",["مالك بن نبي"]],["ad_dct_11218",["حافظ إبراهيم"]],["ad_harun",["عبد السلام محمد هارون"]],["ad_hilmi",["مصطفى حلمي"]],["ad_ibrahimi",["محمد البشير الإبراهيمي"]],["ad_jazairi",["أبو بكر جابر الجزائري"]],["ad_jundi",["أنور الجندي"]],["ad_khidr",["محمد الخضر حسين"]],["ad_kurdali",["محمد كرد علي"]],["ad_manfaluti",["مصطفى لطفي المنفلوطي"]],["ad_mshakir",["محمود محمد شاكر"]],["ad_muhibb",["محب الدين الخطيب"]],["ad_nadwi",["أبو الحسن علي الحسني الندوي"]],["ad_rafii",["مصطفى صادق الرافعي"]],["ad_rida",["محمد رشيد رضا"]],["ad_sirjani",["راغب السرجاني"]],["ad_t1",["الواحدي"]],["ad_t108",["الزمخشري"]],["ad_t1097",["عباس حسن"]],["ad_t1111",["عبد المتعال الصعيدي"]],["ad_t1472",["الأشموني، أبو الحسن"]],["ad_t1499",["ابن السراج"]],["ad_t1529",["عبد العليم إبراهيم"]],["ad_t1685",["ابن الحاجب"]],["ad_t1759",["الخطيب أبو زكريا التبريزي"]],["ad_t1763",["خالد الأزهري"]],["ad_t178",["عبد الرحمن المعلمي اليماني"]],["ad_t1795",["بدر الدين الدماميني"]],["ad_t1985",["ابن عصفور"]],["ad_t2012",["علي الجارم"]],["ad_t2283",["امرؤ القيس"]],["ad_t2774",["السبكي، بهاء الدين"]],["ad_t2825",["بدر الدين ابن مالك"]],["ad_t352",["الرضي الأستراباذي"]],["ad_t7",["الجلال السيوطي"]],["ad_t768",["المرزوقي"]],["ad_t784",["أبو علي القالي"]],["ad_t797",["عبد القادر البغدادي"]],["ad_t804",["ابن الأثير، ضياء الدين أبو الفتح"]],["ad_t811",["أبو الحسن ابن طباطبا"]],["ad_t814",["المفضل الضبي"]],["ad_t817",["الأصمعي"]],["ad_t839",["ابن رشيق القيرواني"]],["ad_t843",["قدامة بن جعفر"]],["ad_t864",["الأخفش الأوسط"]],["ad_t883",["الخليل بن أحمد الفراهيدي"]],["ad_t886",["السكاكي"]],["ad_t915",["الصبان"]],["ad_t951",["الزوزني، أبو عبد الله"]],["ad_tanahi",["محمود محمد الطناحي"]],["ad_tantawi",["علي الطنطاوي"]],["ad_ws_ws-hassan",["حسان بن ثابت"]],["ad_ws_ws-shawqi",["أحمد شوقي"]],["ad_zeno",["محمد بن جميل زينو"]],["iw_ابوبكراحمدبنالحسينبنعليا",["أبو بكر أحمد بن الحسين بن علي البيهقي"]],["iw_احمدبنعبدالحليمبنتيميةال",["أحمد بن عبد الحليم بن تيمية الحراني"]],["iw_موفقالدينعبداللهبناحمدبن",["موفق الدين عبد الله بن أحمد بن قدامة المقدسي"]],["ix1a190b3e31a",["مركز سلف للبحوث والدراسات"]],["ix1a190b3e334",["سالم أحمد الناشي"]],["ix1a190b3e335",["ليلى الخضر"]],["ix1a190b3e336",["مجلة الفرقان الكويتية"]],["ix1a190b3e337",["ناصر نعمه العنيزان"]],["ix1a190b3e338",["عمرو علي"]],["ix1a190b3e339",["عيسى القدومي"]],["ix1a190b3e33a",["د. محمد الحمود النجدي"]],["ix1a190b3e33c",["محمد بن صالح العثيمين"]],["ix1a19c7ca5e3",["أحمد قبلان العازمي"]],["ix1a19c7ca5e4",["د. خالد سلطان السلطان"]],["ix1a19c7ca5e5",["فَتْحي بِن عَبدِ الله المَوْصِليِّ"]],["ix1a19c7ca5e7",["وائل رمضان"]],["ix1a19c7ca5e8",["د. أمير الحداد"]],["ix1a1a07946d4",["إيمان الطويل"]],["ix1a1a07946d6",["عبدالعزيز ابن عبدالله بن باز -رحمه الله-"]],["ix1a1a07946d7",["الشيخ الدكتور صالح بن فوزان الفوزان"]],["ix1a1d700de95",["المحرر المحلي"]],["ix1a1d700de99",["الشيخ الدكتور عبدالكريم بن عبدالله الخضير"]],["ix1a1d700de9a",["اللجنة الدائمة للبحوث العلمية والإفتاء"]],["ix1a1d700de9b",["إسلام ويب — المقالات"]],["ix1a1d700deba",["د. عماد يونس"]],["ix1a1d700debb",["آغيم بكيري"]],["ix1a1d700debc",["أنس بن عبد الرزاق الخليفة"]],["ix1a1d700debd",["د. لطف الله خوجة"]],["ix1a1d700debe",["شريف طه","assets/authors/w109.jpg?v=mwsmrlkg"]],["ix1a1d700debf",["د. أحمد زين النجاح"]],["ix1a1d700dec0",["يوسف سمرين"]],["ix1a1d700dec1",["د. طارق الحمودي"]],["ix1a1d700dec2",["أسامة الهتيمي"]],["ix1a1d700dec3",["عادل خزرون التطواني"]],["ix1a1d700dec4",["اعداد هيئة التحرير"]],["ix1a1d700dec5",["د. سعيد العبد الله"]],["ix1a1d700dec6",["فاطمة عبد الرؤوف"]],["ix1a1d700dec9",["علاء إسماعيل"]],["ix1a1d700deca",["الحضرمي أحمد الطلبة"]],["ix1a1d700decb",["د. عمار صالح موسى"]],["ix1a1d700dece",["د. محمد أبو سلمان الشامي"]],["ix1a1d700ded0",["أ.د. مراد باخريصة"]],["ix1a1d700ded1",["د. صالح حسين الرقب"]],["ix1a1d700ded2",["محمد صلاح الإتربي"]],["ix1a1f7fe8588",["د. طارق الحمودي"]],["ix1a1f7fe8589",["د. محمد بن متعب البشري"]],["ix1a1f7fe8592",["هيثم الكسواني"]],["ix1a1f7fe8593",["د. محمد أبو عمر"]],["ix1a1f952381f",["محمد خليفة صديق"]],["ix1a1f9523827",["الشيخ محمد البهناوي"]],["ix1a1f952382e",["المركز النيجيري للبحوث العربية"]],["ix1a1f952382f",["د.عبد الله بن فهد بن عبد الرحمن العرفج"]],["ix1a1f9523830",["د. عبد الله بن عبد العزيز التويجري"]],["ix1a1f9523831",["أسامة شحادة"]],["ix1a1f9523833",["أحمد رفعت"]],["ix1a1f9523834",["أ. محمد المهدي"]],["ix1a2092ec5de",["عماد عطية"]],["ix1a2280404cc",["موقع الشيخ عبد الرزاق البدر"]],["ix1a2280404f4",["موقع الإمام ابن باز"]],["ix1a2280404f5",["الإسلام سؤال وجواب"]],["ix1a22b261d85",["موقع الشيخ عبد الرحمن البراك"]],["ix1a22b261d8a",["موقع الشيخ عبد الله الخضير"]],["ix1a2306450ec",["موقع الشيخ عبد المحسن العباد"]],["ix1a23064511a",["forqan"]],["ix1a25242425a",["المحرر الشرعي"]],["ix1a25242425f",["الشيخ محمد السنين"]],["ix1a255930a08",["الشيخ إبراهيم الرحيلي"]],["ix1a25c8ee476",["د. محمد صلاح الأتربي"]],["ix1a25c8ee47a",["شادي المغربي"]],["ix1a25c8ee47b",["د. حمدي عبيد"]],["ix1a25e492c93",["د. سلطان العميري"]],["ix1a25e492c96",["إعداد هيئة التحرير"]],["ix1a25e492c9d",["د. عبد الله بريك"]],["ix1a25e492ca1",["ثائر المصري"]],["ix1a2600b1673",["د. دعاء أحمد"]],["ix1a27cf43add",["موقع الشيخ صالح آل الشيخ"]],["ix1a27cf43b7e",["موقع أنا السلفي","assets/authors/ix1a27cf43b7e.jpg?v=my1b1vqt"]],["ta1",["الإمام النووي"]],["ta10",["البيقوني"]],["ta11",["ابن قدامة المقدسي"]],["ta12",["إمام الحرمين الجويني"]],["ta13",["الإمام الطحاوي"]],["ta14",["الإمام البربهاري"]],["ta15",["ابن هشام الأنصاري"]],["ta16",["ابن مالك"]],["ta17",["زين الدين الرازي"]],["ta18",["الماوردي"]],["ta19",["الحافظ ابن كثير"]],["ta2",["شيخ الإسلام ابن تيمية"]],["ta20",["جلال الدين السيوطي"]],["ta21",["موفق الدين محمد بن علي الرحبي"]],["ta3",["الحافظ ابن حجر العسقلاني"]],["ta4",["الشيخ محمد بن عبد الوهاب"]],["ta5",["الشيخ عبد الرحمن السعدي"]],["ta6",["الإمام البخاري"]],["ta7",["الإمام مسلم بن الحجاج"]],["ta8",["الإمام مالك بن أنس"]],["ta9",["ابن الصلاح"]],["ta_26423f73",["أحمد الحملاوي"]],["ta_6650e3ce",["أحمد الهاشمي"]],["ta_68d6d79e",["عبد القاهر الجرجاني"]],["ta_96496083",["الزبيدي"]],["ta_9f04a04f",["الفيومي"]],["ta_abdulmalikqasim",["عبد الملك بن محمد القاسم"]],["ta_abucawana",["أبو عوانة الإسفراييني"]],["ta_abudawud",["أبو داود السجستاني"]],["ta_abukhaythama",["أبو خيثمة زهير بن حرب"]],["ta_abuyacla",["أبو يعلى الموصلي"]],["ta_abuzurahdimashqi",["أبو زرعة الدمشقي"]],["ta_ahdal",["أحمد بن يوسف الأهدل"]],["ta_ajurri",["الآجري"]],["ta_alai",["صلاح الدين العلائي"]],["ta_albani",["محمد ناصر الدين الألباني"]],["ta_amidi",["أبو القاسم الآمدي"]],["ta_askari",["أبو هلال العسكري"]],["ta_awfi",["طه بن محمد العوفي"]],["ta_azami",["محمد ضياء الرحمن الأعظمي"]],["ta_baghawi",["البغوي"]],["ta_bakrabuzayd",["بكر أبو زيد"]],["ta_banna",["أحمد عبد الرحمن البنا الساعاتي"]],["ta_bayhaqi",["الإمام البيهقي"]],["ta_bazzar",["البزار"]],["ta_buhuti",["البهوتي"]],["ta_burnu",["محمد صدقي البورنو"]],["ta_c78b2b81",["الخطيب القزويني"]],["ta_cabdghanimaqdisi",["الحافظ عبد الغني المقدسي"]],["ta_cabdrazzaq",["عبد الرزاق الصنعاني"]],["ta_cazimabadi",["العظيم آبادي"]],["ta_d2eeb0df",["نصر الهوريني"]],["ta_daraqutni",["الدارقطني"]],["ta_darimi",["الدارمي"]],["ta_darwish",["محيي الدين درويش"]],["ta_dhahabi",["الذهبي"]],["ta_ea5567c1",["مصطفى الغلاييني"]],["ta_f942bb18",["ابن جني"]],["ta_fallas",["أبو حفص الفلاس"]],["ta_fayruzabadi",["الفيروزآبادي"]],["ta_hajjawi",["الحجاوي"]],["ta_hakimnaysaburi",["الحاكم النيسابوري"]],["ta_hariri",["القاسم بن علي الحريري"]],["ta_hasanbanna",["حسن البنا"]],["ta_humaydi",["الحميدي"]],["ta_husaynyamani",["الحسين بن المنصور اليمني"]],["ta_hweny",["أبو إسحاق الحويني"]],["ta_ibnabicizz",["ابن أبي العز الحنفي"]],["ta_ibnabidunya",["ابن أبي الدنيا"]],["ta_ibnabihatim",["ابن أبي حاتم الرازي"]],["ta_ibnabishayba",["ابن أبي شيبة"]],["ta_ibnajrum",["ابن آجروم"]],["ta_ibnammar",["ابن عمار الشهيد"]],["ta_ibnathir",["ابن الأثير"]],["ta_ibnbalban",["ابن حبان البستي (ترتيب ابن بلبان)"]],["ta_ibnbatta",["ابن بطة العكبري"]],["ta_ibncabdbarr",["ابن عبد البر"]],["ta_ibncabdrabbih",["ابن عبد ربه"]],["ta_ibncabidin",["ابن عابدين"]],["ta_ibncaqil",["ابن عقيل"]],["ta_ibncarabi",["أبو بكر بن العربي"]],["ta_ibnduwayan",["ابن ضويان، إبراهيم بن محمد بن سالم (ت ١٣٥٣ هـ)"]],["ta_ibnfaris",["ابن فارس"]],["ta_ibnhanbal",["الإمام أحمد بن حنبل"]],["ta_ibnhazm",["الإمام ابن حزم"]],["ta_ibnhisham",["ابن هشام"]],["ta_ibnjamaca",["ابن جماعة"]],["ta_ibnjarud",["ابن الجارود"]],["ta_ibnjawzi",["ابن الجوزي"]],["ta_ibnjazari",["ابن الجزري"]],["ta_ibnkhuzayma",["ابن خزيمة"]],["ta_ibnmadini",["علي بن المديني"]],["ta_ibnmaja",["ابن ماجه"]],["ta_ibnmanzur",["ابن منظور"]],["ta_ibnmubarrad",["ابن المبرد"]],["ta_ibnmuflih",["ابن مفلح"]],["ta_ibnqayyim",["ابن قيم الجوزية"]],["ta_ibnqudamamaqdisi",["نجم الدين ابن قدامة"]],["ta_ibnqutayba",["ابن قتيبة"]],["ta_ibnrajab",["ابن رجب الحنبلي"]],["ta_ibnrushd",["ابن رشد الحفيد"]],["ta_ibnsunni",["ابن السني"]],["ta_ibnuthaymin",["محمد بن صالح العثيمين"]],["ta_iraqi",["زين الدين العراقي وابنه أبو زرعة"]],["ta_jahiz",["الجاحظ"]],["ta_jamzuri",["سليمان الجمزوري"]],["ta_jawhari",["الجوهري"]],["ta_jumahi",["ابن سلام الجمحي"]],["ta_kasani",["علاء الدين الكاساني"]],["ta_khatibbaghdadi",["الخطيب البغدادي"]],["ta_khattabi",["الخطابي"]],["ta_lalakai",["اللالكائي"]],["ta_mahmudsafi",["محمود صافي"]],["ta_makki",["مكي بن أبي طالب القيسي"]],["ta_marcikarmi",["مرعي الكرمي"]],["ta_marghinani",["برهان الدين المرغيناني"]],["ta_mawsili",["عبد الله بن محمود الموصلي"]],["ta_mizzi",["المزي"]],["ta_mmustafa",["محمود مصطفى"]],["ta_mubarakfuri",["المباركفوري"]],["ta_mubarrad",["المبرد"]],["ta_muhasibi",["الحارث المحاسبي"]],["ta_mujma3",["مجمع اللغة العربية بالقاهرة"]],["ta_mujtamin",["مجموعة من المؤلفين"]],["ta_munawi",["عبد الرؤوف المناوي"]],["ta_nahhas",["أبو جعفر النحاس"]],["ta_nasai",["النسائي"]],["ta_qaeimi",["أحمد بن ناصر القعيمي"]],["ta_qjurjani",["القاضي علي بن عبد العزيز الجرجاني"]],["ta_quduri",["أبو الحسين القدوري"]],["ta_qurtubi",["القرطبي"]],["ta_qurtubiabbas",["أبو العباس القرطبي"]],["ta_raghib",["الراغب الأصفهاني"]],["ta_sacidibnmansur",["سعيد بن منصور"]],["ta_safaqsi",["السفاقسي"]],["ta_sahnun",["سحنون"]],["ta_salihalshaykh",["صالح بن عبد العزيز آل الشيخ"]],["ta_samani",["أبو سعد السمعاني"]],["ta_samin",["السمين الحلبي"]],["ta_sancani",["الصنعاني"]],["ta_sayyidsabiq",["سيد سابق"]],["ta_shafici",["الإمام الشافعي"]],["ta_shatibi",["الشاطبي"]],["ta_shawkani",["الشوكاني"]],["ta_sibawayh",["سيبويه"]],["ta_sindi",["أبو الحسن السندي"]],["ta_tabarani",["الطبراني"]],["ta_tabari",["ابن جرير الطبري"]],["ta_tanukhi",["التنوخي"]],["ta_tayalisi",["أبو داود الطيالسي"]],["ta_thacalibi",["الثعالبي"]],["ta_tirmidhi",["الترمذي"]],["ta_ukbari",["أبو البقاء العكبري"]],["ta_umran",["علي بن محمد العمران"]],["ta_zahrani",["محمد بن مطر الزهراني"]],["ta_zarkashi",["بدر الدين الزركشي"]],["tm20",["مجلة تحت العشرين"]],["u_amvnp7e1d",["أحمد رشوان"]],["u_amvnp7oih",["محمد سرحان"]],["u_amvnp7qjh",["محمد سرحان"]],["w-adelnasr",["الشيخ عادل نصر","assets/authors/w-adelnasr.jpg?v=mvqtlvvp"]],["w1",["الشيخ سعيد السواح","assets/authors/w1.jpg?v=mvqtwuzv"]],["w10",["محمد إمام"]],["w100",["حسني المصري"]],["w101",["عصام زهران"]],["w102",["فوزي عبد الله"]],["w103",["أحمد جميل"]],["w104",["عبد المعطي عبد الغني"]],["w105",["السيد عبد الهادي"]],["w106",["محمد محمد عبده"]],["w107",["محمود عمارة","assets/authors/w107.jpg?v=mwso75fk"]],["w108",["محمد عبد السامع"]],["w109",["شريف طه","assets/authors/w109.jpg?v=mwsmrlkg"]],["w11",["محمد القاضي","assets/authors/w11.jpg?v=mx2j5yjh"]],["w110",["أشرف شريف"]],["w111",["عبد الرحمن العشماوي"]],["w112",["محمد الجهمي"]],["w113",["حسام الأشقر"]],["w114",["محمد عزت"]],["w115",["خالد شحات سيد"]],["w116",["عصمت السنهوري"]],["w117",["نور الدين عيد"]],["w118",["أحمد حسين أبو مالك"]],["w119",["أحمد فوزي"]],["w12",["محمد إبراهيم منصور"]],["w120",["محمود عبد الفتاح"]],["w121",["هيثم توفيق"]],["w122",["أحمد كمال"]],["w123",["محمد سعد الأزهري","assets/authors/w123.jpg?v=mwx5hd0c"]],["w124",["علي أنور"]],["w125",["علاء الدين عبد الهادي"]],["w126",["أحمد حمدي"]],["w127",["أحمد عبيد الحجازي"]],["w128",["محمود دراز"]],["w129",["أحمد يحيى الشيخ"]],["w13",["محمد صادق","assets/authors/w13.jpg?v=mwso8owi"]],["w130",["أحمد الفيشاوي"]],["w131",["إيهاب صادق"]],["w132",["جمال عبد الرافع"]],["w133",["ياسر عبد ربه"]],["w134",["محمد مصطفى"]],["w135",["نادر بكار"]],["w136",["محمد شريف"]],["w137",["محمد السعيدي"]],["w138",["بهاء الدين عبد الباسط"]],["w139",["صبحي فتحي الشلمة"]],["w14",["محمد بكر شديد"]],["w140",["علاء رمضان","assets/authors/w140.jpg?v=mwsn3wno"]],["w141",["مصطفى جمعة عبد التواب"]],["w142",["يحيى الصافي سعد الله"]],["w143",["باسم عبد رب الرسول","assets/authors/w143.jpg?v=mwz4lwrp"]],["w144",["حسن عمر"]],["w145",["أيمن عبد الرحيم"]],["w146",["هشام عبد الجواد الزهيري"]],["w147",["محمد سمير"]],["w148",["محمد شتا"]],["w149",["أحمد خميس"]],["w15",["أشرف فراج"]],["w150",["الشيخ علي حاتم"]],["w151",["إبراهيم صلاح"]],["w152",["وليد شكر"]],["w153",["بلال عبد الجواد ناجي","assets/authors/w153.jpg?v=mwzbev33"]],["w154",["محمد عاطف التراس"]],["w155",["سيد زيان"]],["w156",["معتز رضا"]],["w157",["البخاري إبراهيم"]],["w158",["ياسر العدل"]],["w159",["خالد فوزي"]],["w16",["أحمد يحيى وزير"]],["w160",["نادر السقا","assets/authors/w160.jpg?v=mxztyjg3"]],["w161",["خالد أبو الدرداء"]],["w162",["فاروق الرحماني -رحمه الله-"]],["w163",["رضا ثابت ⁩","assets/authors/w163.jpg?v=mvyy80k2"]],["w164",["حنفي مصطفى"]],["w165",["الشحات البقوشي","assets/authors/w165.jpg?v=mwsokkza"]],["w166",["رمضان النجدي","assets/authors/w166.jpg?v=mx7fx941"]],["w167",["صلاح عبد المعبود"]],["w168",["محمد صلاح خليفة"]],["w169",["أسامة شحادة"]],["w17",["عصام زهران"]],["w170",["مصعب أمين جابر","assets/authors/w216.jpg?v=mwzbhs4y"]],["w171",["حمال فتح الله عبد الهادي"]],["w172",["عبد الرحمن صابر"]],["w173",["محمود الحفناوي الأنصاري"]],["w174",["جابر عبد الوهاب"]],["w175",["عبد القادر عمر"]],["w176",["جمال متولي"]],["w177",["أحمد مصطفى أبو عطا"]],["w178",["صبري سليم"]],["w179",["هيثم مجدي الحداد"]],["w18",["طلعت مرزوق","assets/authors/w18.jpg?v=mvqtk26y"]],["w180",["أحمد الفولي"]],["w181",["أيمن الحضري"]],["w182",["نبيل خميس"]],["w183",["حاتم الحاج"]],["w184",["محمد حرفوش"]],["w185",["وديع أحمد فتحي \"الشماس السابق\""]],["w186",["عبد العاطي خنيسة"]],["w187",["محمود عبد المنعم"]],["w188",["وائل سرحان"]],["w189",["محمود صالح"]],["w19",["مستور عياد"]],["w190",["رضا الخطيب"]],["w191",["مصطفى إبراهيم"]],["w192",["سعيد الروبي"]],["w193",["فتحي الموصلي"]],["w194",["نزيه رمضان"]],["w195",["طلعت مرزوق","assets/authors/w18.jpg?v=mvqtk26y"]],["w196",["إيهاب إبراهيم"]],["w197",["محمد إسماعيل أبو جميل","assets/authors/w67.jpg?v=mx06eyo1"]],["w198",["مصطفى عبد الرحمن"]],["w199",["محمد حسن فرج"]],["w2",["محمد الباز"]],["w20",["عصام حسنين","assets/authors/w20.jpg?v=mwssj631"]],["w200",["نزيه السبيعي"]],["w201",["عبد الغفار طه"]],["w202",["شعبان درويش"]],["w203",["مصطفى صبحي"]],["w204",["وليد محمد عبد الجواد"]],["w205",["طارق فهيم"]],["w206",["الشيخ سعيد محمود","assets/authors/a11.jpg?v=mwx6ektd"]],["w207",["د. محمد بن عبد العزيز الخضيري"]],["w208",["مُحَمَّد بَشِير الدُّرَّة"]],["w209",["سامح بسيوني","assets/authors/w44.jpg?v=mvqtrryx"]],["w21",["جمال فتح الله عبد الهادي"]],["w210",["أحمد طاهر"]],["w211",["محمد سعد الأزهري","assets/authors/w123.jpg?v=mwx5hd0c"]],["w212",["أحمد يحيى شريف","assets/authors/w212.jpg?v=mxztzdp6"]],["w213",["أبو حاتم علاء عبد التواب","assets/authors/w213.jpg?v=mxv0nd4p"]],["w214",["أحمد هلال","assets/authors/w214.jpg?v=mwx4zcvf"]],["w215",["سعد منصور","assets/authors/w215.jpg?v=mx4eb8wa"]],["w216",["مصعب أمين جابر","assets/authors/w216.jpg?v=mwzbhs4y"]],["w217",["مدارج","assets/authors/w217.jpg?v=mxzu1668"]],["w218",["الشيخ سعيد عبدالفتاح"]],["w219",["عبدالرحمن سليمان","assets/authors/w219.jpg?v=mx1azl8w"]],["w22",["عبد الله بدران"]],["w220",["صفحة رسايل","assets/authors/w220.jpg?v=mx1b3blf"]],["w221",["الشيخ شريف الهواري"]],["w222",["سليمان بن ناصر العبودي وعثمان بن عبد الله العمودي"]],["w223",["إياد الباوي"]],["w224",["اللجنة العلمية"]],["w225",["الشيخ سعيد حماد"]],["w226",["إبراهيم أباظة"]],["w227",["أمير شكر"]],["w228",["عباس محمد المصري"]],["w229",["حسن رفعت"]],["w23",["أحمد الشريف","assets/authors/w23.jpg?v=mwuniom9"]],["w230",["محمد رياض"]],["w231",["هشام رميح"]],["w232",["عبد ربه الرفاعي"]],["w233",["سامح حبيب"]],["w234",["أحمد سكر"]],["w235",["أبو أسلم الرمادي"]],["w236",["عماد نجم"]],["w24",["محمد خلف"]],["w25",["حسن حسونة"]],["w26",["زين العابدين كامل","assets/authors/w26.jpg?v=mwsn1937"]],["w27",["أحمد حرفوش"]],["w28",["عبد العزيز خير الدين"]],["w29",["ياسر عبد رب الرسول","assets/authors/w29.jpg?v=mwsn2av6"]],["w30",["وائل عبد القادر"]],["w31",["شحاتة صقر"]],["w32",["أشرف الشريف","assets/authors/w32.jpg?v=mwsodlo7"]],["w33",["محمود أمين","assets/authors/w33.jpg?v=mvqui7e4"]],["w34",["إكرامي فؤاد"]],["w35",["إبراهيم جاد"]],["w36",["وائل سلامة","assets/authors/w36.jpg?v=mvqu56tc"]],["w37",["أحمد مسعود الفقي","assets/authors/w37.jpg?v=mwx6apz7"]],["w38",["محمود عبد الحفيظ البرتاوي"]],["w39",["محمد شكري"]],["w4",["أحمد عبد الحميد"]],["w40",["نصر رمضان"]],["w41",["أيمن عبد السلام"]],["w42",["مصطفى خطاب"]],["w43",["السيد سعيد"]],["w44",["سامح بسيوني","assets/authors/w44.jpg?v=mvqtrryx"]],["w45",["رجب صابر"]],["w46",["ساري مراجع الصنقري"]],["w47",["ياسر محمد محمود"]],["w48",["أحمد عبد السلام","assets/authors/w48.jpg?v=mwsmz2w2"]],["w49",["محمد رجب"]],["w5",["الشيخ مصطفى دياب","assets/authors/w5.jpg?v=mvqtihw3"]],["w50",["عبد الرحمن راضي العماري"]],["w51",["سالم أبو غالي","assets/authors/w51.jpg?v=mwzb4hdk"]],["w52",["وائل رمضان"]],["w53",["رجب أبو بسيسة","assets/authors/w53.jpg?v=mwss70w5"]],["w54",["مصطفى حلمي"]],["w55",["إسلام صبري"]],["w56",["إيهاب الشريف","assets/authors/w56.jpg?v=mwsobgl0"]],["w57",["خالد آل رحيم","assets/authors/w57.jpg?v=mwzbbhk8"]],["w58",["أحمد شكري"]],["w59",["غريب أبو الحسن","assets/authors/w59.jpg?v=mwsmsliv"]],["w6",["أحمد السيد","assets/authors/w6.jpg?v=mx1b88x2"]],["w60",["عبد الرحمن العطار"]],["w61",["شحات رجب البقوشي"]],["w62",["محمد سعيد الشحات"]],["w63",["أبو بكر القاضي","assets/authors/w63.jpg?v=mwsmtvf9"]],["w64",["عبد العزيز عطية النجار"]],["w65",["على محفوظ"]],["w66",["مصطفى عمر"]],["w67",["محمد إسماعيل أبو جميل","assets/authors/w67.jpg?v=mx06eyo1"]],["w68",["إيهاب شاهين","assets/authors/w68.jpg?v=mwtq1dki"]],["w69",["أحمد الشحات"]],["w7",["أشرف الحصري"]],["w70",["غانم فرج بو حزين"]],["w71",["مصعب إبراهيم"]],["w72",["ياسر عبد التواب"]],["w74",["كريم صديق"]],["w75",["أحمد شهاب"]],["w76",["شريح المعبدي"]],["w77",["شريف محمد بكري","assets/authors/w77.jpg?v=mwx6csso"]],["w78",["علاء السعداوي"]],["w79",["صابر رفاد"]],["w8",["عطية عبد السلام"]],["w80",["سالم الناشي"]],["w81",["محمد صلاح الإتربي"]],["w82",["طارق علي السيد"]],["w83",["شريف محمد بكري","assets/authors/w77.jpg?v=mwx6csso"]],["w84",["شحات رجب بقوش"]],["w85",["عبد الرحمن شريف الهواري"]],["w86",["إبراهيم بركات"]],["w87",["أنور حنيش"]],["w88",["الشيخ أبو إدريس محمد بن عبدالفتاح"]],["w89",["وائل سمير","assets/authors/w89.jpg?v=mwsnsqa9"]],["w9",["محمود عبد الحميد","assets/authors/w9.jpg?v=mvl9ac6j"]],["w90",["رضا دغيم"]],["w91",["الشيخ سعيد السواح","assets/authors/w1.jpg?v=mvqtwuzv"]],["w92",["السيد مختار البنا"]],["w93",["غانم فرج بو حزين"]],["w94",["ياسر إبراهيم"]],["w95",["سعيد صابر"]],["w96",["يونس مخيون"]],["w97",["أحمد خليل خير الله"]],["w98",["ماهر السيد"]],["w99",["هشام عزمي"]]]);
function postsAuthor(id){const a=A(id);if(a.name&&a.name!=="—")return a;
 const f=POSTS_AUTHOR_SNAPSHOT.get(id);return f?{name:f[0],photo:f[1],fallback:true}:{name:"مؤلف غير متاح"};}
function validPostsCatalog(c){return !!(c&&Array.isArray(c.authors)&&c.authors.length&&Array.isArray(c.topics)&&Array.isArray(c.books))}
async function refreshPostsCatalog(){
 const url=new URL("/data/catalog.json",location.origin);
 const version=CAT.__sdslCatalogStale?.version;if(typeof version==="string"&&/^[0-9]{1,20}$/.test(version))url.searchParams.set("v",version);
 url.searchParams.set("fresh","posts");
 const r=await fetch(url,{cache:"no-store",signal:typeof AbortSignal.timeout==="function"?AbortSignal.timeout(6500):undefined});
 if(!r.ok||r.headers.has("x-sdsl-catalog-stale"))return false;
 const c=await r.json();if(!validPostsCatalog(c))return false;
 const photos=window.__PHOTOS__||{};c.authors.forEach(a=>{const f=photos[a.id];if(f)a.photo=/^https?:/.test(f)?f:RAWGH+f.replace(/^\.?\//,"")});
 CAT=c;merge();return true;
}
const getPostsCatalogMode=()=>!validPostsCatalog(CAT)?"missing":CAT.__sdslCatalogStale?"saved":"ready";
let postsCatalogRetryDone=false,postsCatalogRetryPending=false,postsCatalogOnline=false;
const postsCatalogDegraded=()=>getPostsCatalogMode()!=="ready";
function postsRecoverWhenOnline(){if(postsCatalogOnline)return;postsCatalogOnline=true;
 addEventListener("online",()=>{postsCatalogOnline=false;if(parse().p[0]==="posts"&&postsCatalogDegraded())recoverPostsAuthors(true)},{once:true});}
async function recoverPostsAuthors(manual=false){
 if(!postsCatalogDegraded()||postsCatalogRetryPending)return;
 if(!navigator.onLine){postsRecoverWhenOnline();return}if(!manual&&postsCatalogRetryDone)return;
 postsCatalogRetryDone=true;postsCatalogRetryPending=true;
 const b=document.querySelector("[data-posts-author-retry]");if(b)b.disabled=true;
 try{if(await refreshPostsCatalog()){if(parse().p[0]==="posts"){POSTS=null;route()}}else postsRecoverWhenOnline()}
 catch(e){postsRecoverWhenOnline()}finally{postsCatalogRetryPending=false;if(b&&b.isConnected)b.disabled=false}
}
document.addEventListener("click",e=>{if(e.target.closest("[data-posts-author-retry]"))recoverPostsAuthors(true)});
document.addEventListener("error",e=>{const img=e.target;if(!(img instanceof HTMLImageElement)||!img.hasAttribute("data-post-author-initial"))return;
 const a=document.createElement("span");a.className="av";a.dataset.author=img.dataset.author;a.style.cssText=avHue(img.dataset.author);a.textContent=img.dataset.postAuthorInitial;img.replaceWith(a);
},true);
function postHtml(x,st){st=st||{stats:{},likes:new Map(),saves:new Set()};const s=st.stats[x.id]||{likes:0,comments:0,kinds:{}},my=st.likes.get?st.likes.get(x.id):(st.likes.has(x.id)?"like":null),saved=st.saves.has(x.id),inPosts=parse().p[0]==="posts",pAu=x.authorId?(inPosts?postsAuthor(x.authorId):A(x.authorId)):null,name=pAu?pAu.name:pName(x);
 const av=pAu&&pAu.photo?`<img class="av" data-author="${x.authorId}" src="${esc(pAu.photo)}" alt=""${inPosts?` data-post-author-initial="${esc(name.replace(/^(الشيخ|الدكتور|د\.)\s*/,"")[0]||"")}"`:""}>`:x.authorId?`<span class="av" data-author="${x.authorId}" style="${avHue(x.authorId)}">${esc(name.replace(/^(الشيخ|الدكتور|د\.)\s*/,"")[0]||"")}</span>`:x.member?(typeof Members!=="undefined"&&Members.ava(x.uid)?`<a href="#/member/${x.uid}"><img class="av" src="${esc(Members.ava(x.uid))}" alt="" loading="lazy"></a>`:`<a href="#/member/${x.uid}" class="av" style="${avHue(x.uid)}">${esc((x.name||"ع")[0])}</a>`):`<img class="av" src="assets/logo-sdsl-128.png" alt="">`;
 let body;if(x.member&&x.quote){body=quoteHtml(x.quote)}else if(x.act){const ex=postText(x);body=`<a class="pcard" href="#/book/${x.b.id}/1">${actBadge(x.b)}<b>${esc(x.b.title)}</b>${ex?`<p>${esc(ex.slice(0,360))}${ex.length>360?"…":""}</p>`:""}<span>${kindOf(x.b)==="book"?"افتح الكتاب":"اقرأ كاملًا"} ←</span></a>`}
 else{const long=(x.text||"").length>420;body=`<div class="ptext${long?" clip":""}">${linkify(esc(x.text||"")).replace(/\n/g,"<br>")}</div>${long?'<button class="more-t" data-act="pmore">عرض المزيد</button>':""}${x.image&&!isFbPost(x)?`<img class="pimg" src="${esc(x.image)}" alt="" loading="lazy">`:""}${x.url?`<a class="plink" href="${esc(x.url)}" target="_blank" rel="noopener">المنشور الأصلي ↗</a>`:""}${x.authorId&&!st.single?`<a class="plink" href="#/post/${encodeURIComponent(x.id)}">افتح في المكتبة مع منشورات ${esc(name)} ←</a>`:""}${x.fw?`<a class="plink" href="#/book/${esc(x.fw.b)}/${x.fw.p}">📖 اقرأها في موضعها من ${x.fw.k==="f"?"الفتوى":x.fw.k==="a"?"المقال":"الكتاب"}</a>`:""}`;if(x.fw&&x.fw.q)body=`<p class="pq"><b>السؤال:</b> ${esc(x.fw.q)}</p>`+body}
 const fb=x.src==="فيس بوك"||/^https?:\/\/(www\.|m\.)?(facebook|fb)\.com/i.test(x.url||""),FBI='<svg class="fbic" viewBox="0 0 24 24" aria-label="فيسبوك" role="img"><path fill="currentColor" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4h-3V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>';
 return`<article class="post${fb?" pfb":""}${x.hide?" phid":""}" data-id="${esc(x.id)}"><header>${av}<div><b${x.authorId?` data-author="${x.authorId}"`:""}>${x.member?`<a href="#/member/${x.uid}">${esc(name)}</a>`:x.authorId&&pAu&&pAu.name?`<a class="pau" href="#/author/${x.authorId}">${esc(name)}</a>`:esc(name)}${fb?" "+FBI:""}</b><span class="mut">${x.pinned?"📌 مثبّت • ":""}${x.hidden?'<b class="warn">مخفي عن الأعضاء</b> • ':""}${x.act?KINDN[kindOf(x.b)]+" • ":x.fw?"✦ "+esc(x.fw.t)+" • ":x.sheikh?"🕌 من حساب الشيخ • ":x.member?"مختارة من كتاب • ":""}${fb?`نُشر على فيسبوك ${esc(fmtDate?fmtDate(String(x.date).slice(0,10)):String(x.date).slice(0,10))} • ${esc(ago(x.date))}`:x.act?esc(actWhen(x.b)):`${esc(ago(x.date))}${x.src?` • ${esc(x.src)}`:""}`}${x.demo?" • منشور تجريبي":""}</span></div><button class="pmenu" data-act="pmenu" aria-label="خيارات المنشور">⋯</button></header>
 ${postSrcBadge(x)}
 ${body}
 <div class="pstats"><button class="lnk rxsum" data-act="rxwho" data-likes="${s.likes}" data-kinds="${esc(JSON.stringify(s.kinds||{}))}">${rxSum(s)}</button><button class="lnk" data-act="pcomm">${s.comments?`${toAr(s.comments)} تعليق`:""}</button></div>
 <div class="pact"><button data-act="plike" class="rxbtn" data-my="${my||""}" aria-pressed="${!!my}">${rxLabel(my)}</button><button data-act="pcomm">💬 تعليق</button><button data-act="psave" aria-pressed="${saved}">${saved?"★ محفوظ":"☆ حفظ"}</button><button data-act="pshare">↗ مشاركة</button></div>
 <div class="pcomms" hidden></div></article>`}
/* التفاعلات على المنشورات (على طريقة مواقع التواصل): ضغطة للإعجاب، وضغطة مطولة لاختيار تفاعل آخر */
const REACT={like:["👍","أعجبني"],love:["❤️","أحببته"],dua:["🤲","جزاه الله خيرًا"],benefit:["💡","فائدة"],wow:["😮","مدهش"],sad:["😢","محزن"]};
const rxLabel=k=>k&&REACT[k]?`<span class="rxe">${REACT[k][0]}</span> ${REACT[k][1]}`:'<span class="rxe">👍</span> أعجبني';
function rxSum(s){const n=+s.likes||0;if(!n)return"";const ks=Object.entries(s.kinds||{}).filter(([k,v])=>REACT[k]&&v>0).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k])=>REACT[k][0]).join("");return`<span class="rxs">${ks||"👍"}</span> ${toAr(n)}`}
function rxPicker(btn){document.querySelectorAll(".rxpick").forEach(x=>x.remove());const r=btn.getBoundingClientRect(),d=document.createElement("div");d.className="rxpick";d.setAttribute("role","menu");
 d.innerHTML=Object.entries(REACT).map(([k,[e,t]])=>`<button role="menuitem" data-act="preact" data-k="${k}" title="${t}" aria-label="${t}"><span>${e}</span><small>${t}</small></button>`).join("");document.body.appendChild(d);
 const w=d.offsetWidth;d.style.top=(scrollY+r.top-d.offsetHeight-8)+"px";d.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+"px";d._btn=btn;
 setTimeout(()=>{const off=e=>{if(!d.contains(e.target)){d.remove();document.removeEventListener("pointerdown",off,true)}};document.addEventListener("pointerdown",off,true)},0)}
(function rxPress(){let t=null,fired=false;document.addEventListener("pointerdown",e=>{const b=e.target.closest(".rxbtn");if(!b)return;fired=false;clearTimeout(t);t=setTimeout(()=>{fired=true;rxPicker(b);if(navigator.vibrate)navigator.vibrate(12)},430)});
 ["pointerup","pointercancel"].forEach(ev=>document.addEventListener(ev,()=>clearTimeout(t),true));
 document.addEventListener("click",e=>{const b=e.target.closest(".rxbtn");if(b&&fired){e.stopImmediatePropagation();e.preventDefault();fired=false}},true);
 document.addEventListener("contextmenu",e=>{if(e.target.closest(".rxbtn"))e.preventDefault()});
 document.addEventListener("mouseover",e=>{const b=e.target.closest(".rxbtn");if(!b||matchMedia("(pointer:coarse)").matches||document.querySelector(".rxpick"))return;setTimeout(()=>{if(b.matches(":hover")&&!document.querySelector(".rxpick"))rxPicker(b)},650)})})();
async function setReact(card,k){const btn=card.querySelector(".rxbtn"),sp=card.querySelector(".rxsum"),id=card.dataset.id,old=btn.dataset.my||null;if(old===k)k=null;
 const kinds=JSON.parse(sp.dataset.kinds||"{}");let n=+sp.dataset.likes||0;if(old){kinds[old]=Math.max(0,(kinds[old]||1)-1);n--}if(k){kinds[k]=(kinds[k]||0)+1;n++}
 const paint=(kk,ks,nn)=>{btn.dataset.my=kk||"";btn.setAttribute("aria-pressed",!!kk);btn.innerHTML=rxLabel(kk);sp.dataset.kinds=JSON.stringify(ks);sp.dataset.likes=Math.max(0,nn);sp.innerHTML=rxSum({likes:Math.max(0,nn),kinds:ks})};
 const prev=[old,JSON.parse(sp.dataset.kinds||"{}"),+sp.dataset.likes||0];paint(k,kinds,n);
 try{await Social.react(id,k)}catch(e){paint(...prev);throw e}}
const FEED={list:[],pos:0,busy:false,obs:null};
async function vPosts(q){if(q.k==="picks")return go("#/community",true);if(q.k===undefined&&S.pmode&&!q.a)q=Object.assign({},q,{k:S.pmode});
 const k=q.k||"",tabs=[["","العرض العام"],["fw","المستخلصة"],["fb","منشورات فيسبوك"],["posts","منشورات المشايخ"],["lib","جديد المكتبة"],["follow","متابَعاتي"],["saved","محفوظاتي"]];
 if(["","fw","fb"].includes(k)&&S.pmode!==k){S.pmode=k;saveS()}const fbSep=!!S.pfbsep,fs=q.s||"";
 const url=o=>{const n=Object.assign({k,a:q.a||"",s:fs},o),p=new URLSearchParams();p.set("k",n.k||"");if(n.a)p.set("a",n.a);if(n.s&&n.k==="fw")p.set("s",n.s);return"#/posts?"+p};
 const _mp=(k===""||k==="posts")&&typeof Members!=="undefined"?Members.posts({sheikh:true,limit:120,visible:true}).catch(()=>[]):null,_mf=(!q.a&&q.o!=="new"&&Auth.user&&typeof Members!=="undefined")?Promise.resolve().then(()=>Members.myFollows()).catch(()=>new Set()):null; /* الطلبات إلى Supabase تبدأ معًا مع تحميل المنشورات بدل التتابع */
 await loadPosts();const cnt={};POSTS.concat(actPosts()).forEach(x=>{if(x.authorId)cnt[x.authorId]=(cnt[x.authorId]||0)+(x.act?1:5)});const authors=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).slice(0,24);if(q.a&&!authors.includes(q.a))authors.unshift(q.a);
 view(`${pgHead("sheikhs")}<h2>منشورات</h2><p class="mut">منشورات مختارة لمشايخ الدعوة السلفية وكتّابها، وجديد المكتبة من كتب ومقالات وفتاوى وبيانات. ${Auth.user?"":'<a href="#/account?next=%23%2Fposts">سجّل الدخول</a> للإعجاب والتعليق والحفظ والمشاركة.'}</p>
 <div class="tabs" role="tablist">${tabs.map(([v,l])=>`<a role="tab" aria-selected="${k===v}" href="${url({k:v,s:""})}">${l}</a>`).join("")}</div>
 ${k===""?`<div class="row pmodes" role="group" aria-label="منشورات فيسبوك في العرض العام"><span class="mut">منشورات فيسبوك:</span><button class="chip${fbSep?"":" on"}" data-act="pfbsep" data-v="0" aria-pressed="${!fbSep}">مدمجة في العرض العام</button><button class="chip${fbSep?" on":""}" data-act="pfbsep" data-v="1" aria-pressed="${fbSep}">مستقلة في تبويبها</button></div>`:""}
 ${k==="fw"?`<div class="row pmodes" role="group" aria-label="مصدر المنشورات المستخلصة">${[["","الكل"],["b","الكتب"],["f","الفتاوى"],["a","المقالات"]].map(([v,l])=>`<a class="chip${fs===v?" on":""}" href="${url({s:v})}" aria-current="${fs===v}">${l}</a>`).join("")}<span class="mut">منشورات مستخلصة من الكتب والفتاوى والمقالات: جمل تامة المعنى منتقاة بنصها ومدققة، مع موضعها من مصدرها.</span></div>`:""}
 ${postsCatalogDegraded()?`<p class="note" role="status" data-posts-author-status>${getPostsCatalogMode()==="saved"?"تُعرض أسماء المؤلفين من الفهرس المحفوظ مؤقتًا.":"تعذّر تحميل أسماء المؤلفين من الفهرس. تُعرض البيانات المحفوظة المتاحة."} <button type="button" class="btn s" data-posts-author-retry>إعادة المحاولة</button></p>`:""}
 <div class="pstrip" data-noswipe><a href="${url({a:""})}"${!q.a?' aria-current="true"':""}><span class="ring"><img src="assets/logo-sdsl-128.png" alt=""></span><small>الكل</small></a>${authors.map(id=>{const nm=postsAuthor(id).name,sh=nm.replace(/^(الشيخ|الدكتور|د\.)\s*/,"");return`<a href="${url({a:id})}"${q.a===id?' aria-current="true"':""}><span class="ring"><span class="av" style="${avHue(id)}">${esc(sh[0]||"")}</span></span><small>${esc(sh.split(/\s+/).slice(0,2).join(" "))}</small></a>`}).join("")}</div>
 ${Cloud.isSheikh()||Cloud.isPremium()?`<div class="row ptools"><button class="btn p" data-act="shpost">✍️ منشور جديد</button></div>`:""}${isAdmin()?`<div class="row ptools"><a class="btn s" href="#/admin?t=imports#mgfbpost">➕ إضافة منشور من فيسبوك</a><a class="btn s" href="#/admin?t=imports">📋 المنشورات بانتظار المراجعة</a></div>`:""}<a class="cmcta" href="#/community"><b>مجتمع المكتبة</b><span>مختارات الأعضاء من الكتب: تفاعل وعلّق وشارك واحفظ ←</span></a>${Auth.user&&Cloud.on()&&k==="saved"?'<div class="row ptools"><button class="btn s" data-act="pexport" data-k="saved">تصدير المحفوظات</button></div>':""}
 <div id="feed" class="feed"></div><div id="feedEnd" class="mut feedend">جارٍ التحميل…</div>`);
 let list;if(k==="saved"){if(!Auth.user){$("#feedEnd").innerHTML='<a href="#/account?next=%23%2Fposts%3Fk%3Dsaved">سجّل الدخول</a> لترى منشوراتك المحفوظة.';return}list=(await Social.savedIds()).map(findPost).filter(Boolean)}
 else if(k==="follow"){if(!Auth.user){$("#feedEnd").innerHTML='<a href="#/account?next=%23%2Fposts%3Fk%3Dfollow">سجّل الدخول</a> لترى منشورات من تتابعهم.';return}
  const fs=await Members.myFollows(),aids=new Set([...fs].filter(x=>x[0]==="a").map(x=>x.slice(2))),uids=[...fs].filter(x=>x[0]==="u").map(x=>x.slice(2));
  if(!aids.size){$("#feedEnd").innerHTML='لا تتابع أحدًا من المشايخ بعد. افتح صفحة شيخ واضغط «متابعة»؛ تظهر منشوراته هنا. ومتابعة الأعضاء في <a href="#/community?k=follow">مجتمع المكتبة</a>.';return}
  list=POSTS.concat(actPosts()).filter(x=>aids.has(x.authorId));list.sort((x,y)=>String(y.date||"").localeCompare(String(x.date||"")))}
 else{const shp=_mp?await _mp:[];list=k==="lib"?actPosts():k==="posts"?POSTS.filter(x=>!x.fw).concat(shp):k==="fw"?POSTS.filter(x=>x.fw&&(!fs||x.fw.k===fs)):k==="fb"?POSTS.filter(isFbPost):POSTS.filter(x=>!(fbSep&&isFbPost(x))).concat(actPosts(),shp);list.sort((x,y)=>String(y.date||"").localeCompare(String(x.date||"")));
  if(!q.a&&q.o!=="new"){let fl=new Set();try{if(_mf)fl=new Set([...(await _mf)].filter(x=>x[0]==="a").map(x=>x.slice(2)))}catch(e){}list=feedRank(list,fl)}}
 if(q.a)list=list.filter(x=>x.authorId===q.a);
 {const sd=new Set(),st=new Set(),nk=t=>String(t||"").replace(/[ً-ٰٟـ]/g,"").replace(/[^ء-ي0-9a-z]/gi,"").slice(0,140);list=list.filter(x=>{const i=x&&x.id!=null?String(x.id):"",t=x&&!x.act?nk(x.text):"";if(i&&sd.has(i))return false;if(t.length>=40&&st.has(t))return false;if(i)sd.add(i);if(t.length>=40)st.add(t);return true})} /* لا يتكرر المنشور نفسه (بالمعرّف أو بنصه) */
 {const last=+(S.plast||0),nw=list.filter(x=>Date.parse(x.date||0)>last).length;S.plast=Date.now();saveS();const fe=$("#feed");$$(".ftools").forEach(e=>e.remove());if(fe&&k!=="saved")fe.insertAdjacentHTML("beforebegin",`<div class="row ftools"><span class="mut">${nw&&last?`🆕 ${toAr(nw)} منشورًا جديدًا منذ زيارتك السابقة • `:""}${q.o==="new"?"الأحدث أولًا":"مرتبة لك: الجديد ومن تتابعهم وما لم تره، مع تنويع الكتّاب"}</span><a class="btn s" href="${url({})}${url({}).includes("?")?"&":"?"}r=${Date.now()}">🔄 تحديث</a><a class="btn s" href="${url({})}${url({}).includes("?")?"&":"?"}o=${q.o==="new"?"":"new"}">${q.o==="new"?"مرتبة لك":"الأحدث أولًا"}</a></div>`)}
 Object.assign(FEED,{list,pos:0,busy:false,k});if(FEED.obs)FEED.obs.disconnect();
 if("IntersectionObserver"in window){FEED.obs=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))feedMore()},{rootMargin:"700px"});FEED.obs.observe($("#feedEnd"))}feedMore();if(postsCatalogDegraded())setTimeout(()=>{if(parse().p[0]==="posts")recoverPostsAuthors()},1200)}
/* ترتيب «المنشورات» على طريقة فيسبوك: المثبّت أولًا، ثم درجة لكل منشور من حداثته وكونه لم يُرَ ومن شيخ تتابعه، مع تغيّر يسير
   في كل زيارة أو «تحديث» فيتجدد ما يظهر، وتنويع الكتّاب (لا يتتابع منشوران لكاتب واحد)، وإعادة إظهار منشور أقدم لم تره كل بضعة منشورات. */
function feedRank(list,follows){const seen=new Set(S.pseen||[]),now=Date.now(),seed=Math.floor(now/6e4),rnd=id=>{let h=seed;for(const c of String(id))h=Math.imul(h^c.codePointAt(0),2654435761)>>>0;return(h%1000)/1000};
 const sc=x=>{const age=Math.max(0,(now-Date.parse(x.date||0))/36e5);return(x.pinned?1e4:0)+12*Math.exp(-age/72)+(seen.has(x.id)?0:5)+(follows.has(x.authorId)?4:0)+(x.src==="فيس بوك"||x.sheikh?1.5:0)+(x.act?-1:0)+rnd(x.id)*3};
 const ranked=list.map(x=>[sc(x),x]).sort((a,b)=>b[0]-a[0]).map(r=>r[1]),old=ranked.filter(x=>!seen.has(x.id)&&(now-Date.parse(x.date||0))>30*864e5),out=[],pend=[];let n=0;
 for(const x of ranked){if(old.includes(x)&&n%6!==5){pend.push(x);continue}const last=out[out.length-1];if(last&&last.authorId&&last.authorId===x.authorId){pend.push(x);continue}out.push(x);n++;
  while(pend.length&&(n%6===5||!(out[out.length-1].authorId&&out[out.length-1].authorId===pend[0].authorId))){const y=pend.shift();out.push(y);n++;if(n%6!==0)break}}
 return out.concat(pend)}
async function feedMore(){if(FEED.busy||!$("#feed"))return;const batch=FEED.list.slice(FEED.pos,FEED.pos+8),end=$("#feedEnd");
 if(!batch.length){const k=FEED.k;end.textContent=FEED.list.length?"وصلت إلى آخر المنشورات":k==="fb"?"لا توجد منشورات من فيسبوك بعد؛ تضيفها الإدارة من «إضافة منشور من فيسبوك».":k==="fw"?"لا توجد منشورات مستخلصة من هذا المصدر بعد؛ تُنتقى يوميًّا.":"لا توجد منشورات بعد.";return}
 FEED.busy=true;FEED.pos+=batch.length;
 try{await Promise.all(batch.filter(x=>x.act).map(x=>loadBook(x.b.id).then(b=>{x.b=b}).catch(()=>{})));
  const st=await Social.state(batch.map(x=>x.id));if(!$("#feed"))return;$("#feed").insertAdjacentHTML("beforeend",batch.map(x=>postHtml(x,st)).join(""));
  S.pseen=[...new Set((S.pseen||[]).concat(batch.map(x=>x.id)))].slice(-800);saveS()}finally{FEED.busy=false}
 if(FEED.pos>=FEED.list.length)end.textContent="وصلت إلى آخر المنشورات";else{end.innerHTML='<button class="btn s" data-act="feedMore">المزيد</button>';const r=end.getBoundingClientRect();if(r.top<innerHeight+700)feedMore()}}
async function vPost(id){await loadPosts();const x=findPost(id)||(/^m\d+$/.test(id)&&typeof Members!=="undefined"?await Members.post(id):null);if(!x)return view('<p class="note">المنشور غير موجود.</p><p><a href="#/posts">← كل المنشورات</a></p>');
 if(x.act)x.b=await loadBook(x.b.id).catch(()=>x.b);const st=await Social.state([x.id]);
 const st1=Object.assign({},st,{single:true}),au=x.authorId&&!x.member?A(x.authorId):null,more=au?(POSTS||[]).filter(y=>y.authorId===x.authorId&&y.id!==x.id&&!y.hidden).sort((m,n)=>String(n.date).localeCompare(String(m.date))).slice(0,8):[];
 const mst=more.length?await Social.state(more.map(y=>y.id)):st;
 view(`<p>${au?`<a href="#/author/${x.authorId}">← صفحة ${esc(au.name)}</a> • <a href="#/posts?a=${x.authorId}">كل منشوراته</a>`:`<a href="${x.member?"#/community":"#/posts"}">← ${x.member?"مجتمع المكتبة":"كل المنشورات"}</a>`}</p><div class="feed">${postHtml(x,st1)}</div>${more.length?`<h3 style="margin-top:18px">المزيد من منشورات ${esc(au.name)}</h3><div class="feed">${more.map(y=>postHtml(y,mst)).join("")}</div>`:""}`);openComments($(".post"))}
const postShareText=x=>`${x.member&&x.quote?"«"+x.quote.t+"»\n— "+x.quote.title+(x.quote.au?"، "+x.quote.au:"")+(x.quote.pl?"، "+x.quote.pl:"")+"\nاختارها":x.act?x.b.title+"\n"+postText(x).slice(0,600):x.text}\n— ${pName(x)}\n${SITENAME}${siteLink()?"\n"+siteLink("#/post/"+encodeURIComponent(x.id)):""}`;
async function postAct(a,el){if(a==="preact"){const pk=el.closest(".rxpick"),b=pk&&pk._btn;if(pk)pk.remove();if(!b)return;if(!Auth.user)return needLogin();try{await setReact(b.closest(".post"),el.dataset.k)}catch(e){toast(e.message)}return}
 const card=el.closest(".post"),id=(card&&card.dataset.id)||el.dataset.id,x=findPost(id);if(!x&&a!=="pdelc")return;
 const must=()=>{if(!Auth.user){needLogin();return false}return true};
 try{
 if(a==="pmore"){card.querySelector(".ptext").classList.remove("clip");el.remove()}
 else if(a==="plike"){if(!must())return;await setReact(card,el.dataset.my?el.dataset.my:"like")}
 else if(a==="psave"){if(!must())return;const on=el.getAttribute("aria-pressed")!=="true";el.setAttribute("aria-pressed",on);el.textContent=on?"★ محفوظ":"☆ حفظ";await Social.save(id,on);toast(on?"حُفظ في «محفوظاتي»":"أُزيل من المحفوظات")}
 else if(a==="pcomm"){const box=card.querySelector(".pcomms");if(!box.hidden&&box.innerHTML){box.hidden=true;return}openComments(card)}
 else if(a==="pdelc"){if(confirm("حذف التعليق؟")){await Social.delComment(id,el.dataset.cid);openComments(card)}}
 else if(a==="pshare"){if(!must())return;openSheet("مشاركة المنشور",`<div class="tools-grid"><button data-act="pcopy" data-id="${esc(id)}">نسخ النص مع المصدر</button><button data-act="pimgq" data-id="${esc(id)}">تصميمه صورة (قبسة)</button><button data-act="pnative" data-id="${esc(id)}">مشاركة عبر التطبيقات</button><button data-act="plink" data-id="${esc(id)}">نسخ رابط المنشور</button></div><p class="mut" style="margin-top:10px">التصميم صورة يفتح استوديو القبسات بنص المنشور، فتختار الخلفية والمقاس.</p>`)}
 else if(a==="rxwho"){if(!(+el.dataset.likes))return;openSheet("التفاعلات",'<p class="mut">جارٍ التحميل…</p>');const l=await Social.reactors(id);const g={};l.forEach(r=>(g[r.kind]=g[r.kind]||[]).push(r));
  openSheet("التفاعلات",l.length?Object.entries(g).map(([k,rs])=>`<h4>${REACT[k]?REACT[k][0]+" "+REACT[k][1]:k} (${toAr(rs.length)})</h4><div class="chips">${rs.map(r=>`<a class="chip" href="#/member/${r.uid}" data-act="closeSheet">${esc(r.name)}</a>`).join("")}</div>`).join(""):'<p class="mut">لا تفاعلات بعد.</p>')}
 else if(a==="pmenu"){const canDel=!x.act&&(x.mine||GH.on||(x.member&&Auth.user&&(x.uid===Auth.user.id||Cloud.staff())));openSheet("خيارات المنشور",`<div class="tools-grid"><button data-act="plink" data-id="${esc(id)}">نسخ رابط المنشور</button>${x.member&&typeof cmMenu==="function"?cmMenu(x):""}${!x.member&&!x.act&&!x.mine&&!(typeof Cloud!=="undefined"&&Cloud.staff())&&typeof cmReportDlg==="function"?`<button data-act="cmreport" data-id="${esc(id)}">🚩 إبلاغ الإدارة</button>`:""}${x.fw&&isAdmin()?`<button data-act="fwhide" data-id="${esc(x.fw.id)}">إخفاء هذه الفائدة</button><button data-act="fwedit" data-id="${esc(x.fw.id)}">تعديل حدود النص</button>`:""}${x.authorId?`<a href="#/posts?a=${x.authorId}" data-act="closeSheet">منشورات ${esc(A(x.authorId).name)}</a>`:""}${x.act?`<a href="#/book/${x.b.id}/1" data-act="closeSheet">فتح في المكتبة</a>`:""}${isAdmin()&&GH.on&&!x.member&&!x.mine&&!x.act&&!x.fw?`<button data-act="phide" data-id="${esc(id)}">${x.hide?"إظهار المنشور للجمهور":"إخفاء المنشور عن الجمهور"}</button>`:""}${canDel?`<button data-act="pdel" data-id="${esc(id)}">حذف المنشور</button>`:""}</div>`)}
 else if(a==="pcopy"){if(!must())return;await navigator.clipboard.writeText(postShareText(x));closeSheet();toast("نُسخ المنشور مع اسم الكاتب والموقع.")}
 else if(a==="plink"){const u=siteLink("#/post/"+encodeURIComponent(id))||location.origin+"/post/"+encodeURIComponent(id);await navigator.clipboard.writeText(u);closeSheet();toast("نُسخ رابط المنشور")}
 else if(a==="pnative"){closeSheet();const t=postShareText(x);if(navigator.share)await navigator.share({text:t}).catch(()=>{});else{await navigator.clipboard.writeText(t);toast("نُسخ للمشاركة.")}}
 else if(a==="pimgq"){if(!must())return;closeSheet();const t=postText(x);pendingQ={t:t.length>600?t.slice(0,600)+"…":t,src:pName(x)+(x.act?" — "+x.b.title:""),ref:x.act?{b:x.b.id,p:1}:null};location.hash="#/qabasat"}
 else if(a==="phide"){if(!GH.on)return toast("فعّل الإدارة المباشرة أولًا.");const on=!x.hide;try{await GH.editJSON("data/posts.json",o=>{(o.items||[]).forEach(y=>{if(y.id===id){if(on)y.hide=1;else delete y.hide}});return o},on?"منشور: إخفاء عن الجمهور":"منشور: إظهار للجمهور");closeSheet();toast(on?"أُخفي المنشور عن الجمهور (تراه الإدارة فقط) دون حذفه.":"أُظهر المنشور للجمهور.");POSTS=null;route()}catch(e){toast("تعذر الحفظ: "+(e.message||e))}}
 else if(a==="pdel"){if(!confirm("حذف هذا المنشور؟"))return;closeSheet();if(x.member){await Members.del(x);toast("حُذف المنشور.");return route()}
  if(x.mine){ls.set("posts_local",ls.get("posts_local",[]).filter(y=>y.id!==id))}
  else if(GH.on){await GH.editJSON("data/posts.json",o=>{o.items=(o.items||[]).filter(y=>y.id!==id);return o},"حذف منشور");toast("حُذف المنشور، ويختفي عند الجميع خلال دقيقة.")}
  POSTS=null;route()}
 }catch(e){console.warn(e);toast(e.message||"تعذر تنفيذ الطلب")}}

/* ---------- حسابات المشايخ (عضو مميز بموافقة الإدارة) ---------- */
async function shAdmin(q){const el=$("#shadm");if(!el)return;if(!Cloud.on())return el.textContent="يحتاج قاعدة الحسابات.";
 let qq=Auth.sb.from("profiles").select("id,name,role,author_id,created_at,dm_ok").order("created_at",{ascending:false}).limit(60);if(q)qq=qq.ilike("name","%"+q+"%");const {data,error}=await qq;if(error){el.textContent=error.message;return}
 const au=lib.authors.filter(a=>a.col!=="turath").sort((x,y)=>x.name.localeCompare(y.name,"ar"));
 el.className="";el.innerHTML=`<p class="note">من هنا أيضًا تأذن لعضو بالمراسلة الخاصة مع الأعضاء المأذون لهم (زر «السماح بالمراسلة الخاصة»).</p><p class="mut">امنح أحد مشايخ الدعوة المؤلفين «حساب شيخ»: ينشر ما يشاء نصًا حرًا (لا يُشترط أن يكون من الكتب)، فيظهر منشوره للزوار والأعضاء في «منشورات المشايخ» وفي «مجتمع المكتبة» باسمه وصورته. يُطلب من الشيخ أولًا إنشاء حساب عادي في الموقع، ثم تبحث عنه هنا باسمه.</p>
 <form data-form="shq" class="stepper"><input name="q" placeholder="ابحث عن عضو باسمه" value="${esc(q||"")}"><button class="btn">بحث</button></form>
 ${(data||[]).map(p=>`<div class="bk"><b>${esc(p.name||"عضو")}</b> ${p.role==="sheikh"?'<em class="tag">حساب شيخ</em>':p.role!=="member"?`<em class="tag">${esc(p.role)}</em>`:""}<span>${esc((p.created_at||"").slice(0,10))}${p.author_id?" • مرتبط بـ "+esc(A(p.author_id).name):""}${p.dm_ok?" • مأذون بالمراسلة الخاصة":""}</span><button class="btn s" data-act="dmgrant" data-id="${p.id}" data-on="${p.dm_ok?0:1}">${p.dm_ok?"منع المراسلة الخاصة":"السماح بالمراسلة الخاصة"}</button>
 ${p.role==="admin"||p.role==="editor"?"":`<div class="row" style="margin-top:6px"><select data-sh="${p.id}"><option value="">— اختر المؤلف المرتبط —</option>${au.map(a=>`<option value="${a.id}" ${a.id===p.author_id?"selected":""}>${esc(a.name)}</option>`).join("")}</select>${p.role==="sheikh"?`<button class="btn s" data-act="shgrant" data-id="${p.id}" data-on="1">حفظ الربط</button><button class="btn s danger" data-act="shgrant" data-id="${p.id}" data-on="0">سحب الخاصية</button>`:`<button class="btn s p" data-act="shgrant" data-id="${p.id}" data-on="1">منحه حساب شيخ</button>`}</div>`}</div>`).join("")||'<p class="mut">لا نتائج.</p>'}`}
document.addEventListener("submit",e=>{const f=e.target.closest('[data-form="shq"]');if(!f)return;e.preventDefault();e.stopImmediatePropagation();shAdmin(f.q.value.trim())},true);
document.addEventListener("click",async e=>{const el=e.target.closest('[data-act="shgrant"],[data-act="shpost"]');if(!el)return;
 if(el.dataset.act==="shpost"){if(!Cloud.isSheikh()&&!Cloud.isPremium())return;openDlg(`<h3>منشور جديد</h3><p class="mut">${Cloud.isSheikh()?"يظهر باسمك في «منشورات المشايخ» وفي «مجتمع المكتبة».":"منشور حر باسمك (عضو مميز) يظهر في «مجتمع المكتبة»."}</p><form data-form="shpost"><textarea name="t" maxlength="6000" style="min-height:200px" required placeholder="اكتب منشورك…"></textarea><button class="btn p" style="margin-top:8px">نشر</button></form>`);return}
 try{const on=el.dataset.on==="1",sel=document.querySelector(`select[data-sh="${el.dataset.id}"]`),aid=sel&&sel.value||null;if(on&&!aid&&!confirm("لم تختر المؤلف المرتبط؛ يظهر المنشور باسم العضو. متابعة؟"))return;if(!on&&!confirm("سحب خاصية حساب الشيخ؟"))return;
  const {error}=await Auth.sb.from("profiles").update(on?{role:"sheikh",author_id:aid}:{role:"member",author_id:null}).eq("id",el.dataset.id);if(error)throw new Error(error.message);
  try{await Auth.sb.from("notifications").insert({user_id:el.dataset.id,title:on?"منحتك إدارة المكتبة «حساب شيخ»: يمكنك النشر في منشورات المشايخ":"سُحبت خاصية حساب الشيخ",url:"#/posts?k=posts"})}catch(x){}
  toast(on?"مُنح حساب الشيخ":"سُحبت الخاصية");shAdmin()}catch(x){toast(x.message)}});
document.addEventListener("submit",async e=>{const f=e.target.closest('[data-form="shpost"]');if(!f)return;e.preventDefault();e.stopImmediatePropagation();const b=f.querySelector("button");b.disabled=true;
 try{const x=await Members.publishFree(f.t.value.trim());dlg().close();toast("نُشر منشورك");location.hash="#/post/"+x.id}catch(x){alert(x.message);b.disabled=false}},true);

/* ---------- إدارة التشكيل ---------- */
async function tkAdmin(){const el=$("#tkadm");if(!el)return;TK.list=null;TK.busy=false;await TK.init();const L=TK.list||{};let Q={items:[]};try{const r=await fetch(TK.raw("_queue.json"));if(r.ok)Q=await r.json()}catch(e){}
 const bs=lib.books.filter(b=>kindOf(b)==="book"&&!b.demo&&b.col==="dawah").sort((x,y)=>(x.col===y.col?0:x.col==="dawah"?-1:1)||(x.n||0)-(y.n||0));
 el.className="";el.innerHTML=`<p class="note">خدمة التشكيل لكتب مكتبة الدعوة وحدها في هذه المرحلة: تُشكَّل وتُراجَع تلقائيًا، ويمكنك تقديم كتاب على غيره في الطابور. أما كتب التراث فيُعرض تشكيلها الأصلي (إن كانت مشكولة في طبعتها) ويُخفى بحسب اختيار القارئ.</p><p class="mut">يُشكَّل الكتاب ليلًا بالحصة المجانية: يشكّله Gemini بحسب الإعراب والصرف، ثم تراجعه جولة تدقيق مستقلة (Gemini Pro إن أتاحت الحصة) كلمة كلمة. ولا يتغير حرف من نص الكتاب: تُنقل الحركات وحدها إلى حروفه، وما اختلفت حروفه يبقى كما هو. ولا تُشكَّل كتب التحويل الآلي إلا بعد اكتمال تدقيقها، ويُعاد تشكيل أي صفحة يُصحَّح نصها.</p>
 <p class="note">يظهر التشكيل لك أنت للمعاينة، ولا يظهر للأعضاء إلا بعد «اعتماد العرض» لكل كتاب.</p>
 <form data-form="tkq" class="stepper"><select name="b">${bs.map(b=>`<option value="${b.id}">${esc(b.setTitle||b.title)}</option>`).join("")}</select><button class="btn p">قدّمه في الطابور</button></form>
 ${(Q.items||[]).length?`<p class="mut">في المقدمة: ${Q.items.map(x=>esc((B(x.id||x)||{}).title||x.id||x)).join("، ")}</p>`:""}
 ${Object.entries(L).map(([id,x])=>{const b=B(id);return`<div class="bk"><b>${esc(b?b.setTitle||b.title:id)}</b> ${x.ok?'<em class="tag">معروض للأعضاء</em>':'<em class="tag">معاينة</em>'}<span>شُكّلت ${toAr(x.n)} من ${toAr(x.of)} صفحة • دُقق بمحرك ثانٍ ${toAr(x.rev||0)} • ${esc(x.upd||"")}</span><div class="row" style="margin-top:6px"><a class="btn s nf" href="#/book/${id}/1">معاينة</a><button class="btn s nf" data-act="tkok" data-id="${id}" data-on="${x.ok?0:1}">${x.ok?"إيقاف العرض":"اعتماد العرض للأعضاء"}</button></div></div>`}).join("")||'<p class="mut">لم يُشكَّل كتاب بعد؛ أول جولة الليلة بإذن الله.</p>'}`}
document.addEventListener("click",async e=>{const el=e.target.closest('[data-act="tkok"]');if(!el)return;try{const on=el.dataset.on==="1";if(on&&!confirm("اعتماد تشكيل هذا الكتاب وعرضه للأعضاء؟"))return;await GH.editJSON("data/tashkeel/_list.json",o=>{if(o[el.dataset.id]){if(on)o[el.dataset.id].ok=1;else o[el.dataset.id].ok=0}return o},(on?"اعتماد تشكيل: ":"إيقاف عرض تشكيل: ")+el.dataset.id,true);toast(on?"اعتُمد التشكيل؛ يظهر للأعضاء خلال دقائق":"أوقف العرض");tkAdmin()}catch(x){toast(x.message)}});
document.addEventListener("submit",async e=>{const f=e.target.closest('[data-form="tkq"]');if(!f)return;e.preventDefault();e.stopImmediatePropagation();try{const id=f.b.value;await GH.editJSON("data/tashkeel/_queue.json",o=>{o=o||{items:[]};o.items=[{id}].concat((o.items||[]).filter(x=>(x.id||x)!==id));return o},"تشكيل: تقديم «"+((B(id)||{}).title||id)+"»");toast("قُدّم الكتاب؛ يبدأ تشكيله خلال دقائق");tkAdmin()}catch(x){toast(x.message)}},true);

/* ---------- تصحيحات القراء ---------- */
async function corrList(){const el=$("#corrs");if(!el)return;const {data,error}=await Auth.sb.from("corrections").select("*").eq("status","pending").order("created_at",{ascending:true}).limit(50);
 if(error){el.innerHTML=`<p class="note">${esc(error.message)}</p>`;return}
 el.innerHTML=(data||[]).map(r=>{if(String(r.book_id).startsWith("q:")&&typeof QFIX!=="undefined")return QFIX.corrHtml(r);const b=B(r.book_id);return`<div class="studio corr" data-cid="${r.id}" data-id="${esc(r.book_id)}" data-p="${r.page}" style="margin-top:10px"><b>${esc(b?b.title:r.book_id)}</b> — صفحة ${toAr(r.page)} <span class="mut">من ${esc(r.user_name||"عضو")} • ${esc(ago(r.created_at))}</span>${r.note?`<p>${esc(r.note)}</p>`:""}<textarea style="min-height:180px">${esc(r.proposed)}</textarea><div class="row"><button class="btn p nf" data-act="corrok"${GH.on?"":" disabled title=\"يحتاج مفتاح الإدارة المباشرة\""}>اعتماد ونشر</button><button class="btn nf" data-act="corrno">رفض</button>${b?`<a class="btn nf" href="#/book/${b.id}/${r.page}" target="_blank">النص الحالي</a>`:""}</div></div>`}).join("")||'<p class="mut">لا توجد تصحيحات بانتظار المراجعة.</p>'}
async function corrDecide(el){const box=el.closest(".corr"),ok=el.dataset.act==="corrok";
 try{if(ok&&!box.dataset.q){if(!GH.on)throw new Error("فعّل الإدارة المباشرة (مفتاح المشرف) أولًا ليُنشر التصحيح.");const b=await loadBook(box.dataset.id);await ghSavePage(b,+box.dataset.p-1,box.querySelector("textarea").value)}
  const {error}=await Auth.sb.from("corrections").update({status:ok?"accepted":"rejected"}).eq("id",+box.dataset.cid);if(error)throw new Error(error.message);
  box.outerHTML=`<p class="mut">${ok?"✓ اعتُمد التصحيح ونُشر، ويظهر للجميع خلال دقيقة.":"رُفض التصحيح."}</p>`}catch(e){alert(e.message)}}

/* ---------- التنقل بالسحب بين الأقسام الرئيسية ----------
   الرئيسية ← كتب الدعوة ← كتب التراث ← منشورات. السحب من اليسار إلى اليمين ينقل إلى القسم التالي، وعكسه إلى السابق،
   والصفحة تتبع الإصبع أثناء السحب ثم تنزلق إلى مكانها. وشريط الأقسام السفلي يدل على موضعك ويتحرك مع السحب. */

/* قوائم المؤلفين في شاشات الرفع والإدارة (قرار المالك 74025774): بحث نصي، ترتيب أبجدي، تثبيت كبار المشايخ أولًا.
   المثبَّتون بترتيب ذكره المالك: إسماعيل المقدم، برهامي، أحمد فريد، أحمد حطيبة (المقصود بـ«أحمد الطيب» بتأكيد المالك 74165133)، سعيد عبدالعظيم، مصطفى دياب، شريف الهواري، الشحات (أحمد الطيب لا يوجد في فهرس المؤلفين) */
const AUPIN=["a1","a2","a4","a3","a5","w88","w221","w225","w5","a6"];
function authEnh(sel){try{if(sel.dataset.asx||sel.multiple||sel.size>1||typeof lib==="undefined"||!lib.authors)return;if(!(isAdmin()||(typeof Cloud!=="undefined"&&Cloud.staff&&Cloud.staff())||can("upload")||can("tafrigh_upload")))return;
 const ids=new Set(lib.authors.map(x=>x.id)),os=[...sel.options],au=os.filter(o=>ids.has(o.value));if(au.length<20||au.length<os.length*0.6)return;sel.dataset.asx="1";
 const i0=os.indexOf(au[0]),i1=os.indexOf(au[au.length-1]),lead=os.slice(0,i0).map(o=>o.cloneNode(true)),trail=os.slice(i1+1).map(o=>o.cloneNode(true));
 const strip=n=>String(n).replace(/^(الشيخ|الإمام|العلامة|الدكتور|الأستاذ|الحافظ)\s+/,""),key=o=>norm(strip(o.textContent)),pin=AUPIN.map(id=>au.find(o=>o.value===id)).filter(Boolean),DW=au.filter(o=>(lib.authors.find(x=>x.id===o.value)||{}).col==="dawah").length>=au.length*0.9,rest0=au.filter(o=>!DW||!AUPIN.includes(o.value)),rest=DW?rest0.sort((x,y)=>strip(x.textContent).localeCompare(strip(y.textContent),"ar")):rest0;
 const inp=document.createElement("input");inp.type="search";inp.placeholder="ابحث عن مؤلف: اكتب أول الاسم";inp.setAttribute("aria-label","بحث في المؤلفين");inp.style.cssText="width:100%;margin-bottom:4px";sel.parentNode.insertBefore(inp,sel);
 const build=w=>{const prev=sel.value;sel.innerHTML="";lead.forEach(o=>sel.appendChild(o.cloneNode(true)));
  if(!w&&!DW){rest.forEach(o=>sel.appendChild(o.cloneNode(true)))}else if(!w){const g1=document.createElement("optgroup");g1.label="كبار المشايخ";pin.forEach(o=>g1.appendChild(o.cloneNode(true)));const g2=document.createElement("optgroup");g2.label="الكل (أبجديًا)";rest.forEach(o=>g2.appendChild(o.cloneNode(true)));if(pin.length)sel.appendChild(g1);sel.appendChild(g2)}
  else{const m=(DW?pin:[]).concat(rest).filter(o=>norm(o.textContent).includes(w));m.sort((x,y)=>(key(x).startsWith(w)?0:1)-(key(y).startsWith(w)?0:1));m.forEach(o=>sel.appendChild(o.cloneNode(true)))}
  trail.forEach(o=>sel.appendChild(o.cloneNode(true)));if([...sel.options].some(o=>o.value===prev))sel.value=prev;else if(w){const f=[...sel.options].find(o=>ids.has(o.value));if(f)sel.value=f.value}};
 inp.oninput=()=>build(norm(inp.value).trim());build("")}catch(e){}}
try{new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType!==1)continue;(n.tagName==="SELECT"?[n]:[...n.querySelectorAll("select")]).forEach(authEnh)}}).observe(document.body,{childList:true,subtree:true})}catch(e){}

/* ---------- أدوات الشبهات والردود (إدارة خاصة — طلب المدير ٩ ديسمبر ٢٠٢٥) ----------
   أداتان داخل لوحة الإدارة للمالك وفريق الشبهات (صلاحية shubuhat)، لا واجهة عامة:
   ١) تسجيل الشبهات: نص أو إملاء صوتي (🎤 على الخانة) أو تسجيل مقطع يُحفظ ويُفرَّغ، وحالة كل شبهة ظاهرة.
   ٢) موارد الردود: روابط (Drive/PDF/فيديو/صوت/YouTube) أو ملفات مرفوعة، مربوطة بشبهة أو موضوع.
   التخزين خاص (اختيار المالك 82822524 «افعل الأفضل»): جدولا Supabase ‏shubuhat_intake و shubuhat_resources
   بسياسات RLS (is_staff أو has_perm('shubuhat'))، والمقاطع والملفات في صندوق التخزين الخاص inbox.
   الترحيل: supabase/migrations/2026-12-09-shubuhat-intake.sql. */
const SHBADM=(()=>{
 const ST={new:"جديد",doing:"قيد المعالجة",answered:"فيه رد",unanswered:"بلا رد"};
 const AXES=["سياسية","منهجية عقدية","علمية","فقهية","شخصية","سياسية منهجية"];
 const T_I="shubuhat_intake",T_R="shubuhat_resources",BUCKET="inbox",MAXF=45*1024*1024;
 const db=()=>{if(!(window.Auth&&Auth.sb))throw new Error("تحتاج الأداتان تسجيل الدخول بحساب الإدارة؛ التخزين في قاعدة بيانات خاصة لا بمفتاح المستودع.");return Auth.sb};
 const needMsg='<p class="note">هاتان الأداتان تحفظان في قاعدة بيانات خاصة: سجّل الدخول بحساب الإدارة أو حساب فريق الشبهات من <a href="#/account">صفحة الحساب</a>.</p>';
 const who=()=>isAdmin()?"المدير":"الفريق";
 const chip=s=>`<span class="shbst shbst-${s}">${ST[s]||esc(s||"")}</span>`;
 const dAr=t=>{try{return new Date(t).toLocaleString("ar-EG",{dateStyle:"medium",timeStyle:"short"})}catch(e){return""}};
 const fname=u=>{try{return decodeURIComponent(String(u).split("/").pop())}catch(e){return u}};
 const kindOf=u=>{u=(u||"").toLowerCase();if(/youtube\.com|youtu\.be/.test(u))return"يوتيوب";if(/drive\.google\.|docs\.google\./.test(u))return"Drive";if(/\.pdf(\?|$)/.test(u))return"PDF";if(/\.(docx?|txt|md)(\?|$)/.test(u))return"ملف نصي";if(/\.(mp3|m4a|wav|ogg|webm)(\?|$)/.test(u))return"صوت";if(/\.(mp4|mov)(\?|$)/.test(u))return"فيديو";return"رابط"};
 const stSel=x=>`<select name="st">${Object.keys(ST).map(v=>`<option value="${v}"${x.st===v?" selected":""}>${ST[v]}</option>`).join("")}</select>`;
 async function listAll(t){const{data,error}=await db().from(t).select("*").order("at",{ascending:false});if(error)throw new Error(error.message);return data||[]}
 async function openFile(path){try{const{data,error}=await db().storage.from(BUCKET).createSignedUrl(path,3600);if(error)throw error;if(data&&data.signedUrl)window.open(data.signedUrl,"_blank","noopener")}catch(e){toast("تعذّر فتح الملف: "+(e.message||e))}}
 const fileA=(p,label)=>`<a href="#" data-shbfile="${esc(p)}">${esc(label||fname(p))}</a>`;
 const itH=(x,k)=>`<div class="card shb-it">
  <div class="row" style="align-items:center;gap:8px;flex-wrap:wrap">${chip(x.st)}<b style="flex:1;min-width:180px">${esc(x.t)}</b><span class="mut">${dAr(x.at)}${x.by?" • "+esc(x.by):""}</span></div>
  <div class="mut" style="margin:2px 0">${x.ax?esc(x.ax)+" — ":""}${x.cn?"الركن "+toAr(x.cn)+" — ":""}${x.kind==="voice"?"🎙️ مقطع صوتي":x.kind==="file"?"📎 ملف مرفوع":x.kind==="public"?"📨 وردت من الزائرين":k==="r"?"🔗 "+esc(x.kd||"رابط"):"📝 نص"}</div>
  <details><summary>التفصيل والمتابعة</summary>
   ${x.x?`<p style="white-space:pre-line;margin:8px 0">${esc(x.x)}</p>`:""}
   ${x.audio?`<p style="margin:4px 0">🎙️ ${fileA(x.audio,"تشغيل المقطع الصوتي")}</p>`:""}
   ${(x.links||[]).map(u=>`<p style="margin:4px 0">🔗 <a href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a></p>`).join("")}
   ${(x.files||[]).map(u=>`<p style="margin:4px 0">📎 ${fileA(u)}</p>`).join("")}
   ${x.to_ref||x.tp?`<p class="mut">يرتبط بـ: ${esc(x.tp||x.to_title||x.to_ref||"")}</p>`:""}
   ${x.n?`<p class="mut">ملاحظة: ${esc(x.n)}</p>`:""}
   <form data-form="shbupd" data-k="${k}" data-id="${esc(x.id)}">
    <div class="row" style="align-items:end"><div><label>الحالة</label>${stSel(x)}</div>
    <div style="flex:2;min-width:200px"><label>${k==="i"?"خلاصة الرد وأين وُجد (يملؤها فريق المعالجة)":"نتيجة المعالجة"}</label><input name="ans" value="${esc(x.ans||"")}" maxlength="500"></div></div>
    <button class="btn s p">حفظ المتابعة</button> <span class="mut shbupdst"></span>
   </form>
  </details></div>`;
 const listH=(items,k,flt)=>{const l=items.filter(x=>!flt||x.st===flt);
  return l.length?l.map(x=>itH(x,k)).join(""):'<p class="mut">لا عناصر بهذه الحالة.</p>'};
 const fltH=(id)=>`<div class="row" style="align-items:center;margin:6px 0"><label for="${id}" style="margin:0">العرض:</label><select id="${id}" style="width:auto"><option value="">الكل</option>${Object.keys(ST).map(v=>`<option value="${v}">${ST[v]}</option>`).join("")}</select></div>`;
 // تسجيل مقطع صوتي: يُرفع إلى صندوق التخزين الخاص ويُفرَّغ بخادم الموقع (VOICE.stt) ثم تُراجَع الفراغ قبل الحفظ
 const rec={mr:null,chunks:[],stream:null,blob:null,t0:0};
 const recExt=t=>/mp4|m4a/.test(t||"")?".m4a":/ogg/.test(t||"")?".ogg":".webm";
 async function recToggle(){
  const b=$("#shbrec"),st=$("#shbrecst");if(!b)return;
  if(rec.mr&&rec.mr.state==="recording"){rec.mr.stop();return}
  if(!navigator.mediaDevices||!window.MediaRecorder){st.textContent="هذا المتصفح لا يدعم التسجيل؛ استخدم زر 🎤 على خانة النص للإملاء.";return}
  try{if(window.MODS&&MODS.one)MODS.one("voice.js")}catch(e){}
  try{rec.stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){st.textContent="لم يُسمح بالميكروفون.";return}
  rec.chunks=[];rec.mr=new MediaRecorder(rec.stream);rec.mr.ondataavailable=e=>rec.chunks.push(e.data);
  rec.mr.onstop=()=>{rec.stream.getTracks().forEach(t=>t.stop());rec.blob=new Blob(rec.chunks,{type:rec.mr.mimeType||"audio/webm"});b.textContent="🎙️ تسجيل جديد";st.textContent="";
   const secs=Math.round((Date.now()-rec.t0)/1000);
   $("#shbrecbox").innerHTML=`<div class="note">مقطع محفوظ مؤقتًا (${toAr(secs)} ث). راجِع التفريغ ثم احفظ.</div>
    <audio controls src="${URL.createObjectURL(rec.blob)}" style="width:100%"></audio>
    <form data-form="shbvoice">
     <label>عنوان الشبهة</label><input name="t" required maxlength="200">
     <label>التفريغ (يُملأ تلقائيًا خلال لحظات — راجعه وصححه)</label><textarea name="x" id="shbvtext" rows="4" maxlength="6000"></textarea>
     <div class="row"><div><label>المحور (اختياري)</label><select name="ax"><option value="">—</option>${AXES.map(a=>`<option>${a}</option>`).join("")}</select></div>
     <div><label>الركن (اختياري)</label><select name="cn"><option value="">—</option><option value="1">١: الدعوة وحزب النور ورموزها</option><option value="2">٢: الإسلام والسنة والمنهج السلفي</option></select></div></div>
     <button class="btn p">حفظ الشبهة الصوتية</button> <span id="shbvst" class="mut"></span>
    </form>`;
   (async()=>{try{if(!window.VOICE&&window.MODS&&MODS.one)await MODS.one("voice.js");
    if(window.VOICE&&VOICE.stt){const t=await VOICE.stt(rec.blob,"شبهة من الشبهات الواردة على الدعوة السلفية");const ta=$("#shbvtext");if(ta&&t)ta.value=t}
    else{const ta=$("#shbvtext");if(ta)ta.placeholder="التفريغ الآلي غير متاح الآن؛ اكتب نص الشبهة أو دعه ليُفرَّغ لاحقًا."}}catch(e){}})()};
  rec.mr.start();rec.t0=Date.now();b.textContent="⏹ إنهاء التسجيل";st.textContent="يسجّل…";
 }
 async function saveVoice(f){
  const st=$("#shbvst");st.textContent="جارٍ الحفظ…";
  const id="i"+Date.now().toString(36),t=f.t.value.trim(),x=f.x.value.trim();
  let audio="";
  if(rec.blob){if(rec.blob.size>MAXF)throw new Error("المقطع أكبر من ٤٥ ميجابايت؛ قسّمه أو ارفعه إلى Drive وأضفه من أداة الموارد.");
   const path="shb-voice/"+id+recExt(rec.blob.type);
   const{error:ue}=await db().storage.from(BUCKET).upload(path,rec.blob,{contentType:rec.blob.type||"audio/webm"});if(ue)throw new Error("تعذّر حفظ المقطع: "+ue.message);audio=path}
  const{error}=await db().from(T_I).insert({id,kind:"voice",t,x,ax:f.ax.value,cn:f.cn.value||null,st:"new",by:who(),audio});if(error)throw new Error(error.message);
  rec.blob=null;$("#shbrecbox").innerHTML="";toast("سُجّلت الشبهة الصوتية");intake()
 }
 async function addIntake(f){
  const st=$("#shbst");st.textContent="جارٍ الحفظ…";
  const t=f.t.value.trim(),x=f.x.value.trim();if(!t)return;
  const{error}=await db().from(T_I).insert({id:"i"+Date.now().toString(36),kind:"text",t,x,ax:f.ax.value,cn:f.cn.value||null,st:"new",by:who()});if(error)throw new Error(error.message);
  f.reset();f.t.focus();st.textContent="✓ سُجّلت — أدخل التالية";setTimeout(()=>{if(st.textContent[0]==="✓")st.textContent=""},2500);intake()
 }
 async function addRes(f){
  const st=$("#shbresst");st.textContent="جارٍ الحفظ…";
  const id="r"+Date.now().toString(36),t=f.t.value.trim(),u=f.u.value.trim(),files=[];
  const fs=[...(f.f.files||[])];
  for(const fl of fs){if(fl.size>MAXF)throw new Error("الملف «"+fl.name+"» أكبر من ٤٥ ميجابايت؛ ارفعه إلى Drive والصق رابطه بدلًا منه.")}
  for(const fl of fs){const safe=fl.name.replace(/[^\w؀-ۿ.-]+/g,"-");const path="shb-files/"+id+"-"+safe;
   const{error:ue}=await db().storage.from(BUCKET).upload(path,fl,{contentType:fl.type||"application/octet-stream"});if(ue)throw new Error("تعذّر رفع «"+fl.name+"»: "+ue.message);files.push(path)}
  if(!u&&!files.length)throw new Error("أضف رابطًا أو ملفًا واحدًا على الأقل.");
  const to=f.to.value,toTitle=to?(f.to.options[f.to.selectedIndex]||{}).textContent:"";
  const{error}=await db().from(T_R).insert({id,kind:files.length?"file":"link",t,u,links:u?[u]:[],files,to_ref:to||null,to_title:toTitle,tp:f.tp.value.trim(),n:f.n.value.trim(),kd:kindOf(u||files[0]||""),st:"new",by:who()});if(error)throw new Error(error.message);
  f.reset();st.textContent="✓ حُفظ المورد";setTimeout(()=>{if(st.textContent[0]==="✓")st.textContent=""},2500);res()
 }
 async function upd(f){
  const st=f.querySelector(".shbupdst"),k=f.dataset.k;
  const{error}=await db().from(k==="i"?T_I:T_R).update({st:f.st.value,ans:f.ans.value.trim()}).eq("id",f.dataset.id);if(error)throw new Error(error.message);
  if(st)st.textContent="✓";setTimeout(()=>{if(st)st.textContent=""},2000)
 }
 async function intake(){
  const box=$("#shblist");if(!box)return;
  if(!(window.Auth&&Auth.sb)){box.innerHTML=needMsg;return}
  try{const items=await listAll(T_I),flt=($("#shbflt")||{}).value||"";
   box.innerHTML=`<p class="mut">${toAr(items.length)} شبهة مسجلة.</p>`+fltH("shbflt")+listH(items,"i",flt);
   $("#shbflt").onchange=intake
  }catch(e){box.innerHTML=`<p class="note">تعذّر تحميل السجل: ${esc(e.message||e)}</p>`}
 }
 async function res(){
  const box=$("#shbreslist");if(!box)return;
  if(!(window.Auth&&Auth.sb)){box.innerHTML=needMsg;return}
  try{
   const[items,intk]=await Promise.all([listAll(T_R),listAll(T_I)]);
   const sel=$("#shbresto");
   if(sel)sel.innerHTML='<option value="">—</option>'+intk.map(x=>`<option value="${esc(x.id)}">${esc(x.t.slice(0,60))}</option>`).join("");
   const flt=($("#shbrflt")||{}).value||"";
   box.innerHTML=`<p class="mut">${toAr(items.length)} موردًا مسجلًا.</p>`+fltH("shbrflt")+listH(items,"r",flt);
   $("#shbrflt").onchange=res
  }catch(e){box.innerHTML=`<p class="note">تعذّر تحميل السجل: ${esc(e.message||e)}</p>`}
 }
 function init(tab){
  if(tab==="shubuhat"){try{if(window.MODS&&MODS.one)MODS.one("voice.js")}catch(e){}intake();const b=$("#shbrec");if(b)b.onclick=()=>recToggle().catch(e=>{const st=$("#shbrecst");if(st)st.textContent=e.message||String(e)})}
  else if(tab==="shbres")res()
 }
 document.addEventListener("submit",async e=>{
  const f=e.target.closest('[data-form="shbadd"],[data-form="shbresadd"],[data-form="shbupd"],[data-form="shbvoice"]');if(!f)return;
  e.preventDefault();e.stopImmediatePropagation();
  try{const k=f.dataset.form;
   if(k==="shbadd")await addIntake(f);else if(k==="shbresadd")await addRes(f);else if(k==="shbupd")await upd(f);else await saveVoice(f)
  }catch(x){alert(x.message||x)}
 },true);
 document.addEventListener("click",e=>{
  const a=e.target.closest("[data-shbfile]");if(!a)return;e.preventDefault();openFile(a.dataset.shbfile)
 },true);
 return{init,ST,AXES};
})();

/* v2 — الضغط المطول على زر العزو: القفز إلى الحاشية المرقمة المطابقة أو إلى كتلة الحواشي (.fns) وفتحها إن كانت مطوية. */
(function(){let t=null,fired=false;
 const stop=()=>{if(t){clearTimeout(t);t=null}};
 const art=el=>el.closest('article,.mwart,.rd')||document;
 const srcLink=el=>{const c=el.closest('.cit');const a=c&&c.querySelector("a[href^='#/book/'],a[href^='#/hadith/'],a[href^='#/mawsua/'],a[href^='#/tafsir/']");return a?a.getAttribute('href'):null};
 const fnEntry=el=>{const fn=el.dataset&&el.dataset.fn;if(!fn)return null;const a=art(el);
   const b=a.querySelector('.fnb .fnbk[data-fn="'+fn+'"]')||a.querySelector('.fnbk[data-fn="'+fn+'"]');
   return b?(b.closest('p')||b):null};
 const noteBlock=el=>art(el).querySelector('.fns,.cfoot,.jwsrc,.cfwrap,.mwlist,.snrefs');
 const reveal=blk=>{if(!blk)return;if(blk.classList.contains('fold')){const b=blk.querySelector('.fnt');if(b)b.click()}};
 const flash=el=>{if(!el)return;const old=el.getAttribute('style')||'';
   el.setAttribute('style',old+';outline:3px solid #c9a227;outline-offset:3px;background:#fff6d5;border-radius:4px;transition:background .3s');
   setTimeout(()=>el.setAttribute('style',old),2200)};
 document.addEventListener('pointerdown',e=>{const b=e.target.closest('.cit .cbx')||e.target.closest('[data-mw="fn"]')||e.target.closest('[data-cite]');if(!b)return;fired=false;
  t=setTimeout(()=>{fired=true;
   if(b.dataset.cite){const box=art(b);const li=box.querySelector('#shc-'+b.dataset.cite);if(li){li.scrollIntoView({behavior:'smooth',block:'center'});flash(li);return}}
   if(b.dataset.mw==='fn'){const box=art(b);const li=box.querySelector('#mwsrc-'+b.dataset.n);if(li){const sec=li.closest('.mwsrc');if(sec)sec.open=true;li.scrollIntoView({behavior:'smooth',block:'center'});flash(li);return}}
   const sn=b.dataset.snr;if(sn){const box=art(b);const li=box.querySelector('#snr'+sn);const det=box.querySelector('.snrefs');if(det)det.open=true;if(li){li.scrollIntoView({behavior:'smooth',block:'center'});li.classList.add('lsn-on');setTimeout(()=>li.classList.remove('lsn-on'),2400);return}}
   if(b.classList.contains('cbn')||b.dataset.fn){
     const f=fnEntry(b);if(f){reveal(f.closest('.fns'));f.scrollIntoView({behavior:'smooth',block:'center'});flash(f);return}
     const h=srcLink(b);if(h){location.hash=h;return}
   }
   const blk=noteBlock(b);
   if(blk){reveal(blk);blk.scrollIntoView({behavior:'smooth',block:'center'});flash(blk);return}
   window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'});
  },500);},{passive:true});
 document.addEventListener('pointerup',stop,{passive:true});
 document.addEventListener('pointercancel',stop,{passive:true});
 document.addEventListener('pointermove',e=>{if(t&&(Math.abs(e.movementX||0)>5||Math.abs(e.movementY||0)>5))stop()},{passive:true});
 document.addEventListener('click',e=>{if(!e.target.closest('.cbx')&&!e.target.closest('[data-mw="fn"]')&&!e.target.closest('[data-cite]'))return;if(fired){fired=false;e.stopPropagation();e.preventDefault();}},true);
})();
