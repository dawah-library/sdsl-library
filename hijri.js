/* التاريخ الهجري: تقويم أم القرى عبر Intl (مدمج في المتصفح، بلا خدمة خارجية ولا تكلفة).
   تنبيه: أم القرى حساب فلكي معتمد، وبداية الشهر الفعلية قد تختلف يومًا عن رؤية الهلال في بلدك. */
window.HJ = (() => {
  const mk = (loc, tz) => { try { return new Intl.DateTimeFormat(loc + "-u-ca-islamic-umalqura-nu-arab", { day: "numeric", month: "long", year: "numeric", timeZone: tz || "Africa/Cairo" }); } catch (e) { return null; } };
  const F = mk("ar-SA");
  const fmt = (d, withDay) => { d = d || new Date(); if (!F) return ""; try { const s = F.format(d).replace(/\s*هـ\s*$/, "").trim(); return s + " هـ"; } catch (e) { return ""; } };
  const greg = d => { try { return new Intl.DateTimeFormat("ar-EG-u-nu-arab", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Cairo", calendar: "gregory" }).format(d || new Date()) + " م"; } catch (e) { return ""; } };
  const NOTE = "التقويم الهجري بحساب أم القرى؛ وبداية الشهر الفعلية قد تختلف يومًا عن رؤية الهلال.";
  const mode = () => { try { return localStorage.getItem("hjmode") === "g" ? "g" : "h"; } catch (e) { return "h"; } };
  const chip = () => { const d = new Date(); return mode() === "g" ? greg(d) : fmt(d); };
  const paint = () => { const hb = document.getElementById("hjb"); if (hb) { const t = chip(); if (t) { hb.textContent = t; hb.setAttribute("aria-label", "التاريخ: " + t + " — اضغط للتبديل بين الهجري والميلادي"); } hb.title = (mode() === "g" ? "التاريخ الميلادي" : "التاريخ الهجري بحساب أم القرى") + ": اضغط للتبديل. " + NOTE; } const s = fmt(); const e = document.getElementById("hjl"); if (e && s) { e.textContent = s + " • " + greg(); e.title = NOTE; } const c = document.getElementById("clk"); if (c && s) c.title = "الساعة: اضغط للتبديل بين توقيت مكة المكرمة وتوقيت القاهرة • " + s; };
  document.addEventListener("click", e => { if (e.target.closest("[data-act=hjt]")) { try { localStorage.setItem("hjmode", mode() === "g" ? "h" : "g"); } catch (x) { } paint(); } });
  const start = () => { paint(); setInterval(paint, 600e3); };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : start();
  return { fmt, greg, NOTE };
})();
