/* الدراسة الجماعية — وحدة قسم داخل المكتبة (#/studygroup، #/studygroup/<id>).
   الوضع الفردي يعمل بلا حساب. الوضع الجماعي يستعمل قدرات الموقع: الحساب (Auth)، والمجموعات القائمة (gr_create/gr_join)،
   ودوال المزامنة الجديدة (gs_pos_set/gs_pos_list/gs_mark_set/gs_quiz_put/gs_quiz_get/gs_quiz_submit/gs_quiz_board).
   وإن لم تكن دوال gs_* مطبَّقة بعد، تعمل الصفحة محليًّا وتُعلن أن المزامنة غير مفعّلة — ولا تدّعي أنها تعمل. */
const GS = (() => {
  const esc0 = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const E = s => (typeof esc === 'function' ? esc(s) : esc0(s));
  const A = n => (typeof toAr === 'function' ? toAr(n) : String(n).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]));
  const $g = s => document.querySelector(s);
  const sb = () => (typeof Auth !== 'undefined' && Auth && Auth.sb ? Auth.sb : null);
  const rpc = async (f, a) => { const { data, error } = await sb().rpc(f, a || {}); if (error) throw new Error(error.message); return data; };
  const KIND = k => (k === 'ترجيح' ? 'sg-kind sg-kind--t' : k === 'موضحة' ? 'sg-kind sg-kind--c' : 'sg-kind');
  const QKEY = 'raba-v1';
  const BASE_BOOK = 'fiqhmanhaji-v06';

  const CSS = '.sg-facts{width:100%} .sg-facts td{padding:4px 6px;border-bottom:1px dashed #e3e6e5;font-size:.95rem} .sg-facts td:first-child{color:#666;white-space:nowrap} .sg-rows{display:grid;gap:8px} .sg-row{display:flex;justify-content:space-between;gap:12px;padding:8px 10px;border:1px solid #e3e6e5;border-radius:10px;font-size:.95rem} .sg-add{border:1px solid #e3e6e5;border-radius:10px;padding:10px 12px;margin:10px 0} .sg-add-h{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin-bottom:6px;font-size:.9rem} .sg-kind{font-size:.75rem;border:1px solid #e3e6e5;border-radius:5px;padding:2px 6px;color:#666} .sg-kind--t{background:#2f7d6d;border-color:#2f7d6d;color:#fff} .sg-kind--c{border-color:#2f7d6d;color:#2f7d6d} .sg-base{border-inline-start:3px solid #2f7d6d;padding-inline-start:12px;margin:8px 0} .sg-ok{color:#1d6b52} .sg-no{color:#8a2b1f} .sg-sum{white-space:pre-wrap;font:inherit;margin:0 0 8px}';
  function injectCSS() {
    if (document.getElementById('sg-css')) return;
    const st = document.createElement('style');
    st.id = 'sg-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const S = { data: null, mode: 'solo', open: ['١'], scholar: 'all', answers: {}, myPos: '١', asked: [], sync: null, group: null, mark: null, pos: [], board: null, quiz: null, err: '' };

  function loadLS() {
    try {
      const raw = localStorage.getItem('gs.raba.v1');
      if (raw) { const o = JSON.parse(raw); Object.assign(S, { open: o.open || S.open, scholar: o.scholar || 'all', answers: o.answers || {}, myPos: o.myPos || '١', mode: o.mode || 'solo', asked: o.asked || [] }); }
    } catch (e) {}
  }
  function saveLS() {
    try { localStorage.setItem('gs.raba.v1', JSON.stringify({ open: S.open, scholar: S.scholar, answers: S.answers, myPos: S.myPos, mode: S.mode, asked: S.asked })); } catch (e) {}
  }
  const bookOf = id => (S.data.books || []).filter(b => b.id === id)[0] || { short: id, author: '', title: id, available: false, note: '' };
  function khulasa(adds) {
    const k = {}; adds.forEach(a => { k[a.kind] = 1; });
    if (k['مخالفة']) return k['ترجيح'] ? 'خلاف وترجيح' : 'خلاف';
    if (k['ترجيح']) return 'ترجيح';
    return 'اتفاق وتفصيل';
  }
  const quiz = () => (S.data.quiz || []).map(q => q);
  const total = () => S.data.sections.reduce((n, s) => n + s.additions.length, 0);
  const usedBooks = () => { const u = {}; S.data.sections.forEach(s => s.additions.forEach(a => { u[a.book] = 1; })); return S.data.books.filter(b => u[b.id]); };

  async function data() {
    if (S.data) return S.data;
    const r = await fetch('data/studygroup-raba.json', { cache: 'force-cache' });
    if (!r.ok) throw new Error('data');
    S.data = await r.json();
    try {
      const ex = await fetch('data/studygroup-extra.json', { cache: 'no-cache' });
      if (ex.ok) {
        const x = await ex.json();
        (x.books || []).forEach(b => { if (b && b.id && !S.data.books.some(y => y.id === b.id)) { b.role = b.role || 'ref'; S.data.books.push(b); } });
        (x.additions || []).forEach(a => {
          const sec = S.data.sections.filter(s => s.n === String(a.section))[0];
          if (!sec || !a.book || !a.vol || !a.page) return;
          if (!sec.additions.some(y => y.book === a.book && y.vol === a.vol && y.page === a.page)) sec.additions.push({ book: a.book, kind: a.kind || 'مكمّلة', vol: a.vol, page: a.page, quote: a.quote, note: a.note, url: a.url });
        });
      }
    } catch (e) {}
    return S.data;
  }

  /* ---------- العرض الفردي ---------- */
  function soloHTML() {
    const qs = quiz();
    const correct = qs.reduce((n, q, i) => n + (S.answers[i] === q.answer ? 1 : 0), 0);
    const answered = Object.keys(S.answers).length;
    const weakMap = {};
    qs.forEach((q, i) => { if (S.answers[i] !== undefined && S.answers[i] !== q.answer) weakMap[q.topic] = (weakMap[q.topic] || 0) + 1; });
    const weak = Object.keys(weakMap).sort((a, b) => weakMap[b] - weakMap[a]);
    const missed = qs.filter((q, i) => S.answers[i] !== undefined && S.answers[i] !== q.answer);
    const used = usedBooks();
    const out = [];
    out.push(`<h2>الدراسة الجماعية — باب الربا</h2>
      <p class="mut">متن كتابك وحده أولًا: «الفقه المنهجي على مذهب الإمام الشافعي» ج٦، الباب الثالث في الربا، ص٦٣–٨٩. وما قاله غيره خلف زر واحد: خلاصة، ثم نص، ثم موضع بجزئه وصفحته. والمراجع من كتب المالك ومن المكتبة.</p>
      <div class="row" style="margin:10px 0"><a class="btn p" href="#/studygroup/new">ابدأ دراسة جماعية</a><a class="btn" href="#/studygroup/join">انضم برابط</a></div>`);

    out.push(`<div class="card"><h3>العمدة</h3><table class="sg-facts">
      <tr><td>الكتاب</td><td>الفقه المنهجي على مذهب الإمام الشافعي</td></tr>
      <tr><td>المؤلفون</td><td>مصطفى الخن، مصطفى البغا، علي الشربجي</td></tr>
      <tr><td>الموضع</td><td>ج٦ المعاوضات، الباب الثالث: الربا، ص٦٣–٨٩</td></tr>
      <tr><td>الحالة في المكتبة</td><td>${S.data.baseRegistered ? 'مودَع' : 'غير مودَع بعد؛ النص من نسخة المالك'}</td></tr>
    </table></div>`);

    out.push('<h3>مراجعك لهذا الباب</h3><p class="mut">بترتيبها عند المالك. ما لم يُودَع أو لم يُستخرج نصه لا يُقتبس منه شيء، ويُظهر بحاله. والقائمة مفتوحة للمزيد.</p><div class="sg-rows">');
    S.data.books.filter(b => b.role === 'ref').forEach(b => {
      const st = (S.data.sections.some(s => s.additions.some(a => a.book === b.id))) ? 'نص متحقق' : (b.id === 'salasabil' ? 'لم يصل' : 'غير مودَع');
      out.push(`<div class="sg-row"><span><b>${E(b.title)}</b> — ${E(b.author)}<br><span class="mut">${E((b.vols || '') + ' · ' + b.note)}</span></span><span>${E(st)}</span></div>`);
    });
    out.push('</div>');

    out.push('<h3>خريطة الباب</h3><p class="mut">اضغط المسألة لتفتح ما قاله غير المؤلفين فيها.</p><div class="chips">');
    S.data.sections.forEach(s => out.push(`<button class="chip${S.open.indexOf(s.n) >= 0 ? ' on' : ''}" data-sg="open" data-v="${s.n}">${s.n}. ${E(s.title)} (${A(s.additions.length)})</button>`));
    out.push('</div>');

    out.push('<h3>كلام من؟</h3><div class="chips">');
    out.push(`<button class="chip${S.scholar === 'all' ? ' on' : ''}" data-sg="scholar" data-v="all">كل العلماء</button>`);
    used.forEach(b => out.push(`<button class="chip${S.scholar === b.id ? ' on' : ''}" data-sg="scholar" data-v="${b.id}">${E(b.author)}</button>`));
    out.push('</div>');

    S.data.sections.forEach(s => {
      const items = s.additions.filter(a => S.scholar === 'all' || a.book === S.scholar);
      const open = S.open.indexOf(s.n) >= 0;
      out.push(`<div class="card"><h4>المسألة ${s.n}: ${E(s.title)}</h4>
        <div class="sg-base"><p>${E(s.base)}</p></div>
        <p class="mut">العمدة: ${E(s.baseCite)} — غير مودَع في المكتبة بعد.</p>
        <div class="row"><button class="btn s" data-sg="open" data-v="${s.n}">${open ? 'أخفِ ما قال غيره' : 'ماذا قال غيره؟ (' + A(items.length) + ')'}</button>
        <button class="btn s${S.myPos === s.n ? ' p' : ''}" data-sg="pos" data-v="${s.n}">${S.myPos === s.n ? 'موضعي هنا' : 'علّم موضعي هنا'}</button></div>`);
      if (open) {
        if (items.length) {
          out.push(`<p class="mut">الخلاصة: ${E(khulasa(items))} · ${A(items.length)} نقل${S.scholar === 'all' ? '' : ' عند ' + E(bookOf(S.scholar).author)}</p>`);
          items.forEach(a => {
            const b = bookOf(a.book);
            out.push(`<div class="sg-add"><div class="sg-add-h"><span class="${KIND(a.kind)}">${E(a.kind)}</span> <b>${E(b.short)}</b> <span class="mut">${E(b.author)} · ${E(a.vol + ' ' + a.page)}</span></div>
              <p>${E(a.quote)}</p>${a.note ? `<p class="mut">${E(a.note)}</p>` : ''}${a.url ? `<p><a href="${E(a.url)}">${a.book === 'bassam' ? 'نص الشاملة' : 'الموضع في المكتبة'}: ${E(a.vol + ' ' + a.page)}</a></p>` : ''}</div>`);
          });
        } else out.push('<p class="mut">لا نقل لهذا العالم في هذه المسألة، فلا يُنسب إليه شيء فيها.</p>');
      }
      out.push('</div>');
    });

    out.push(`<h3>التمرين — خمسة أسئلة</h3><p class="mut">الصحيح الآن: ${A(correct)} من ${A(qs.length)}. ${weak.length ? 'نقاط ضعفك: ' + weak.map(t => E(t) + ' (' + A(weakMap[t]) + ')').join('، ') + '.' : (answered === 0 ? 'لم تُجب بعد.' : 'لا نقاط ضعف ظاهرة.')}</p>`);
    qs.forEach((q, qi) => {
      const picked = S.answers[qi], done = picked !== undefined;
      out.push(`<div class="card sg-q"><p>${A(qi + 1)}. ${E(q.q)}</p>
        <p><span class="sg-kind">${E(q.type)}</span> <span class="sg-kind sg-kind--c">${E(q.topic)}</span></p>`);
      q.options.forEach((o, oi) => out.push(`<button class="btn s${done && oi === q.answer ? ' p' : ''}${picked === oi ? ' on' : ''}" style="display:block;width:100%;text-align:start;margin:6px 0" data-sg="ans" data-q="${qi}" data-v="${oi}">${E(o)}</button>`));
      if (done) out.push(`<p class="${picked === q.answer ? 'sg-ok' : 'sg-no'}">${picked === q.answer ? 'صحيح.' : 'الصواب: ' + E(q.options[q.answer]) + '.'} المرجع: ${E(q.cite)}.</p>`);
      out.push('</div>');
    });
    out.push(`<div class="card"><b>ما يُعاد في الجلسة القادمة</b><p class="mut">${missed.length ? 'تُعاد عليك: ' + missed.map(q => E(q.q)).join(' / ') : 'ما تخطئ فيه يُعاد عليك في الجلسة التالية.'}</p></div>`);

    const sum = [];
    sum.push('ملخص جلسة: باب الربا من «الفقه المنهجي على مذهب الإمام الشافعي» ج٦ (المعاوضات)، ص٦٣–٨٩.');
    sum.push('المسائل: ' + S.data.sections.map(s => s.n + ') ' + s.title).join('، ') + '.');
    sum.push('نقول متحققة: ' + A(total()) + ' نقلًا من ' + A(used.length) + ' كتب.');
    sum.push('نتيجتك: ' + A(correct) + ' من ' + A(qs.length) + '.');
    sum.push('نقاط ضعفك: ' + (weak.length ? weak.join('، ') : 'لا شيء ظاهر') + '.');
    sum.push('آخر موضع لك: المسألة ' + S.myPos + '.');
    out.push(`<h3>ملخصك</h3><div class="card"><pre class="sg-sum" id="sgsum">${E(sum.join('\n'))}</pre>
      <div class="row"><button class="btn s" data-sg="copy">انسخ الملخص</button><button class="btn s" data-sg="print">اطبع</button></div></div>`);
    return out.join('');
  }

  /* ---------- المجموعة ---------- */
  function groupHTML() {
    const g = S.group || {};
    const owner = Auth && Auth.user && g.owner === Auth.user.id;
    const out = [];
    out.push(`<p class="mut"><a href="#/studygroup">← الدراسة الجماعية</a></p>
      <h2>${E(g.title || 'دراسة جماعية')}</h2>
      <p class="mut">باب الربا من العمدة ج٦ ص٦٣–٨٩ · ${A(g.days || 14)} يومًا · ${g.visibility === 'invite' ? 'بالدعوة' : 'عامة'}</p>`);
    if (S.err) out.push(`<div class="card" style="border-color:#c98">${E(S.err)}</div>`);
    if (S.sync === false) out.push('<div class="card"><b>المزامنة غير مفعّلة بعد</b><p class="mut">دوال المزامنة (gs_*) لم تُطبَّق على القاعدة، فما تفعله هنا يبقى على جهازك. الحساب والمجموعة قائمان، والباقي جاهز.</p></div>');

    out.push(`<div class="card"><h3>وصلنا هنا</h3><p class="mut">${S.mark ? 'العلامة عند: المسألة ' + E(S.mark.masala || '—') + ' (ج' + A(S.mark.vol || 0) + ' ص' + A(S.mark.page || 0) + ')' : 'لم تُضبط العلامة بعد.'}</p>
      ${owner ? `<div class="row"><button class="btn s" data-sg="mark" data-v="${S.myPos}">ضع العلامة عند المسألة ${S.myPos}</button></div>` : ''}</div>`);

    out.push('<div class="card"><h3>مواضع الأعضاء</h3>');
    if (S.pos && S.pos.length) {
      S.pos.forEach(p => out.push(`<div class="sg-row"><span><b>${E(p.name || 'عضو')}</b></span><span>المسألة ${E(p.masala || '—')} · ${E(String(p.at || '').slice(0, 16).replace('T', ' '))}</span></div>`));
    } else out.push('<p class="mut">لا مواضع مسجّلة بعد.</p>');
    out.push(`<div class="row"><button class="btn s" data-sg="pos-sync" data-v="${S.myPos}">ارفع موضعي (المسألة ${S.myPos})</button></div></div>`);

    out.push(`<div class="card"><h3>اختبار الباب</h3><p class="mut">الأسئلة نفسها لكل أعضاء المجموعة.</p>
      <div class="row"><button class="btn s" data-sg="quiz-load">اعرض الأسئلة المشتركة</button><button class="btn s" data-sg="quiz-send">أرسل إجاباتي ودرجتي</button></div>
      ${owner ? '<div class="row"><button class="btn s" data-sg="board">لوحة المشرف</button></div>' : ''}
      <div id="sgquiz" class="mut">${S.quiz ? 'عدد الأسئلة المشتركة: ' + A((S.quiz || []).length) : 'لم تُجلب بعد.'}</div>
      ${S.board ? S.board.map(r => `<div class="sg-row"><span><b>${E(r.name || 'عضو')}</b> — نقاط الضعف: ${E((r.weak || []).map(w => w[0] || w).join('، ') || 'لا شيء')}</span><span>${A(r.score)} من ${A(r.total)}</span></div>`).join('') : ''}
      </div>`);

    out.push(`<div class="card"><h3>الدعوة</h3><p class="mut">رابط المجموعة: <code>${E(location.origin + '/#/studygroup/' + (g.id || ''))}</code></p>
      <button class="btn s" data-sg="copylink">انسخ الرابط</button></div>`);
    return out.join('');
  }

  /* ---------- الشبكة ---------- */
  async function ensureSync() {
    if (S.sync !== null) return S.sync;
    try { await rpc('gs_pos_list', { g: -1 }); S.sync = true; }
    catch (e) {
      const m = String(e.message || '');
      S.sync = !(/could not find|does not exist|schema cache|function .* not found/i.test(m));
      if (S.sync) S.err = m;
    }
    return S.sync;
  }
  async function loadGroup(id) {
    const { data: g, error } = await sb().from('group_reads').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    S.group = g;
    await ensureSync();
    if (S.sync) {
      try { S.pos = await rpc('gs_pos_list', { g: id }) || []; } catch (e) { S.pos = []; }
      try { const m = await sb().from('group_mark').select('*').eq('group_id', id).maybeSingle(); S.mark = m.data || null; } catch (e) {}
    }
    return g;
  }
  async function myGroups() {
    if (!sb() || !Auth.user) return [];
    try {
      const { data } = await sb().from('group_members').select('group_id, group_reads(*)').eq('user_id', Auth.user.id).limit(20);
      return (data || []).map(r => r.group_reads).filter(Boolean).filter(g => /باب الربا/.test(g.title || '') || g.book_id === BASE_BOOK);
    } catch (e) { return []; }
  }

  /* ---------- الصفحات ---------- */
  async function hub(q) {
    await data();
    const mine = await myGroups();
    const head = `<div class="cmhero"><div><h2>الدراسة الجماعية</h2><p class="mut">تختار كتابًا ومراجعه، وتقرأ وحدك أو مع مجموعة. باب الربا نموذج حيّ بمراجعه المتحققة.</p></div></div><div class="card"><b>ادرس أي كتاب بمراجعه</b><p>اختر كتابًا عمدة، ومعه كتب تشرحه أو شيخ بعينه، فيُجمع لك كلامهم في كل باب وأنت تقرأ. ثم انسخ رابط الدراسة لزملائك.</p><a class="btn p" href="#/madarasa">اختر الكتاب</a></div>`;
    const list = mine.length
      ? '<h3>مجموعاتي</h3><div class="grid">' + mine.map(g => `<a class="card" href="#/studygroup/${g.id}"><b>${E(g.title || 'دراسة جماعية')}</b><span>${A(g.days || 14)} يومًا</span></a>`).join('') + '</div>'
      : (Auth && Auth.user ? '<p class="mut" style="margin-top:18px">لا مجموعة لك بعد.</p>' : '<p class="note"><a href="#/account">سجّل الدخول</a> لتنشئ مجموعة أو تنضم برابط. والوضع الفردي يعمل بلا حساب.</p>');
    view(head + list + soloHTML());
    bind();
  }

  async function newGroup() {
    if (typeof Auth === 'undefined' || !Auth.user) { location.hash = '#/account'; return; }
    view('<p class="mut">جارٍ إنشاء المجموعة…</p>');
    try {
      const id = await rpc('gr_create', {
        p_book: BASE_BOOK, p_title: 'دراسة جماعية: باب الربا', p_note: 'باب الربا من الفقه المنهجي ج٦، مع مراجع من كتب المالك والمكتبة.',
        p_start: new Date().toISOString().slice(0, 10), p_days: 14, p_from: 63, p_to: 89,
        p_time: '21:00|180', p_vis: 'public', p_invite: [], p_official: true
      });
      location.hash = '#/studygroup/' + id;
    } catch (e) {
      view(`<p class="mut"><a href="#/studygroup">← الدراسة الجماعية</a></p><div class="card"><b>تعذّر إنشاء المجموعة</b><p class="mut">${E(e.message)}</p><p class="mut">يُنشأ القسم بعد إيداع كتاب العمدة في المكتبة، أو أنشئها من <a href="#/groups">القراءة الجماعية</a>.</p></div>`);
    }
  }

  function joinForm() {
    view(`<p class="mut"><a href="#/studygroup">← الدراسة الجماعية</a></p>
      <div class="card"><h3>انضم برابط</h3><p class="mut">الصق رابط المجموعة أو رقمها.</p>
      <input id="sgjoin" placeholder="https://dawahlibrary.org/#/studygroup/12" style="width:100%">
      <div class="row"><button class="btn p" id="sgjoinbtn">انضم</button></div><p class="mut" id="sgjoinmsg"></p></div>`);
    const go = async () => {
      const v = ($g('#sgjoin').value || '').trim();
      const m = v.match(/(\d+)\s*$/);
      if (!m) { $g('#sgjoinmsg').textContent = 'الرابط لا يحمل رقم مجموعة.'; return; }
      if (typeof Auth === 'undefined' || !Auth.user) { location.hash = '#/account'; return; }
      try { await rpc('gr_join', { g: +m[1] }); location.hash = '#/studygroup/' + m[1]; }
      catch (e) { $g('#sgjoinmsg').textContent = e.message; }
    };
    $g('#sgjoinbtn').onclick = go;
  }

  async function group(id) {
    await data();
    if (typeof Auth === 'undefined' || !Auth.user) { location.hash = '#/account'; return; }
    view('<p class="mut">جارٍ التحميل…</p>');
    try {
      await loadGroup(+id);
      view(groupHTML());
      bind();
    } catch (e) {
      view(`<p class="mut"><a href="#/studygroup">← الدراسة الجماعية</a></p><div class="card"><b>تعذّر فتح المجموعة</b><p class="mut">${E(e.message)}</p></div>`);
    }
  }

  /* ---------- الأحداث ---------- */
  function bind() {
    document.querySelectorAll('[data-sg]').forEach(el => {
      el.addEventListener('click', async () => {
        const act = el.getAttribute('data-sg'), v = el.getAttribute('data-v');
        if (act === 'open') { const i = S.open.indexOf(v); i >= 0 ? S.open.splice(i, 1) : S.open.push(v); saveLS(); return hub(); }
        if (act === 'scholar') { S.scholar = v; saveLS(); return hub(); }
        if (act === 'pos') { S.myPos = v; saveLS(); return hub(); }
        if (act === 'ans') { S.answers[el.getAttribute('data-q')] = +v; saveLS(); return hub(); }
        if (act === 'copy') { const t = $g('#sgsum'); if (t) { try { await navigator.clipboard.writeText(t.textContent); el.textContent = 'نُسخ'; } catch (e) { el.textContent = 'تعذّر النسخ'; } } return; }
        if (act === 'print') return window.print();
        if (act === 'copylink') { try { await navigator.clipboard.writeText(location.origin + '/#/studygroup/' + (S.group || {}).id); el.textContent = 'نُسخ'; } catch (e) {} return; }
        if (act === 'mark') { try { await rpc('gs_mark_set', { g: +(S.group || {}).id, p_book: BASE_BOOK, p_vol: 6, p_page: 63, p_masala: v }); await loadGroup(S.group.id); view(groupHTML()); bind(); } catch (e) { S.err = e.message; view(groupHTML()); bind(); } return; }
        if (act === 'pos-sync') { try { await rpc('gs_pos_set', { g: +(S.group || {}).id, p_book: BASE_BOOK, p_vol: 6, p_page: 63, p_masala: v }); await loadGroup(S.group.id); view(groupHTML()); bind(); } catch (e) { S.err = e.message; view(groupHTML()); bind(); } return; }
        if (act === 'quiz-load') {
          try {
            let items = await rpc('gs_quiz_get', { g: +(S.group || {}).id, p_key: QKEY });
            if (!items) items = await rpc('gs_quiz_put', { g: +(S.group || {}).id, p_key: QKEY, p_items: quiz() });
            S.quiz = items || [];
            view(groupHTML()); bind();
          } catch (e) { S.err = e.message; view(groupHTML()); bind(); }
          return;
        }
        if (act === 'quiz-send') {
          const qs = quiz();
          const score = qs.reduce((n, q, i) => n + (S.answers[i] === q.answer ? 1 : 0), 0);
          const wm = {}; qs.forEach((q, i) => { if (S.answers[i] !== undefined && S.answers[i] !== q.answer) wm[q.topic] = (wm[q.topic] || 0) + 1; });
          const weak = Object.keys(wm).map(k => [k, wm[k]]);
          try { await rpc('gs_quiz_submit', { g: +(S.group || {}).id, p_key: QKEY, p_answers: S.answers, p_score: score, p_total: qs.length, p_weak: weak }); S.err = 'أُرسلت درجتك: ' + score + ' من ' + qs.length; view(groupHTML()); bind(); }
          catch (e) { S.err = e.message; view(groupHTML()); bind(); }
          return;
        }
        if (act === 'board') {
          try { S.board = await rpc('gs_quiz_board', { g: +(S.group || {}).id, p_key: QKEY }) || []; view(groupHTML()); bind(); }
          catch (e) { S.err = e.message; view(groupHTML()); bind(); }
          return;
        }
      });
    });
  }

  async function view0(q, id) {
    injectCSS();
    loadLS();
    if (id === 'new') return newGroup();
    if (id === 'join') return joinForm();
    if (id) return group(id);
    try { return await hub(q); }
    catch (e) { view('<p class="mut">تعذّر تحميل محتوى الباب.</p>'); }
  }

  return { view: view0 };
})();

/* إعادة العرض عند التحميل المباشر لمسار /studygroup أو #/studygroup:
   الموجّه في app.js يعمل قبل تعريف GS فيسقط إلى الرئيسية. */
try {
  var _h = location.hash || '', _p = location.pathname || '';
  if (_h.indexOf('#/studygroup') === 0 || /^\/studygroup(\/|$)/.test(_p)) {
    var _id = _h.split('/')[2] || _p.split('/')[2] || '';
    setTimeout(function () { try { GS.view({}, _id); } catch (e) {} }, 0);
  }
} catch (e) {}
