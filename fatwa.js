/* صفحة فتوى مشايخ الدعوة (عمود رأسي واحد): السؤال ← الجواب ← صندوق الدليل (حين تُكتشف آية في النص) ← الشيخ والمصدر وأزرار النسخ والمشاركة.
   تنسيق عرض فقط: لا يغيّر نص الفتوى ولا يولّد نصًّا. حجم الخط: FZ في app.js. */
const FATW = (() => {
  const SUR = "البقرة|آل عمران|النساء|المائدة|الأنعام|الأعراف|الأنفال|التوبة|يونس|هود|يوسف|الرعد|إبراهيم|الحجر|النحل|الإسراء|الكهف|مريم|طه|الأنبياء|الحج|المؤمنون|النور|الفرقان|الشعراء|النمل|القصص|العنكبوت|الروم|لقمان|السجدة|الأحزاب|سبأ|فاطر|يس|الصافات|ص|الزمر|غافر|فصلت|الشورى|الزخرف|الدخان|الجاثية|الأحقاف|محمد|الفتح|الحجرات|ق|الذاريات|الطور|النجم|القمر|الرحمن|الواقعة|الحديد|المجادلة|الحشر|الممتحنة|الصف|الجمعة|المنافقون|التغابن|الطلاق|التحريم|الملك|القلم|الحاقة|المعارج|نوح|الجن|المزمل|المدثر|القيامة|الإنسان|المرسلات|النبأ|النازعات|عبس|التكوير|الانفطار|المطففين|الانشقاق|البروج|الطارق|الأعلى|الغاشية|الفجر|البلد|الشمس|الليل|الضحى|الشرح|التين|العلق|القدر|البينة|الزلزلة|العاديات|القارعة|التكاثر|العصر|الهمزة|الفيل|قريش|الماعون|الكوثر|الكافرون|النصر|المسد|الإخلاص|الفلق|الناس";
  /* آية بين قوسين متبوعة بـ(السورة:رقم): الاكتشاف الآلي للآيات (المنقول حرفيًّا من نص الفتوى) */
  const VERSE = new RegExp("[\\(\\[\\{﴿]\\s*([^\\)\\]\\}﴾]{8,400}?)\\s*[\\)\\]\\}﴾]\\s*[\\(\\[]\\s*(?:سورة\\s*)?(" + SUR + ")\\s*[:،]\\s*(?:آية\\s*)?([\\d٠-٩]+)\\s*[\\)\\]]", "g");
  const verses = t => { const out = [], seen = new Set(); let m; VERSE.lastIndex = 0; while ((m = VERSE.exec(t))) { const k = m[1].trim() + "|" + m[2] + m[3]; if (seen.has(k)) continue; seen.add(k); out.push({ t: m[1].trim(), r: m[2] + ": " + m[3] }); } return out; };
  const txt = el => (el.textContent || "").replace(/\s+/g, " ").trim();
  function plain(b, raw, vs) {
    const a = typeof A === "function" ? A(b.authorId) : null, url = "https://dawahlibrary.org/#/book/" + b.id + "/1";
    let body = String(raw || "").trim();
    return body + "\n\n" + (a && a.name ? a.name + "\n" : "") + "المصدر: " + (b.url && /^https?:/.test(b.url) ? b.url + "\n" : "مكتبة الدعوة السلفية الرقمية\n") + (b.date ? "التاريخ: " + b.date + "\n" : "") + "الرابط: " + url;
  }
  function mount(b, p) {
    const rb = document.getElementById("rb"), paper = document.getElementById("paper");
    if (!rb || !paper || rb.dataset.id !== b.id || rb.dataset.fatw) return; rb.dataset.fatw = "1"; paper.classList.add("fatw");
    const raw = (b.pages && b.pages[0]) || "", vs = verses(raw);
    const kids = [...rb.children], isLab = (el, w) => el.tagName === "P" && new RegExp("^" + w + "\\s*[:：]?$").test(txt(el));
    const iq = kids.findIndex(el => isLab(el, "السؤال")), ia = kids.findIndex(el => isLab(el, "الجواب"));
    if (iq >= 0 && ia > iq) {
      const q = document.createElement("section"); q.className = "fq"; q.innerHTML = '<span class="ftag">السؤال</span>';
      kids.slice(iq + 1, ia).forEach(el => q.appendChild(el)); kids[iq].remove(); kids[ia].replaceWith(Object.assign(document.createElement("div"), { className: "flab", textContent: "الجواب" }));
      const lab = rb.querySelector(".flab"); rb.insertBefore(q, lab);
      const ans = document.createElement("div"); ans.className = "fa"; let n = lab.nextSibling; const mv = []; while (n) { mv.push(n); n = n.nextSibling; } mv.forEach(x => ans.appendChild(x));
      const f0 = ans.querySelector("p"); if (f0 && /^الحمد لله/.test(txt(f0)) && txt(f0).length < 160) f0.classList.add("fkh");
      rb.appendChild(ans);
      if (vs.length) { const ev = document.createElement("aside"); ev.className = "fev"; ev.innerHTML = '<h3>الدليل</h3>' + vs.map(v => '<p class="fay">﴿' + esc(v.t) + '﴾ <span class="fref">[' + esc(v.r) + ']</span></p>').join(""); rb.appendChild(ev); }
    } else if (kids.length) {
      /* لا سطرا «السؤال»/«الجواب» في النص (قرار المالك 76881885): العنوان في صندوق «السؤال» (عنوان تحريري موجز لا لفظ السائل) والنص كله في «الجواب»؛ عرض فقط، لا يُغيَّر حرف من النص المخزَّن */
      const q = document.createElement("section"); q.className = "fq"; q.innerHTML = '<span class="ftag">السؤال</span>'; const qp = document.createElement("p"); qp.textContent = b.title || ""; q.appendChild(qp);
      const lab = Object.assign(document.createElement("div"), { className: "flab", textContent: "الجواب" });
      const ans = document.createElement("div"); ans.className = "fa"; kids.forEach(x => ans.appendChild(x));
      const f0 = ans.querySelector("p"); if (f0 && /^الحمد لله/.test(txt(f0)) && txt(f0).length < 160) f0.classList.add("fkh");
      rb.appendChild(q); rb.appendChild(lab); rb.appendChild(ans);
      if (vs.length) { const ev = document.createElement("aside"); ev.className = "fev"; ev.innerHTML = '<h3>الدليل</h3>' + vs.map(v => '<p class="fay">﴿' + esc(v.t) + '﴾ <span class="fref">[' + esc(v.r) + ']</span></p>').join(""); rb.appendChild(ev); }
    }
    const ctl = document.createElement("div"); ctl.className = "fctl"; ctl.innerHTML = FZ.html(); rb.parentNode.insertBefore(ctl, rb);
    const a = typeof A === "function" ? A(b.authorId) : null, srcL = b.url && /^https?:/.test(b.url) ? ' · <a href="' + esc(b.url) + '" target="_blank" rel="noopener">الأصل على الموقع</a>' : "";
    const end = document.createElement("div"); end.className = "fend";
    end.innerHTML = (a && a.name ? '<div class="fsh">' + esc(a.name) + '</div>' : "") + '<div class="fsrc">المصدر: ' + "فتاوى مشايخ الدعوة السلفية في مكتبة الدعوة السلفية" + (b.date ? " · " + esc(typeof fmtDate === "function" ? fmtDate(b.date) : b.date) : "") + srcL + '</div><div class="fbtns"><button type="button" class="btn s" data-fw="copy">نسخ الفتوى</button><button type="button" class="btn s" data-fw="share">مشاركة</button></div>';
    rb.parentNode.insertBefore(end, rb.nextSibling);
    end.onclick = async e => { const k = e.target.closest("[data-fw]"); if (!k) return; const t = plain(b, raw, vs), tt = typeof toast === "function" ? toast : () => { };
      if (k.dataset.fw === "share" && navigator.share) { try { await navigator.share({ title: b.title, text: t }); } catch (er) { } return; }
      try { await navigator.clipboard.writeText(t); tt("نُسخت الفتوى نصًّا"); } catch (er) { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); tt("نُسخت الفتوى نصًّا"); } catch (x) { tt("تعذر النسخ"); } ta.remove(); } };
  }
  return { mount, verses };
})();
