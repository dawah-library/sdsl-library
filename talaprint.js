/* «مطبوعات الطلائع» — أنشطة منزلية قابلة للطباعة (تطوير ركن الطلائع، ديسمبر ٢٠٢٦).
   أوراق تلوين وعمل من محتوى الموقع نفسه (آيات مصحف المكتبة data/quran/quran.json، وأذكار وأحاديث من بنوك الطلائع):
   تُطبع مجانًا للبيت والمسجد وحلقات التحفيظ، بلا صور مستعارة ولا روابط خارجية.
   البيانات: data/tala-print.json — كل ورقة: id, k (t1..t4 أو "" للكل)، kind (color/complete/match/chart)، t (العنوان)، n (سطر وصف)، وجسم بحسب النوع. */
const TPRT = (() => {
  let D = null;
  const load = async () => D || (D = await fetch("data/tala-print.json").then(r => r.ok ? r.json() : null).catch(() => null) || { items: [], kinds: {} });
  const KIND = k => ((D.kinds || {})[k] || { n: k, ic: "📄" });
  const trackN = k => ({ t1: "المستكشفون الصغار", t2: "براعم المعرفة", t3: "رواد العلم", t4: "الناشئة" })[k] || "كل المراحل";
  // نص التلوين: حروف مجوفة كبيرة (تُطبع بلا حبر داخلي فتلوّنها اليد)
  const colorTxt = t => `<div class="tpcolor quran" dir="rtl">${esc(t)}</div>`;
  const doPrint = () => { document.body.classList.add("tprinting"); const done = () => { document.body.classList.remove("tprinting"); window.removeEventListener("afterprint", done); }; window.addEventListener("afterprint", done); window.print(); setTimeout(done, 3000); };

  function sheet(x) {
    let body = "";
    if (x.kind === "color") body = `<p class="tpn">${esc(x.n || "لوّن الحروف الجميلة")}</p>` + (x.lines || []).map(colorTxt).join("") + (x.b ? `<p class="tpb">${esc(x.b)}</p>` : "");
    else if (x.kind === "complete") body = `<p class="tpn">${esc(x.n || "أكمل الفراغ من حفظك")}</p><div class="tpcomp quran" dir="rtl">${(x.lines || []).map(l => `<p>${esc(l)}</p>`).join("")}</div>${x.b ? `<p class="tpb">${esc(x.b)}</p>` : ""}`;
    else if (x.kind === "match") body = `<p class="tpn">${esc(x.n || "صِل كل ذكر بموقفه بخط")}</p><div class="tpmatch">${(x.rows || []).map(([a, b], i) => `<div class="tpmrow"><span class="tpma">${esc(a)}</span><span class="tpmd"></span><span class="tpmb">${toAr(i + 1)}. ${esc(b)}</span></div>`).join("")}</div>`;
    else if (x.kind === "chart") body = `<p class="tpn">${esc(x.n || "أعطِ نفسك نجمة كل يوم تنجز فيه")}</p><table class="tpchart"><tr><th>النشاط</th>${["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"].map(d => `<th>${d}</th>`).join("")}</tr>${(x.rows || []).map(r => `<tr><td>${esc(r)}</td>${"<td>⭐</td>".repeat(7)}</tr>`).join("")}</table><p class="tpb">الاسم: ــــــــــــــــــــــ • الأسبوع: ــــــــــــــــــــــ</p>`;
    return `<h2 class="tpt">${KIND(x.kind).ic} ${esc(x.t)}</h2>${body}<p class="tpft">مكتبة الدعوة السلفية الرقمية — ركن الطلائع • dawahlibrary.org/#/talaea</p>`;
  }

  async function view(q, ctx) {
    const D0 = await load(); D = D0;
    const items = D0.items || [];
    if (q.p) {
      const x = items.find(i => i.id === q.p);
      if (!x) return ctx.view_(ctx.head("مطبوعات الطلائع", true) + '<p class="note">لم أجد هذه الورقة.</p></div>');
      return ctx.view_(`<div class="tala"><div class="tpno"><p><a href="#/talaea/print">← مطبوعات الطلائع</a></p>
        <p class="mut">${esc(trackN(x.k))} • ${esc(KIND(x.kind).n)} — تُطبع للبيت والمسجد وحلقات التحفيظ.</p>
        <p><button class="btn p" id="tprintbtn">🖨️ اطبع الورقة</button> <a class="btn s" href="#/talaea/print">ورقة أخرى</a></p></div>
        <div class="tpsheet">${sheet(x)}</div></div>`);
    }
    const k = /^t[1-4]$/.test(q.k || "") ? q.k : "";
    const L = items.filter(i => !k || !i.k || i.k === k);
    return ctx.view_(ctx.head("مطبوعات الطلائع", true) + `<h2 class="talat">🖨️ مطبوعات الطلائع</h2>
      <p class="mut">أوراق تلوين وعمل تُطبع في البيت: من آيات المصحف وأذكار الطلائع ومحتوى القسم. مجانية للبيت والمسجد وحلقات التحفيظ.</p>
      <div class="axf">${[["", "الكل"], ["t1", "المستكشفون"], ["t2", "البراعم"], ["t3", "الرواد"], ["t4", "الناشئة"]].map(([kk, n]) => `<a class="axc${kk === k ? " on" : ""}" href="#/talaea/print${kk ? "?k=" + kk : ""}">${n}</a>`).join("")}</div>
      <div class="talag">${L.map(x => `<a class="talac game" href="#/talaea/print?p=${esc(x.id)}"><i aria-hidden="true">${KIND(x.kind).ic}</i><b>${esc(x.t)}</b><span>${esc(trackN(x.k))} • ${esc(KIND(x.kind).n)}</span></a>`).join("") || '<p class="mut">لا أوراق بهذه المرحلة بعد.</p>'}</div></div>`);
  }
  document.addEventListener("click", e => { if (e.target && e.target.id === "tprintbtn") doPrint(); });
  return { view };
})();
