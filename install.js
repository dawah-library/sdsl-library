/* تثبيت المكتبة كتطبيق (PWA): شريط خفيف قابل للإغلاق + زر في القائمة الجانبية. بلا مكتبات، يعمل بعد الإقلاع ولا يمس السرعة.
   Android/سطح المكتب: beforeinstallprompt. iOS: تعليمات يدوية (مشاركة ← إضافة إلى الشاشة الرئيسية). لا يظهر إن كانت مثبّتة، ولا فوق الجولة التعريفية، ويختفي 7 أيام بعد الإغلاق (مرة ثم أسبوع، توجيه المالك). */
(function () {
  var KEY = "sdsl_inst_dis", DAYS = 7, dp = null, bar = null;
  var standalone = function () { try { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true } catch (e) { return false } };
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1 && /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent));
  var dismissed = function () { try { var t = +localStorage.getItem(KEY) || 0; return t && Date.now() - t < DAYS * 864e5 } catch (e) { return false } };
  var can = function () { return !standalone() && (!!dp || ios) };
  addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); dp = e; side(); setTimeout(maybe, 3000) });
  addEventListener("appinstalled", function () { dp = null; hide(true); side() });
  function hide(save) { if (bar) { bar.remove(); bar = null } if (save) try { localStorage.setItem(KEY, String(Date.now())) } catch (e) {} }
  function guide() {
    var d = document.createElement("div"); d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "تثبيت مكتبة الدعوة");
    d.style.cssText = "position:fixed;inset:0;z-index:2600;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;direction:rtl";
    d.innerHTML = '<div style="background:var(--card,#fff);color:var(--ink,#1c2b27);width:100%;max-width:460px;border-radius:16px 16px 0 0;padding:18px 18px 26px;font:15px/1.9 inherit"><b style="font-size:1.05em">تثبيت مكتبة الدعوة على الآيفون</b><ol style="margin:10px 18px 14px;padding:0"><li>افتح الموقع في متصفح Safari.</li><li>اضغط زر «مشاركة» (المربع والسهم) أسفل الشاشة.</li><li>اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».</li></ol><button type="button" style="width:100%;padding:11px;border:0;border-radius:10px;background:#0f5c4d;color:#fff;font:inherit">حسنًا</button></div>';
    d.addEventListener("click", function (e) { if (e.target === d || e.target.tagName === "BUTTON") d.remove() }); document.body.appendChild(d);
  }
  function install() {
    if (dp) { var p = dp; dp = null; p.prompt(); p.userChoice.then(function (r) { if (r && r.outcome === "accepted") hide(true); side() }).catch(function () {}) }
    else if (ios) guide();
  }
  function show() {
    if (bar || !can() || dismissed()) return;
    bar = document.createElement("div"); bar.id = "instbar"; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "تثبيت التطبيق");
    bar.style.cssText = "position:fixed;left:10px;right:10px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:2000;max-width:460px;margin:0 auto;background:#0f5c4d;color:#fff;border-radius:14px;padding:10px 12px;display:flex;align-items:center;gap:10px;direction:rtl;box-shadow:0 6px 22px rgba(0,0,0,.28);font:14px/1.6 inherit";
    bar.innerHTML = '<img src="assets/icon-192.png" alt="" width="36" height="36" style="border-radius:9px;flex:none"><span style="flex:1;min-width:0">ثبّت مكتبة الدعوة على جهازك</span><button type="button" data-i="go" style="border:0;border-radius:9px;background:#fff;color:#0f5c4d;padding:7px 14px;font:inherit;font-weight:600">تثبيت</button><button type="button" data-i="x" aria-label="إغلاق" style="border:0;background:transparent;color:#fff;font-size:20px;line-height:1;padding:4px 6px">×</button>';
    bar.addEventListener("click", function (e) { var k = e.target.getAttribute && e.target.getAttribute("data-i"); if (k === "go") { install(); hide(false) } else if (k === "x") hide(true) });
    document.body.appendChild(bar);
  }
  var tries = 0;
  function maybe() {
    if (!can() || dismissed() || bar) return;
    var tourDone = false; try { tourDone = !!localStorage.getItem("sdsl_tour") } catch (e) {}
    if (document.getElementById("tour") || !tourDone || document.querySelector("dialog[open]") || document.body.classList.contains("reading")) { if (++tries < 100) setTimeout(maybe, 3000); return }  // بعد انتهاء الجولة
    show();
  }
  function side() { var b = document.getElementById("sdinst"); if (b) b.hidden = !can() }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest('[data-act="pwainst"]'); if (b) { e.preventDefault(); e.stopPropagation(); install() } }, true);
  new MutationObserver(side).observe(document.documentElement, { childList: true, subtree: true });
  window.PWAINST = { install: install, can: can };
  if (!standalone()) setTimeout(maybe, 6000);
})();
