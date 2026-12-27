/* الدراسة الجماعية — باب الربا (تجربة معاينة معزولة).
   صفحة مستقلة لا تعتمد على حزمة الموقع: تقرأ data.json وتعمل بلا حساب ولا خادم.
   الوضع الجماعي هنا عرض توضيحي: لا مزامنة بين الأجهزة (تحتاج جداول ودوال على Supabase، انظر INTEGRATION.md). */
(function () {
  'use strict';

  var LS = 'gs.raba.v1';
  var state = { mode: 'solo', open: ['١'], scholar: 'all', answers: {}, myPos: '١', asked: [] };
  var DATA = null;

  function ar(n) {
    return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function load() {
    try {
      var raw = localStorage.getItem(LS);
      if (raw) Object.assign(state, JSON.parse(raw));
    } catch (e) {}
  }
  function save() {
    try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) {}
  }
  function bookOf(id) {
    for (var i = 0; i < DATA.books.length; i++) if (DATA.books[i].id === id) return DATA.books[i];
    return { short: id, author: '', title: id, available: false, note: '' };
  }
  function khulasa(adds) {
    var kinds = {};
    adds.forEach(function (a) { kinds[a.kind] = 1; });
    if (kinds['مخالفة']) return kinds['ترجيح'] ? 'خلاف وترجيح' : 'خلاف';
    if (kinds['ترجيح']) return 'ترجيح';
    return 'اتفاق وتفصيل';
  }
  function quiz() {
    var pick = [0, 1, 2, 3, 7];
    return pick.map(function (i) {
      var q = DATA.questions[i];
      var m = DATA.qMeta[i] || { type: 'حفظ', topic: 'عام' };
      return { q: q.q, options: q.options, answer: q.answer, cite: q.cite, type: m.type, topic: m.topic };
    });
  }
  function kindClass(k) {
    if (k === 'ترجيح') return 'gs-kind gs-kind--tarjeeh';
    if (k === 'موضحة') return 'gs-kind gs-kind--clear';
    return 'gs-kind';
  }
  function linkFor(a) {
    if (!a.url) return '';
    var label = a.book === 'bassam' ? 'نص الشاملة' : 'الموضع في المكتبة';
    return '<a class="gs-link" href="' + esc(a.url) + '">' + label + ': ' + esc(a.vol + ' ' + a.page) + '</a>';
  }

  function render() {
    var app = document.getElementById('app');
    var qs = quiz();
    var correct = qs.reduce(function (n, q, i) { return n + (state.answers[i] === q.answer ? 1 : 0); }, 0);
    var answered = Object.keys(state.answers).length;
    var weakMap = {};
    qs.forEach(function (q, i) {
      if (state.answers[i] !== undefined && state.answers[i] !== q.answer) {
        weakMap[q.topic] = (weakMap[q.topic] || 0) + 1;
      }
    });
    var weak = Object.keys(weakMap).sort(function (a, b) { return weakMap[b] - weakMap[a]; });
    var missed = qs.filter(function (q, i) { return state.answers[i] !== undefined && state.answers[i] !== q.answer; });
    var total = DATA.sections.reduce(function (n, s) { return n + s.additions.length; }, 0);
    var used = {};
    DATA.sections.forEach(function (s) { s.additions.forEach(function (a) { used[a.book] = 1; }); });
    var usedBooks = DATA.books.filter(function (b) { return used[b.id]; });
    var out = [];

    out.push('<p class="gs-label">تجربة معاينة</p>');
    out.push('<h1 class="gs-h1">الدراسة الجماعية — باب الربا</h1>');
    out.push('<p class="gs-sub">متن كتابك وحده أولًا، وما قاله غيره خلف زر واحد بخلاصة ثم نص ثم موضع. الوضعان: أدرس وحدي، ومع مجموعة. الصفحة لا تمس الموقع الحي.</p>');

    /* الوضع */
    out.push('<section class="gs-sec"><p class="gs-label">كيف تقرأ</p><div class="gs-chips">' +
      '<button class="gs-chip" data-act="mode" data-v="solo" aria-pressed="' + (state.mode === 'solo') + '">أدرس وحدي</button>' +
      '<button class="gs-chip" data-act="mode" data-v="group" aria-pressed="' + (state.mode === 'group') + '">مع مجموعة</button>' +
      '</div><p class="gs-mut">' + (state.mode === 'solo'
        ? 'قارئ واحد يستعين بكتب أخرى توضح كتابه، ولو خالف ترتيبها ترتيبه. درجتك ونقاط ضعفك لك وحدك.'
        : 'مجموعة تختار كتابًا ومراجع. في هذه المعاينة لا مزامنة بين الأجهزة: كل ما تراه محلي على هذا الجهاز.') + '</p></section>');

    /* العمدة */
    out.push('<section class="gs-sec"><h2>العمدة</h2><div class="gs-card gs-facts">' +
      '<div><span>الكتاب</span><span>الفقه المنهجي على مذهب الإمام الشافعي</span></div>' +
      '<div><span>المؤلفون</span><span>مصطفى الخن، مصطفى البغا، علي الشربجي</span></div>' +
      '<div><span>الموضع</span><span>ج٦ المعاوضات، الباب الثالث: الربا، ص٦٣–٨٩</span></div>' +
      '<div><span>الحالة في المكتبة</span><span>غير مودَع بعد؛ النص من نسخة المالك</span></div>' +
      '</div></section>');

    /* مراجعك لهذا الباب */
    out.push('<section class="gs-sec"><h2>مراجعك لهذا الباب</h2>' +
      '<p class="gs-mut">هذه كتب المالك التي أرسلها لهذا الباب، بترتيبها. ما لم يُودَع أو لم يُستخرج نصه لا يُقتبس منه شيء، ويُظهر بحاله.</p><div class="gs-rows">');
   صفحة مستقلة لا تعتمد على حزمة الموقع: تقرأ data.json وتعمل بلا حساب ولا خادم.
   الوضع الجماعي هنا عرض توضيحي: لا مزامنة بين الأجهزة (تحتاج جداول ودوال على Supabase، انظر INTEGRATION.md). */
(function () {
  'use strict';

  var LS = 'gs.raba.v1';
  var state = { mode: 'solo', open: ['١'], scholar: 'all', answers: {}, myPos: '١', asked: [] };
  var DATA = null;

  function ar(n) {
    return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function load() {
    try {
      var raw = localStorage.getItem(LS);
      if (raw) Object.assign(state, JSON.parse(raw));
    } catch (e) {}
  }
  function save() {
    try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) {}
  }
  function bookOf(id) {
    for (var i = 0; i < DATA.books.length; i++) if (DATA.books[i].id === id) return DATA.books[i];
    return { short: id, author: '', title: id, available: false, note: '' };
  }
  function khulasa(adds) {
    var kinds = {};
    adds.forEach(function (a) { kinds[a.kind] = 1; });
    if (kinds['مخالفة']) return kinds['ترجيح'] ? 'خلاف وترجيح' : 'خلاف';
    if (kinds['ترجيح']) return 'ترجيح';
    return 'اتفاق وتفصيل';
  }
  function quiz() {
    var pick = [0, 1, 2, 3, 7];
    return pick.map(function (i) {
      var q = DATA.questions[i];
      var m = DATA.qMeta[i] || { type: 'حفظ', topic: 'عام' };
      return { q: q.q, options: q.options, answer: q.answer, cite: q.cite, type: m.type, topic: m.topic };
    });
  }
  function kindClass(k) {
    if (k === 'ترجيح') return 'gs-kind gs-kind--tarjeeh';
    if (k === 'موضحة') return 'gs-kind gs-kind--clear';
    return 'gs-kind';
  }
  function linkFor(a) {
    if (!a.url) return '';
    var label = a.book === 'bassam' ? 'نص الشاملة' : 'الموضع في المكتبة';
    return '<a class="gs-link" href="' + esc(a.url) + '">' + label + ': ' + esc(a.vol + ' ' + a.page) + '</a>';
  }

  function render() {
    var app = document.getElementById('app');
    var qs = quiz();
    var correct = qs.reduce(function (n, q, i) { return n + (state.answers[i] === q.answer ? 1 : 0); }, 0);
    var answered = Object.keys(state.answers).length;
    var weakMap = {};
    qs.forEach(function (q, i) {
      if (state.answers[i] !== undefined && state.answers[i] !== q.answer) {
        weakMap[q.topic] = (weakMap[q.topic] || 0) + 1;
      }
    });
    var weak = Object.keys(weakMap).sort(function (a, b) { return weakMap[b] - weakMap[a]; });
    var missed = qs.filter(function (q, i) { return state.answers[i] !== undefined && state.answers[i] !== q.answer; });
    var total = DATA.sections.reduce(function (n, s) { return n + s.additions.length; }, 0);
    var used = {};
    DATA.sections.forEach(function (s) { s.additions.forEach(function (a) { used[a.book] = 1; }); });
    var usedBooks = DATA.books.filter(function (b) { return used[b.id]; });
    var out = [];

    out.push('<p class="gs-label">تجربة معاينة</p>');
    out.push('<h1 class="gs-h1">الدراسة الجماعية — باب الربا</h1>');
    out.push('<p class="gs-sub">متن كتابك وحده أولًا، وما قاله غيره خلف زر واحد بخلاصة ثم نص ثم موضع. الوضعان: أدرس وحدي، ومع مجموعة. الصفحة لا تمس الموقع الحي.</p>');

    /* الوضع */
    out.push('<section class="gs-sec"><p class="gs-label">كيف تقرأ</p><div class="gs-chips">' +
      '<button class="gs-chip" data-act="mode" data-v="solo" aria-pressed="' + (state.mode === 'solo') + '">أدرس وحدي</button>' +
      '<button class="gs-chip" data-act="mode" data-v="group" aria-pressed="' + (state.mode === 'group') + '">مع مجموعة</button>' +
      '</div><p class="gs-mut">' + (state.mode === 'solo'
        ? 'قارئ واحد يستعين بكتب أخرى توضح كتابه، ولو خالف ترتيبها ترتيبه. درجتك ونقاط ضعفك لك وحدك.'
        : 'مجموعة تختار كتابًا ومراجع. في هذه المعاينة لا مزامنة بين الأجهزة: كل ما تراه محلي على هذا الجهاز.') + '</p></section>');

    /* العمدة */
    out.push('<section class="gs-sec"><h2>العمدة</h2><div class="gs-card gs-facts">' +
      '<div><span>الكتاب</span><span>الفقه المنهجي على مذهب الإمام الشافعي</span></div>' +
      '<div><span>المؤلفون</span><span>مصطفى الخن، مصطفى البغا، علي الشربجي</span></div>' +
      '<div><span>الموضع</span><span>ج٦ المعاوضات، الباب الثالث: الربا، ص٦٣–٨٩</span></div>' +
      '<div><span>الحالة في المكتبة</span><span>غير مودَع بعد؛ النص من نسخة المالك</span></div>' +
      '</div></section>');

    /* مراجعك لهذا الباب */
    out.push('<section class="gs-sec"><h2>مراجعك لهذا الباب</h2>' +
      '<p class="gs-mut">هذه كتب المالك التي أرسلها لهذا الباب، بترتيبها. ما لم يُودَع أو لم يُستخرج نصه لا يُقتبس منه شيء، ويُظهر بحاله. والقائمة مفتوحة: أي كتاب يضاف لاحقًا يظهر هنا بحالته، بلا تعديل الشيفرة.</p><div class="gs-rows">');
    DATA.books.filter(function (b) { return b.role === 'ref'; }).forEach(function (b) {
      var state2 = used[b.id] ? 'نص متحقق' : (b.id === 'salasabil' ? 'لم يصل' : 'غير مودَع');
      out.push('<div class="gs-row"><span><b>' + esc(b.title) + '</b> — ' + esc(b.author) +
        '<br><span class="gs-mut">' + esc((b.vols || '') + ' · ' + b.note) + '</span></span><span>' + esc(state2) + '</span></div>');
    });
    out.push('</div></section>');

    /* خريطة الباب */
    out.push('<section class="gs-sec"><h2>خريطة الباب</h2><p class="gs-mut">اضغط المسألة لتفتح ما قاله غير المؤلفين فيها. الترتيب هو ترتيب العمدة نفسه.</p><div class="gs-chips">');
    DATA.sections.forEach(function (s) {
      out.push('<button class="gs-chip" data-act="open" data-v="' + s.n + '" aria-pressed="' + (state.open.indexOf(s.n) >= 0) + '">' +
        s.n + '. ' + esc(s.title) + ' (' + ar(s.additions.length) + ')</button>');
    });
    out.push('</div></section>');

    /* كلام من */
    out.push('<section class="gs-sec"><p class="gs-label">كلام من؟</p><div class="gs-chips">' +
      '<button class="gs-chip" data-act="scholar" data-v="all" aria-pressed="' + (state.scholar === 'all') + '">كل العلماء</button>');
    DATA.books.forEach(function (b) {
      out.push('<button class="gs-chip" data-act="scholar" data-v="' + b.id + '" aria-pressed="' + (state.scholar === b.id) + '">' + esc(b.author) + '</button>');
    });
    out.push('</div><p class="gs-mut">اختيارك يضيّق النقول داخل كل مسألة، ومن لا نقل له لا يُنسب إليه شيء.</p></section>');

    /* المسائل */
    DATA.sections.forEach(function (s) {
      var items = s.additions.filter(function (a) { return state.scholar === 'all' || a.book === state.scholar; });
      var open = state.open.indexOf(s.n) >= 0;
      out.push('<section class="gs-sec"><p class="gs-label">المسألة ' + s.n + '</p><h3>' + esc(s.title) + '</h3>');
      out.push('<div class="gs-base"><p>' + esc(s.base) + '</p></div>');
      out.push('<p class="gs-cite">العمدة: ' + esc(s.baseCite) + ' — غير مودَع في المكتبة بعد.</p>');
      out.push('<div class="gs-actions">' +
        '<button class="gs-btn" data-act="open" data-v="' + s.n + '" aria-pressed="' + open + '">' +
        (open ? 'أخفِ ما قال غيره' : 'ماذا قال غيره؟ (' + ar(items.length) + ')') + '</button>' +
        '<button class="gs-btn gs-btn--ghost" data-act="pos" data-v="' + s.n + '" aria-pressed="' + (state.myPos === s.n) + '">' +
        (state.myPos === s.n ? 'موضعي هنا' : 'علّم موضعي هنا') + '</button>' +
        '</div>');
      if (open) {
        if (items.length) {
          out.push('<p class="gs-kh">الخلاصة: ' + esc(khulasa(items)) + ' · ' + ar(items.length) + ' نقل' +
            (state.scholar === 'all' ? '' : ' عند ' + esc(bookOf(state.scholar).author)) + '</p>');
          items.forEach(function (a) {
            var b = bookOf(a.book);
            out.push('<div class="gs-add"><div class="gs-add-head">' +
              '<span class="' + kindClass(a.kind) + '">' + esc(a.kind) + '</span>' +
              '<strong>' + esc(b.short) + '</strong>' +
              '<span class="gs-mut">' + esc(b.author) + ' · ' + esc(a.vol + ' ' + a.page) + '</span>' +
              '</div><p>' + esc(a.quote) + '</p>' +
              (a.note ? '<p class="gs-note">' + esc(a.note) + '</p>' : '') +
              (linkFor(a) ? '<p>' + linkFor(a) + '</p>' : '') +
              '</div>');
          });
        } else {
          out.push('<p class="gs-mut">لا نقل لهذا العالم في هذه المسألة، فلا يُنسب إليه شيء فيها.</p>');
        }
      }
      out.push('</section>');
    });

    /* التمرين */
    out.push('<section class="gs-sec"><h2>التمرين — خمسة أسئلة</h2>');
    out.push('<p class="gs-mut">الأسئلة نفسها لكل من يفتح الباب، موسومة بنوعها (فهم أو حفظ) ومحورها. الصحيح الآن: ' + ar(correct) + ' من ' + ar(qs.length) + '.</p>');
    out.push('<p class="gs-mut">' + (weak.length
      ? 'نقاط ضعفك الآن: ' + weak.map(function (t) { return esc(t) + ' (' + ar(weakMap[t]) + ')'; }).join('، ') + '.'
      : answered === 0 ? 'لم تُجب بعد؛ ستظهر نقاط ضعفك من محاور أخطائك وحدها.' : 'لا نقاط ضعف ظاهرة حتى الآن.') + '</p>');
    qs.forEach(function (q, qi) {
      var picked = state.answers[qi];
      var done = picked !== undefined;
      out.push('<div class="gs-q"><p class="gs-q-text">' + ar(qi + 1) + '. ' + esc(q.q) + '</p>');
      out.push('<div class="gs-tags"><span class="gs-kind">' + esc(q.type) + '</span><span class="gs-kind gs-kind--clear">' + esc(q.topic) + '</span></div>');
      out.push('<div class="gs-opts">');
      q.options.forEach(function (opt, oi) {
        var cls = 'gs-opt';
        if (done && oi === q.answer) cls += ' gs-opt--right';
        out.push('<button class="' + cls + '" data-act="ans" data-q="' + qi + '" data-v="' + oi + '" aria-pressed="' + (picked === oi) + '">' + esc(opt) + '</button>');
      });
      out.push('</div>');
      if (done) {
        out.push('<p class="gs-fb ' + (picked === q.answer ? 'gs-fb--ok' : 'gs-fb--no') + '">' +
          (picked === q.answer ? 'صحيح.' : 'الصواب: ' + esc(q.options[q.answer]) + '.') + ' المرجع: ' + esc(q.cite) + '.</p>');
      }
      out.push('</div>');
    });
    out.push('<div class="gs-note-box"><h3>ما يُعاد في الجلسة القادمة</h3><p>' +
      (missed.length ? 'تُعاد عليك هذه الأسئلة وحدها: ' + missed.map(function (q) { return esc(q.q); }).join(' / ')
        : 'ما تخطئ فيه يُعاد عليك في الجلسة التالية، ويظهر للمشرف محوره لا نص سؤالك.') + '</p></div></section>');

    /* الملخص */
    var sum = [];
    sum.push('ملخص جلسة: باب الربا من «الفقه المنهجي على مذهب الإمام الشافعي» ج٦ (المعاوضات)، ص٦٣–٨٩.');
    sum.push('المسائل: ' + DATA.sections.map(function (s) { return s.n + ') ' + s.title; }).join('، ') + '.');
    sum.push('نقول متحققة: ' + ar(total) + ' نقلًا من ' + ar(usedBooks.length) + ' كتب من المكتبة، ومن نسخة المالك (البسام).');
    sum.push('ما قاله غير المؤلفين: ' + DATA.sections.map(function (s) { return 'المسألة ' + s.n + ' ' + khulasa(s.additions); }).join('، ') + '.');
    sum.push('ما لم يتوفر: ' + DATA.missing.map(function (m) { return m.name; }).join('، ') + '.');
    sum.push('نتيجتك: ' + ar(correct) + ' من ' + ar(qs.length) + (answered < qs.length ? ' (لم تُجب عن الكل)' : '') + '.');
    sum.push('نقاط ضعفك: ' + (weak.length ? weak.map(function (t) { return t + ' (' + ar(weakMap[t]) + ')'; }).join('، ') : answered === 0 ? 'لم تُجب بعد' : 'لا شيء ظاهر') + '.');
    if (missed.length) sum.push('تُعاد عليك في الجلسة القادمة: ' + missed.map(function (q) { return q.q; }).join(' / '));
    sum.push('آخر موضع لك: المسألة ' + state.myPos + '.');
    out.push('<section class="gs-sec"><h2>ملخصك</h2><div class="gs-sum">' +
      sum.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '</div>' +
      '<div class="gs-actions"><button class="gs-btn" data-act="copy" data-v="' + esc(sum.join('\n')) + '">انسخ الملخص</button>' +
      '<button class="gs-btn gs-btn--ghost" data-act="print">اطبع الصفحة</button></div>' +
      '<p class="gs-mut">الملخص يحمل المسائل والدرجة ونقاط الضعف والموضع.</p></section>');

    /* الوضع الجماعي */
    if (state.mode === 'group') {
      out.push('<section class="gs-sec"><h2>المجموعة</h2>' +
        '<div class="gs-note-box"><h3>المزامنة غير موصولة في هذه المعاينة</h3>' +
        '<p>الموقع فيه حساب (Supabase) وجداول القراءة الجماعية (group_reads، group_members، group_log) ودوال gr_*. ما ينقص لتعمل هذه الصفحة بين الأجهزة:</p>' +
        '<p>١) جدول موضع لكل عضو: group_id، user_id، book_id، الجزء، الصفحة، المسألة، الوقت. ' +
        '٢) جدول اختبار: مجموعة الأسئلة مرة واحدة لكل مجموعة، وإجابة كل عضو ودرجته ومحاور ضعفه. ' +
        '٣) دالتان على الخادم (security definer) للقراءة والكتابة مع التحقق من العضوية، على نمط gr_member. ' +
        '٤) قناة Realtime للمجموعة أو تحديث كل ٣٠ ثانية.</p>' +
        '<p>التكلفة: لا زيادة، داخل الطبقة المجانية الحالية لـSupabase وCloudflare. والصلاحيات: تحتاج من يدير المستودع إضافة ملف هجرة واحد ودالتين، ونشر معاينة — ثم موافقتك قبل الإنتاج.</p></div>' +
        '<div class="gs-rows">' +
        '<div class="gs-row"><span><b>عبدالرحمن (أنت)</b> — موضعك المعلَّم</span><span>المسألة ' + state.myPos + ' · الآن</span></div>' +
        '<div class="gs-row"><span><b>أبو أنس</b> — حتى شرط المماثلة</span><span>المسألة ٣ · قبل ١٢ دقيقة</span></div>' +
        '<div class="gs-row"><span><b>سارة</b> — عند شروط التبايع</span><span>المسألة ٥ · قبل ٢٥ دقيقة</span></div>' +
        '<div class="gs-row"><span><b>خالد</b> — لم يفتح اليوم</span><span>المسألة ٢ · أمس</span></div>' +
        '</div><p class="gs-mut">الأسماء والمواقيت افتراضية في هذه المعاينة، ولا تُحفظ بعد إغلاق الصفحة إلا في هذا الجهاز.</p></section>');
    }

    /* الكتب وما لم يتوفر */
    out.push('<section class="gs-sec"><h2>مراجع من الموقع عند الطلب</h2><p class="gs-mut">كتب المكتبة التي أُخذت منها النقول، وعدد نقل كل كتاب.</p><div class="gs-rows">');
    usedBooks.forEach(function (b) {
      var n = 0;
      DATA.sections.forEach(function (s) { s.additions.forEach(function (a) { if (a.book === b.id) n++; }); });
      out.push('<div class="gs-row"><span><b>' + esc(b.title) + '</b> — ' + esc(b.author) + '<br><span class="gs-mut">' + esc(b.madhhab + ' · ' + b.note) + '</span></span><span>' + ar(n) + ' نقل</span></div>');
    });
    DATA.books.filter(function (b) { return b.role === 'site' && !used[b.id]; }).forEach(function (b) {
      out.push('<div class="gs-row"><span><b>' + esc(b.title) + '</b> — ' + esc(b.author) + '<br><span class="gs-mut">' + esc(b.note) + '</span></span><span>لا نقل</span></div>');
    });
    out.push('</div></section>');

    out.push('<section class="gs-sec"><h2>ما لم يتوفر</h2><div class="gs-rows">');
    DATA.missing.forEach(function (m) {
      out.push('<div class="gs-row"><span><b>' + esc(m.name) + '</b><br><span class="gs-mut">' + esc(m.author + ' · ' + m.why) + '</span></span></div>');
    });
    out.push('</div><p class="gs-mut">ما لم يكن له نص متحقق لم يُقتبس، وأُظهر مفقودًا كما هو.</p></section>');

    app.innerHTML = out.join('');
  }

  document.addEventListener('click', function (ev) {
    var t = ev.target.closest('[data-act]');
    if (!t) return;
    var act = t.getAttribute('data-act');
    var v = t.getAttribute('data-v');
    if (act === 'mode') state.mode = v === 'group' ? 'group' : 'solo';
    else if (act === 'open') {
      var i = state.open.indexOf(v);
      if (i >= 0) state.open.splice(i, 1); else state.open.push(v);
    } else if (act === 'scholar') state.scholar = v;
    else if (act === 'pos') state.myPos = v;
    else if (act === 'ans') state.answers[t.getAttribute('data-q')] = Number(v);
    else if (act === 'print') { window.print(); return; }
    else if (act === 'copy') {
      var text = t.getAttribute('data-v');
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { t.textContent = 'نُسخ'; }, function () { t.textContent = 'تعذّر النسخ'; });
      return;
    } else return;
    save();
    render();
  });

  /* قائمة المراجع قابلة للزيادة بلا تعديل الشيفرة: أي كتاب جديد يُضاف في refs-extra.json
     بصيغة { books: [...], additions: [...] } ويُدمج عند التحميل. */
  function mergeExtra(extra) {
    if (!extra) return;
    (extra.books || []).forEach(function (b) {
      if (!b || !b.id) return;
      var known = DATA.books.some(function (x) { return x.id === b.id; });
      if (!known) {
        b.role = b.role || 'ref';
        DATA.books.push(b);
      }
    });
    (extra.additions || []).forEach(function (a) {
      if (!a || !a.book || !a.section) return;
      var sec = DATA.sections.filter(function (s) { return s.n === String(a.section); })[0];
      if (!sec) return;
      var dup = sec.additions.some(function (x) { return x.book === a.book && x.vol === a.vol && x.page === a.page; });
      if (!dup) sec.additions.push({ book: a.book, kind: a.kind || 'مكمّلة', vol: a.vol, page: a.page, quote: a.quote, note: a.note, url: a.url });
    });
  }
  load();
  try {
    var qp = new URLSearchParams(location.search);
    if (qp.get('mode') === 'group') state.mode = 'group';
    if (qp.get('mode') === 'solo') state.mode = 'solo';
  } catch (e) {}
  fetch('data.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      DATA = d;
      return fetch('refs-extra.json', { cache: 'no-cache' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; })
        .then(function (extra) { mergeExtra(extra); render(); });
    })
    .catch(function () {
      document.getElementById('app').innerHTML = '<p class="gs-mut">تعذّر تحميل بيانات الباب (data.json).</p>';
    });
})();
