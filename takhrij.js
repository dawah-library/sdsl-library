/* طبقة التخريج: تعليقات الألباني من «تمام المنة» على أحاديث «فقه السنة»، مقتطفات قصيرة منسوبة تُعرض تحت الصفحة.
   لا تُعرض أحكام مستخرجة آليًّا: المقتطف نص المصنِّف كما هو، والحكم الكامل في كتابه المطبوع. ما لم يُطابَق حرفيًّا لا يظهر له شيء. */
const TAKHRIJ = (() => {
  let D = null, P = null;
  const E = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const load = () => P || (P = fetch("data/takhrij/albani-tamam.json").then(r => r.ok ? r.json() : null).then(j => { D = j; return j; }).catch(() => null));
  async function page(b, p) {
    if (!b) return;
    const m = /^fiqhsunna-v0(\d)$/.exec(b.id || "");
    const j = (m || b.tfauto) ? await load() : null; if (!j) return;
    let L = [], ttl = "تخريج الألباني على أحاديث هذه الصفحة";
    if (m) { const v = +m[1]; L = (j.entries || []).filter(e => e.vol === v && e.page === p && e.c); }
    else { const mp = ((j.sharh || {})[b.id] || {})[String(p)] || []; L = (j.entries || []).filter(e => e.c && mp.some(x => x[0] === e.vol && x[1] === e.page)).slice(0, 4); ttl = "تخريج الألباني لما يقرؤه الشيخ من الكتاب في هذه الصفحة"; }
    const old = document.getElementById("tmk"); if (old) old.remove();
    if (!L.length) return;
    const foot = document.querySelector("#paper .foot"); if (!foot) return;
    const d = document.createElement("details"); d.id = "tmk"; d.className = "tmk";
    d.innerHTML = `<summary>${ttl} (${L.length})</summary>` + L.map(e => `<div class="tmb"><div class="tmq">${E(e.q.length > 140 ? e.q.slice(0, 140) + " …" : e.q)}</div><p>${E(e.c)}</p><small>مقتطف من «تمام المنة» للشيخ الألباني رحمه الله، وهو مقتطف قصير لا يغني عن الكتاب؛ راجع الكتاب المطبوع للحكم كاملًا.</small></div>`).join("");
    foot.parentNode.insertBefore(d, foot);
  }
  return { page };
})();
