# مهارات الوكلاء الخارجية (طلب المدير، ٦ ديسمبر ٢٠٢٦)

المصدر: قائمة «اختيار ذكي» لأكثر إضافات Claude انتشارًا على GitHub في نوفمبر ٢٠٢٦ (ikhtiardhaki.com/v/63).
اختار المدير أربع مجموعات: «الأنسب للموقع»، و«منهجية البرمجة»، و«التصميم الإضافي»، وHumanizer، مع الاستفادة القصوى منها.

## طريقة التثبيت
- النسخ داخل المستودع في `.claude/skills` (و`.claude/agents` لوكلاء SEO)، فتعمل في كل جلسة لـClaude Code (محلية أو سحابية) دون تثبيت. السبب أن إعداد `enabledPlugins` في الإعدادات لا يثبّت الإضافات في الجلسات السحابية.
- السكربت `tools/vendor-skills.py` ينسخها من إصدارات مثبتة (PINS)، ويطبّق تعديلات المشروع، ويكتب السجل في `.claude/skills/VENDORED.md`.
  - للتحديث: شغّل `python3 tools/vendor-skills.py --latest`، ثم انقل الإيداعات التي يطبعها إلى PINS، وراجع الفروق قبل الدمج.
  - **لا تعدّل الملفات المنسوخة يدويًّا**: التعديل يكون في السكربت ثم يُعاد تشغيله.
- لا تُنشر للموقع: `cf-deploy.yml` يُخرج `.claude` مع `tools` و`docs` بسبب حد العشرين ألف ملف في Cloudflare Pages، وهو مستثنى أيضًا في `.vercelignore`. ويتجاوز `agent-ci.yml` فحص الصياغة لها لأنها كود خارجي.
- كل مهارة باقية برخصتها الأصلية في مجلدها (MIT، وApache-2.0 لـHyperFrames وImpeccable).

## التقديم عند التعارض
1. `AGENTS.md` و`CLAUDE.md` (الفروع، وPR والدمج الآلي، والردود العربية المختصرة، ومرحلة الكتب) مقدَّمة على أي مهارة خارجية.
2. `sharia-media-guardrails` ملزمة لكل المرئيات والتصميم: لا موسيقى، ولا ذوات أرواح، والآية تُعرض ولا تُتلى بصوت مصنَّع. 
3. في الفيديو `video-director` وmotionkit.js هما الخط المعتمد، وHyperFrames مكمّل له فقط.
4. لا تُرسل «ملاحظات الاستخدام» أو أي قياس إلى مزوّدي المهارات.

في رأس كل مهارة منسوخة سطر يذكّر بهذا التقديم.

## ما ثُبّت ومتى يُستعمل
| المجموعة | المهارات | الاستعمال في المشروع |
|---|---|---|
| الأمان | `security-audit` (Cloudflare) | مراجعة `api/` و`functions/` وسياسات Supabase وتحقق R2 وOIDC. التدقيق الكامل بطلب صريح فقط. |
| SEO | `seo` (الموزّع) و`seo-audit`، `seo-page`، `seo-technical`، `seo-schema`، `seo-sitemap`، `seo-images`، `seo-content`، `seo-content-brief`، `seo-geo`، `seo-agentic`، `seo-hreflang`، `seo-plan`، `seo-cluster`، `seo-sxo`، `seo-drift`، ومعها ١١ وكيلًا في `.claude/agents` | فحص dawahlibrary.org: الفهرسة، وSchema للكتب (Book وArticle)، وخريطة الموقع، وظهور المكتبة في إجابات محركات الذكاء الاصطناعي (GEO)، وllms.txt، وhreflang للعربية. تُشغَّل الأدوات بـ`.claude/skills/seo/scripts/claude-seo run <script>`، وأول مرة `… setup` (البيئة تُنشأ خارج المستودع). |
| الفيديو | `hyperframes`، `hyperframes-cli` | تحويل HTML وحركاته إلى MP4، مكمّلًا لاستوديو القوالب الحديثة. |
| التصميم | `impeccable` (polish، critique، audit…)، `hallmark` | `impeccable` لنقد الواجهات القائمة وصقلها، وهو الأنسب لملفات الأقسام. `hallmark` للصفحات الجديدة كليًّا. |
| منهجية البرمجة | `tdd`، `diagnosing-bugs`، `improve-codebase-architecture`، `domain-modeling`، `grill-with-docs` (Matt Pocock)؛ `brainstorming`، `writing-plans`، `executing-plans`، `verification-before-completion`، `receiving-code-review` (Superpowers) | تشخيص الأعطال وكتابة الاختبار قبل الإصلاح والتحقق قبل إعلان الإنجاز. إحالات Superpowers إلى أخواتها حُوّلت إلى المثبت هنا (TDD إلى `tdd`، وsystematic-debugging إلى `diagnosing-bugs`). و`brainstorming` لفكرة جديدة غامضة فقط: طلبات المدير الواضحة تُنفَّذ مباشرة. |
| الكتابة | `humanizer` + قسم «أنماط الكتابة الآلية في العربية» | تحسين الكلام المولَّد وكلام المحرر (المقالات والنشرة والمجلة وأوصاف الخدمات). لا يمس النصوص المنقولة من آيات وأحاديث وكلام العلماء. |

