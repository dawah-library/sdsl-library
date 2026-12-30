/* رابط «النسخة المحررة» في صفحة الدرس.
   يظهر فقط حين تكون للمادة طبقة تحرير معتمدة في data/tf-approved.json، فلا يظهر رابط ميت لبقية المواد.
   لا يغيّر نص الصفحة ولا التوجيه؛ يضيف زرًّا في رأس الصفحة بجوار بيانات الكتاب. */
(() => {
  if (window.__tfEditLink) return;
  window.__tfEditLink = 1;
  let ids = null, at = 0, timer = 0, busy = false;
  const load = async () => {
    if (ids && Date.now() - at < 6e5) return ids;
    try {
      const r = await fetch("/data/tf-approved.json", { cache: "no-store" });
      ids = new Set(r.ok ? await r.json() : []);
    } catch (e) { ids = ids || new Set(); }
    at = Date.now();
    return ids;
  };
  const run = async () => {
    if (busy) return;
    if (document.querySelector(".tfedit-link")) return;
    const m = location.pathname.match(/^\/book\/([^/]+)\/\d+/);
    if (!m) return;
    const head = document.querySelector(".desk .rhead") || document.querySelector("#paper .rhead") || document.querySelector(".rhead");
    if (!head) return;
    busy = true;
    try {
      const id = decodeURIComponent(m[1]);
      const set = await load();
      if (!set.has(id) || document.querySelector(".tfedit-link")) return;
      const a = document.createElement("a");
      a.className = "btn s tfedit-link";
      a.href = "#/tfbook/" + encodeURIComponent(id);
      a.textContent = "📘 النسخة المحررة";
      const meta = head.querySelector(".mut");
      if (meta) meta.parentNode.insertBefore(a, meta.nextSibling);
      else head.appendChild(a);
    } finally { busy = false; }
  };
  const kick = () => { if (document.querySelector(".tfedit-link")) return; clearTimeout(timer); timer = setTimeout(run, 120); };
  addEventListener("hashchange", kick);
  addEventListener("popstate", kick);
  document.addEventListener("DOMContentLoaded", kick);
  try { new MutationObserver(kick).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) { }
  kick();
})();
