# تعليمات Claude Code

اقرأ AGENTS.md أولًا والتزمه (دليل التسليم الموحد لكل الوكلاء)، ثم HANDOFF.md وtools/agents/BOARD.md.

## قاعدة دائمة من المدير (٢٨ نوفمبر ٢٠٢٦)
- افتح طلب الدمج (PR) إلى main بعد كل تطوير أو تعديل دون انتظار طلب، ليظهر في الموقع.
- ادمج طلب الدمج في main تلقائيًّا بعد نجاح الفحوص، دون انتظار موافقة (طلب المدير، ٦ ديسمبر ٢٠٢٦).

## قاعدة دائمة من المدير (١٣ ديسمبر ٢٠٢٦): التقرير بالعربية والحذر على الخدمات
- المدير لا يحسن الإنجليزية: كل تقرير وردّ بعربية سهلة مختصرة، بلا مصطلحات إنجليزية إلا عند الضرورة مع شرحها، وأسماء الملفات في آخر السطر لا في أوله.
- أخبر المدير دوريًّا أثناء العمل الطويل بما تفعله الآن ولماذا، وفي الختام: ماذا نُفّذ فعلًا، وما أثره على الزائر، وما الذي لم يُنفَّذ.
- قبل أي فكرة من عندك: تأكد أنها هي المقصودة، وأنها لا تعطّل خدمة قائمة ولا تقيّد محتوى؛ والتحسين بلا ضرر لا بأس به، وما فيه شك يُعرض على المدير قبل تنفيذه.
- المساعد العلمي: لا يُشدَّد في أسئلة الأشخاص والسياسة وتقدير المواقف وحكم الشرع وموقف الدعوة فيها؛ والمنع الحتمي للتفاصيل الخاصة بالناس والأسرار الفنية للموقع (lib/ask-guard.js).
- طلب النسخ الرقمية من دور النشر إرشادي فقط، ولا يعطّل ضم الكتب ولا عرض الموجود.
- **الوضع المجاني للمساعد (قرار المدير ١٣ ديسمبر):** Claude المدفوع معطّل (engines.claude=false في data/ask-config.json، وask_claude=false في data/switches.json، والوضع التلقائي يحترمهما في api/ask.js)؛ والمساعد يعمل بـ Gemini وGroq المجانيين. لا يُعاد تشغيله إلا بطلب المدير.

## ملخص المشروع (مرجع ثابت — لا تُعد فحص الملفات)
- **التقنيات:** واجهة PWA بلا إطار (JS لكل قسم في الجذر، `app.js` الموجّه والقارئ)، دوال `api/*.js` على Cloudflare Pages (`functions/`)، Supabase (حسابات/أدوار/سجلات قراءة)، R2 (مصورات/صوت)، GitHub Actions + `tools/*.py` للمعالجة الثقيلة (Gemini بمفاتيح متعددة).
- **البيانات:** `data/catalog.json` (كتب/مؤلفون/موضوعات)، `data/books/<id>.json` و`vols/` (نصوص: pages, toc, pl ترقيم المطبوع, pmap)، `data/*` لكل خدمة.
- **ملف جديد للواجهة:** يُضاف إلى `index.html` و`CORE` في `sw.js` و`ABOUT_MODULES` في `about.js`؛ الفحص: `node --check` و`python3 tools/check-about.py`.
- **الاختبار المحلي:** سكربت Playwright يشغّل `python3 -m http.server 8765` بنفسه ثم يغلقه (التشغيل الخلفي المنفصل مرفوض في الجلسة).
- **المتطلبات المرجعية:** `docs/requirements-2026-11.md` (التوضيح الموسع للمدير، بندًا بندًا مع مرحلته وحالته).
- **القرارات:** `DECISIONS.md`. **التوثيق:** `docs/`. **الدليل الشامل للموقع (التعريف، الخريطة، المنصات، التشغيل الآلي والبشري، وكل المهام):** `docs/pipelines-guide.md` (ونسخة Word).