## قاعدة الاختيار عند التشابه (المدير، ٦ ديسمبر): الأقوى والأحدث بلا تعارض
| المجال | المُختار | ما استُبعد ولماذا |
|---|---|---|
| تصميم صفحة جديدة | `hallmark` (+24.4K نجمة، ٥٠ ثيمًا وفحص بالمتصفح) | Taste Skill: يؤدي العمل نفسه، ويشترط «صورًا حقيقية» لأشخاص، وهذا يخالف الضوابط |
| نقد واجهة قائمة وصقلها | `impeccable` (+28.5K، آخر تحديث ٥ ديسمبر) | — |
| مراجعة الكود | `code-review` المدمجة | requesting-code-review من Superpowers: تكرار أضعف منها |
| TDD والتشخيص | `tdd` و`diagnosing-bugs` (Matt Pocock، +30.6K) | test-driven-development وsystematic-debugging من Superpowers |
| الاستجواب | `grill-with-docs` (يكتب ADR والمصطلحات) | grilling المدمجة: أضعف منها لأنها لا توثّق |
| الأمان | `security-review` المدمجة للفروق، و`security-audit` للتدقيق الشامل | لا تداخل بينهما |
| الفيديو | مهارات المشروع وmotionkit، و`hyperframes` مكمّلة | Remotion: الخط المعتمد motionkit، وHyperFrames أحدث منه |

دليل الاستعمال اليومي (أي مهارة لأي عمل) في CLAUDE.md، قسم «المهارات مفعّلة دائمًا».

## ملف «دليل أدوات ومهارات كلود» (Drive، ٦ ديسمبر)
المجلد المشارك فيه ملف PDF واحد من ٣ صفحات، وهو دليل عام لصناعة الفيديو بـClaude، وليس فيه ملفات مهارات (الـ٧٧ المذكورة في الفيديو ليست فيه).
وأكثر ما فيه موجود أصلًا في مهارات الفيديو العربية: الخطاف والسيناريو والإيقاع والتعليق والأغلفة. وأُضيف منه إلى `video-director`:
- «خطة المقطع» جدولًا من أربعة أعمدة قبل الترميز.
- خطوة «حزمة النشر وإعادة التدوير».
- صيغة أوامر اللقطات المولّدة لـvideo-gen.py.

واستُبعد منه اقتراح الخلفيات الموسيقية (`sound-design-halal`).

## ما لم يُثبَّت ولماذا
- **claude-mem:** يحتاج خدمة تعمل في الخلفية، والجلسات السحابية مؤقتة ولا تقبل التشغيل الخلفي. ذاكرة المشروع هي HANDOFF.md وBOARD.md.
- **last30days:** يحتاج مفاتيح API لمنصات التواصل.
- **T3 Code وMagpie:** برامج سطح مكتب، وليست مهارات.
- **Claude Code Game Studios:** لصناعة الألعاب، ولا يناسب المشروع.
- **Anthropic Skills:** متاحة أصلًا في الجلسات (docx وpdf وpptx وxlsx وskill-creator).
- من Superpowers لم يُثبَّت `using-git-worktrees` و`finishing-a-development-branch` و`subagent-driven-development` و`dispatching-parallel-agents`، لأنها تخالف سير العمل في AGENTS.md. ومن مهارات Matt Pocock لم يُثبَّت `handoff` و`to-spec` لأن لهما بديلًا في HANDOFF.md وBOARD.md.
- من SEO لم يُثبَّت ما يخص التجارة والنشاط المحلي والخرائط والروابط الخلفية وواجهات Google وDataForSEO المدفوعة.