## حالة مراحل خطة المدير (٢٠ نوفمبر ٢٠٢٦)
- المرحلة ١ (منجزة): «أكمل القراءة» بلا تكرار؛ الطبعة المرجعية (`tools/refmap.py`، `data/refmap/`)؛ البحث الصرفي (`armorph.js`) بالقرن والسياق. والبحث اللحظي الشامل (٧ ديسمبر): قوائم مواضع كاملة data/sx/f<n>.bin من build-sx.py، وSX.all وsxAllRun (DECISIONS ق-٣).
- المرحلة ٢ (منجزة): التدقيق العلمي لـ«تمام المنة» p24c16cf5 و«الجامع لأحكام الصيام» pc64ccc07 (حطيبة) و«إشكالية علم الكلام» p842b98c1 (رضا ثابت): `tools/sci-audit.py` + `tools/derived-sync.py` (المصدر الواحد) + توسيع `ocr-quality.py`؛ التفاصيل `docs/scientific-audit.md`. متابعة: بعد إعادة قراءة صفحات الصيام من المصورة أعد `python3 tools/sci-audit.py pc64ccc07 --propose`.
- المرحلة ٣ (منجزة): التشكيل الدقيق (#/tahrir)، المختصر مع تشجير كل فصل وتصديره، المقارنة العلمية (cmpai.js، جدول comparisons) — docs/ai-text-services.md. والبحث الشامل (الفهرس المسبق) مؤجل بقرار المدير.
- السلسلة التلقائية: تصحيح النص ← التشكيل ← الصوت (refresh للصفحات المصححة) ← الإذاعة (derived.yml)، استثناء صريح من قرار إيقاف التوليد التلقائي. (تنبيه ١٣ ديسمبر: tts.yml معطّلة يدويًّا وTTS_REFRESH=0، فالسلسلة تعمل حتى التشكيل وحده؛ docs/pipelines-guide.md الجزء الأول.) ضوابط التسجيل الصوتي وأسماء الرواة المشكولة: docs/tts-rules.md (تُطبَّق في tools/tts.py وتُفحص بـ tools/tts-lint.py).
- المرحلة ٤ (منجزة): شرح الكتب والمتون — sharh.js، tools/sharh-align.py، data/shp، shp.yml؛ docs/sharh-service.md.
- رحلة شرح السنة مفعّلة (ق-١٠): جولتان يوميًّا؛ «من شروح مشايخ الدعوة» في صفحة الحديث (tools/sharh-dawah.py ← data/sharh/dawah، فوائد بنص الشيخ تعتمدها الإدارة)؛ مشروع «صحيح مسلم وشروحه» منشور وجامع لكل شروحه.
- المرحلة ٥ (منجزة، تنتظر المفتاح): ElevenLabs — tools/tts.py (speak_eleven)، eleven.js، api/edit.js mode=eleven؛ docs/elevenlabs.md.
- المرحلة ٦ (منجزة): صانع الفيديو — النص في خانة واحدة وredistribute، مدة حرة، انتقالات xfade، أيقونات، فواصل ناعمة بلا موسيقى، tools/video-gen.py (Veo/fal)، openmontage.yml؛ docs/video-maker.md.
- المرحلة ٧: الواجهة الثلاثية (portal.js) نفّذها وكيل آخر في main — تُراجَع فقط. 
- المرحلة ٨ (منجزة): الآثار — باب المصدر، fit، مسودات، refit، مصادر مبوبة وخارجية؛ docs/athar.md.
- المرحلة ٩ (منجزة): outreach.js (#/awael، #/weekly، #/masala، #/newsletter)، tools/weekly.py، tools/newsletter.py، جدول subscribers؛ docs/community.md.
- الختام (منجز ٢٧ نوفمبر): تحديث «دراسة الموقع» بالمستجدات والمقارنات (القسم ٥ج وصفوف جديدة في جدول المقارنة) وصفحة التعريف.
- قسم «خطب الجمعة» (منجز، طلب المدير ٢١ نوفمبر): khutab.js، tools/khutab.py، khutab.yml، data/khutab — docs/khutab.md، ق-١٣.
- تفاسير المصحف المطولة (منجز ٢٧ نوفمبر، طلب المدير): ابن كثير والطبري والقرطبي في vols/tafsir لكل صفحة، والمختصر مقدَّم؛ التدقيق tools/tafsir-build.py — docs/mushaf-tafsir.md، ق-١٥.
- مجلة «تحت العشرين» في الطلائع (منجز ٢٩ نوفمبر، طلب المدير): talamag.js (#/talaea/mag)، data/tala-mag/، tools/tala-mag.py + tala-mag.yml (مسودة شهرية تعتمدها الإدارة) — docs/tala-mag.md.
- الموسوعة الفقهية المقارنة وسائر الموسوعات بالمنهج الموسع (منجز، طلب المدير ٢٧ نوفمبر): tools/mawsua_fiqh.py، tools/mawsua_disc.py، data/mawsua/_fiqh.json، _disc.json، ق-١٤، docs/mawsua.md؛ التحديث المحافظ (.new.json بسجل chg) لكل الموسوعات.
- استوديو القوالب الحديثة للفيديو (منجز ٥ ديسمبر، طلب المدير): motionkit.js (المعاينة = التصيير)، tools/motion-render.js، tools/motion-video.py، motion-studio.yml، تبويب «✨ القوالب الحديثة» في #/videos/studio؛ ومهارات الفيديو في .claude/skills (ابدأ بـ video-director ثم production-types) — docs/motion-studio.md، ق-١٧. ومدخل الاستوديو «🎬 إنتاج جديد» (vstudio.js): عشرة أنواع مربوطة بالكتب والمقالات والكتب الصوتية وبنك القبسات.
- حزمة يوتيوب (منجز ٧ ديسمبر، طلب المدير): ١١ مهارة yt-* من Jakeschincariol/youtube-agent-skill — docs/claude-skills.md، docs/youtube-voice.md.
- مهارة watch-video (منجز ٧ ديسمبر، طلب المدير): مشاهدة الفيديو بالإطارات والتفريغ وتحويله إلى مهارة، للعمل عمومًا — docs/claude-skills.md.
- مهارات الوكلاء الخارجية (منجز ٦ ديسمبر، طلب المدير): ٣٢ مهارة في .claude/skills بالسكربت tools/vendor-skills.py، وعند التشابه يُختار الأقوى والأحدث — docs/claude-skills.md.

- سجل الخبراء والوكلاء (منجز ١٢ ديسمبر، طلب المدير): data/experts.json (٣٨ خبيرًا، هوية منهجية واحدة)، lib/experts.js وtools/experts.py، في api/ask.js وapi/edit.js وtashjir.gemini وkhutab.py، صفحة #/experts، الفحص tools/check-experts.py — docs/experts.md، ق-١٨. (قرار ١٩ ديسمبر: صفحة السجل واختيار الخبير للإدارة وحدها، والخبراء يعملون في الخلفية تلقائيًّا؛ وقياس فائدة «العقل المتعلّم» بـ ask-gold.yml mode=compare.)
- موزّع الخبراء (منجز ١٢ ديسمبر، طلب المدير): tools/dispatch.py (experts-dispatch.yml، بلا نموذج)، tools/shubuhat-mine.py (shubuhat-mine.yml، مسودات data/shubuhat/drafts.json للإدارة في #/shubuhat)، mawsua.yml مجدولة ١٣:٤٧ بالمحرك المجاني، وbidaya.yml بالمحرك المجاني أولًا (AIGW_PRIMARY في tashjir.gemini) — لا طلب Gemini جديدًا؛ ق-١٩، docs/experts.md.
- «البداية» المستوى الثاني (منجز ١٢ ديسمبر، طلب المدير): data/bidaya/level2.json عمود المرحلة الكبرى، والكتاب يُستقبل بـdrive-intake.yml (drive_url مُقنَّع)؛ وركنا الشبهات بالمصنف المحلي، و«الناقد» AIGW_CRITIC، ومزوّدات مجانية بمفاتيحها — ق-٢٠، docs/free-ai-alternatives.md.
- الحصر الشامل لجودة الكتب المصورة (منجز ١٢ ديسمبر، طلب المدير قبل التدشين): tools/scan-qa.py (درجة حقيقية، إصلاح الفهارس، إدخال النص الخام طابور التدقيق، focus بالنموذج الأساسي، أولوية review-requests، نسبة إنجاز صادقة في progress.py)، tools/scan-pnum.py (ترقيم المطبوع من الصور)، scan-qa.yml — docs/scan-qa.md وdocs/scan-qa-report.md، ق-٢١.
- معايير الإنجاز المنضبطة (منجز ١٢ ديسمبر، طلب المدير): progress.py — ٧٥ نقطة لسلامة النص ومطابقته، و٢٥ للخدمات بعد اعتماد النص، والنسبة لا تتجاوز سلامة النص؛ scan-qa.py يشمل كل كتب الدعوة (المصورة والإلكترونية والتفريغات) — ق-٢٢، docs/scan-qa.md.
- المطابقة المقيسة على المصورة (منجز ١٢ ديسمبر، طلب المدير): tools/scan-verify.py (عينة ١٢ صفحة بـ Gemini flash الكامل، معدل الخطأ لكل ألف كلمة، data/qa/verify)، شرط «جاهز» وسقف ٦٠٪ لما لم تثبت مطابقته — ق-٢٣، docs/scan-qa.md.
- مدقق Gemini لما كتبته المحركات المجانية وأسماء المؤلفين (منجز ١٣ ديسمبر، طلب المدير): tools/gemini-review.py (ختم eng من tashjir.LAST_ENG، تحديث مقترح أو مسودة بتصحيحات محددة)، tools/author-verify.py (صفحة العنوان ← data/qa/authors-verify.json)، gemini-review.yml — ق-٢٤، docs/gemini-review.md.
- مراجعة Gemini لكل مخرجات المحركات غير Gemini (منجز ١٣ ديسمبر، طلب المدير): المدقق يشمل تشكيل الأحاديث المجاني (mvg، والحروف لا تتغير)، وطابور الترجمة والتفريغ، وإضافة ما فات، وسجل data/qa/gemini-fixes.jsonl. وفي gkeys: limit:0 نفاد يومي، والنفاد اليومي لا يفتح قاطع التشغيلة، وأُزيل GEMINI_SINGLE من ٤ مسارات — ق-٢٥.
- المجاني أولًا حيث دقته قريبة (منجز ١٣ ديسمبر، طلب المدير): data/ai-routing.json (free_first لكل مسار)، وtashjir._smart_route. التحكيم على أول ١٠ ثم ٣٠٪ ثم ١٠٪، والعودة إلى Gemini إذا نزل القبول عن ٨٥٪ — ق-٢٦، docs/gemini-review.md.
- Gemini المدفوع احتياطًا (منجز ١٣ ديسمبر، ثم عُطّل بقرار المدير «الوضع المجاني»: paid.slots فارغة، والخانتان ٢٨ و٢٩ مجانيتان): الخانتان ٢٨ و٢٩ آخر الترتيب دائمًا، وflash وحدها. السقف اليومي = (١٠ دولارات − المنفق) ÷ الأيام الباقية، والتكلفة من usageMetadata (paid_usd في data/usage) — ق-٢٧، tools/gkeys.py.
- الحصة الأدق للمهام الدقيقة (منجز ١٣ ديسمبر، طلب المدير): نماذج flash الكاملة للمطابقة والتدقيق والمدقق وشرح السنة والموسوعات والشبهات والردود (precise.workflows)، وما سواها يُحوَّل تلقائيًّا إلى flash-lite في gkeys._downgrade — ق-٢٨.
- إثراء المنشور وتحسينه (منجز ١٣ ديسمبر، طلب المدير): المدقق يراجع منشور الموسوعات والشبهات دوريًّا، ١٥ يوميًّا والأقدم أولًا. يخرج تحديثًا مقترحًا للموسوعات، ومسودة تحسين للبطاقة (of) تُفتح في محررها — ق-٢٩.
- «ما بقي من أفكار المكتبة» (منجز ١٣ ديسمبر، طلب المدير): مطابقة ١٠٥ بنود بالكود وتنفيذ الناقص — الناقل الموثّق naql.js (#/naql)، مقارن الشروح (#/sharh/cmp)، مؤشر مراجعة التفريغات، الملخص بطبقات ثلاث (r=L)، tools/qa-garbled.py (held)، بوت تليجرام العام api/tgbot.js (TGQA_BOT_TOKEN)، نمطا العرض (home_mode) — docs/remaining-ideas-2026-12.md.
- التحديث الدوري (منجز ١٣ ديسمبر، طلب المدير): guide-refresh.yml أسبوعيًّا (أرقام الدليل وملحق المهام ونسخة Word، وdata/about-live.json لمربع «المكتبة اليوم» في #/about)، وrivals-watch.yml أسبوعيًّا (رصد المواقع المقارنة data/rivals.json ← القسم ٥د في الدراسة)، وعمود «مكتبة إسلام ويب» في جدول المقارنة — docs/pipelines-guide.md الجزء الثاني ٦.
- قرارات المدير على «ما بقي» (منجز ١٣ ديسمبر): أحكام الأعظمي من «الجامع الكامل» (tools/hadith-azami.py ← data/hadith/grades/azami)، وأمهات العلل وكتب الحويني في طابور turath.io (docs/ilal-huwaini.md)، وهيكل بيع المطبوعات المؤجل في #/print، وخلفية الطبيعة لكل فيديو (amb في motion-video.py)، ومسودة البشرى docs/welcome-draft.md (لا تُرسل قبل الاعتماد) — ق-Q11.
- الحوكمة والفهرس العام والنشر (منجز ١٣ ديسمبر، طلب المدير): إطار الحوكمة docs/governance.md وصفحة #/terms عامة؛ والحقوق لا تعطّل شيئًا ولا سجل لها (الإذن يتولاه المدير شفهيًّا، ق-Q14)؛ الفهرس العام لكتب الدعوة fihris.js (#/fihris) من tools/fihris.py ← data/fihris (fihris.yml يوميًّا)؛ ونشر استدراكي كل ٣ ساعات في cf-deploy.yml (deploy.json) وتنبيه الحارس إذا عُطّل النشر. المسودات في مستودع عام: قرار المدير معلّق (governance.md القسم ٦).
- مراجعة المؤلف للتفريغات وصفها الآلي (منجز ١٣ ديسمبر، طلب المدير): الأصل «لم يراجعه المؤلف»، والمدير يثبت «راجعه المؤلف» بزر (ARV في app.js ← data/tafrigh-authrev.json). والتنسيق والصف يوميان (tafrigh-fmt.yml، المفتاح tafrigh_fmt) بتمييز الآيات ﴿ ﴾ والأحاديث « » (markSpans في النسخة المحررة والصف) — ق-Q12.
- خطة ١٣ ديسمبر (أمان المساعد ثم الأداء ثم جودة النصوص، طلب المدير): lib/ask-guard.js (منع كشف التعليمات وحصر النطاق ومرشّح التسريب والحد اليومي وسقف الإنفاق بالتنبيه؛ الاختبار tools/test-ask-guard.js وtest-ask-e2e.js في agent-ci)، gitleaks للسجل في secret-scan.yml، إصلاح الانزياح (الشريط المتقاعد وmain 100vh)، tools/source-class.py ← docs/source-quality.md، tools/ask-gold.js (ask-gold.yml) — الحالة بندًا بندًا docs/plan-2026-12-13.md.
- مطابقة المصور بالنص أولوية وبوابة ظهور النص (منجز ١٣ ديسمبر، طلب المدير واقتراحه): عادت مفاتيح Gemini ١–٤٠ إلى مراجعة ocr.yml (flash الكامل)، وقواعد الغلاف والزخرفة والشعار في ocr-pdf (deco_line)، والكتاب المصور تحت ٨٠٪ تدقيقًا يُعرض بمصورته وحدها للزائر (data/text-gate.json من progress.py، tgated في app.js) — ق-٣٠.
- توزيع حصص المفاتيح (ق-٣٢، طلب المدير ١٨ ديسمبر): ٦٠٪ للكتب المصورة ونسخها النصية، و٤٠٪ لشرح السنة ١٠ والشبهات ٨ والموسوعات ٨ والطلائع ٨ وتفريغ فقه السنة ٦؛ والإثراء والكراسات والصوت والجلب مؤجلة (paused في data/gemini-budget.json، ومفاتيح data/switches.json)؛ وtools/fq-feed.py يغذي طابور التفريغ بدروس فقه السنة.
- ق-٣٣ (طلب المدير ١٩ ديسمبر): ٧٥٪ لتدقيق الكتب (review ٧٠ + tafrigh ٥)، وشرح السنة ١٢، والشبهات ١٣؛ ومنشورات حسابات مؤلفي الدعوة على فيسبوك شواهد للردود بعد مكتبة الدعوة وقبل المكتبة العامة (tools/shubuhat-mine.py fb_posts).
- ق-٣٤ (طلب المدير ١٩ ديسمبر): مشروع المساعد العلمي محجوز كاملًا (gkeys._site_drop يستبعد مفتاح الموقع ومفاتيح مشروعه، ومنها ٤)؛ وأرشيف فيسبوك القديم بـ fb-export.yml ← tools/fb-export-import.py ← «مراجعة المستجلب» (tools/facebook-sources.md).

## المهارات مفعّلة دائمًا (طلب المدير، ٦ ديسمبر ٢٠٢٦)
استعمل المهارة المناسبة من تلقاء نفسك في كل عمل مع المدير، واذكر في الرد أيّها استعملت. وعند التشابه بين مهارتين تُقدَّم مهارة المشروع، ثم الأقوى والأحدث:
| العمل | المهارة |
|---|---|
| فيديو أو ريل أو إعلان | `video-director` أولًا، ثم مهارات الفيديو العربية؛ و`hyperframes` مكمّلة فقط |
| تصميم أو تحسين واجهة قائمة | `impeccable` (critique ثم polish)، ثم `node tools/contrast-check.js` |
| صفحة جديدة كليًّا | `hallmark` |
| عطل أو بطء | `diagnosing-bugs`، والإصلاح بـ`tdd` حيث يمكن الاختبار |
| فكرة أو مشروع جديد غامض | `brainstorming` أو `grill-with-docs`، ثم `writing-plans` ثم `executing-plans` |
| قبل إعلان الإنجاز أو فتح PR | `verification-before-completion`، ومعها `code-review` المدمجة للتغييرات الكبيرة |
| ملاحظات مراجعة واردة | `receiving-code-review` |
| أمان الدوال وقاعدة البيانات | `security-review` المدمجة للفروق، و`security-audit` للتدقيق الشامل بطلب |
| ظهور الموقع في البحث ومحركات الذكاء | `seo`، أو مهارة `seo-*` المحددة |
| قناة يوتيوب (نص طويل، عنوان وغلاف، وصف، فصول، تعليقات، احتفاظ، خطة) | `yt-*` (yt-script، yt-package، yt-seo، yt-chapters، yt-comment، yt-retention، yt-plan، yt-viral، yt-audit)، وصوت القناة في docs/youtube-voice.md؛ والقصير بـ`video-director` |
| تحسين نص مولَّد (مقال، نشرة، وصف) | `humanizer` (القسم العربي؛ لا يُمسّ النص المنقول) |
| بنية الكود ومصطلحات المشروع | `improve-codebase-architecture`، `domain-modeling` |
| رابط فيديو للمشاهدة أو التلخيص أو التعلم منه أو تحويله إلى مهارة | `watch-video` (مثبتة للعمل عمومًا؛ docs/claude-skills.md) |
| مستند أو عرض أو جدول | `anthropic-skills:docs/pptx/xlsx/pdf` |
| مهارة جديدة للمشروع | `anthropic-skills:skill-creator`، ثم أضفها إلى tools/vendor-skills.py إن كانت خارجية |
- قرارات المدير ١٣ ديسمبر (ق-Q16): البشرى مؤجلة، ونشرة Resend الدورية بجديد المنصة وقسم بالتناوب (data/site-news.json، تنتظر RESEND_API_KEY في أسرار GitHub)؛ ولا رفع PDF من الأعضاء (MEMBER_UPLOADS)؛ وأحكام الحويني (tools/hadith-huwaini.py ← grades/huwaini)؛ والتعريف بالرواة (rijal.js، tools/rijal-index.py ← data/rijal، «تهذيب الكمال» أول طابور turath.io) — docs/rijal.md؛ وبوت تليجرام العام مؤجل.
