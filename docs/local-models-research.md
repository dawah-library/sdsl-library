# خوادم GitHub المجانية تكمّل المكتبة ولا تحلّ محل Gemini

**الجواب المختصر:** خادم GitHub Actions المجاني للمستودع العام (٤ معالجات، ١٦ GB ذاكرة، ١٤ GB قرص، بلا GPU، ست ساعات للمهمة) ([GitHub Docs](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)) يكفي لتشغيل جيل كامل من النماذج المفتوحة الصغيرة بلا أي مفتاح خارجي. لكن قيمته في المهام الكثيرة الخفيفة: البحث الدلالي، والصرف، والكيانات، والتحقق من التشكيل، والتفريغ الصوتي، والنطق، والترجمة الآلية للعناوين والفهارس. أما الكتابة العلمية الطويلة فلا يصلح لها. ما يستحق التجربة أولًا خمسة: نموذج تضمين صغير مثل `multilingual-e5-small` أو `BGE-M3` يُضاف إلى الفهرس الصرفي القائم في بحث هجين، وأداة `CAMeL Tools` للصرف والكيانات، ومُفرِّغ NVIDIA FastConformer العربي (١١٥ مليون معامل) مقارنةً بـfaster-whisper، وصوت Piper `ar_JO-kareem` المرخص بـMIT بديلًا محليًّا لـedge-tts، وقارئ PP-OCRv6 الصغير قراءةً ثانية تُقارَن بقراءة QARI. والنماذج اللغوية من ٧ إلى ٩ مليارات معامل (ALLaM وFanar-1 وSILMA) تعمل على الخادم، لكنها تعالج مئات المقاطع في المهمة الواحدة لا آلافها، فلا تصلح إلا للتصنيف والاستخراج حين يكون النص المصدر داخل الطلب. ويبقى Gemini والبوابات المجانية للتحرير والتأليف. وهناك تحفظان على هذا كله: أغلب الأرقام نُقلت من ملخصات محركات البحث لأن موقعَي huggingface.co وarxiv.org كانا محجوبين عن جلسة البحث، ولم يُقس أي نموذج على الخادم نفسه بعد. لذلك فالخطوة التالية مهمة قياس لساعة واحدة على الخادم قبل أي قرار بالتبني.

## ما الذي يتسع له الخادم المجاني فعلًا

ميزانية الوقت هي القيد الحاسم. ست ساعات تساوي ٢١٦٠٠ ثانية، فكتاب من ٦٠٠ صفحة يترك ٣٦ ثانية لكل صفحة، وكتاب من ٣٠٠ صفحة يترك ٧٢ ثانية، ومنها وقت تحميل النموذج. والمخرج المعروف هو تقسيم العمل على مهام متوازية (matrix)، لكل منها خادم مستقل بأربعة معالجات. أما القرص (١٤ GB) فيمنع النماذج الكبيرة قبل أن تمنعها الذاكرة. مثال ذلك Qwen3-30B-A3B: ملفه بتكميم Q4_K_M نحو **18.56 GB** ([localaimaster](https://localaimaster.com/ram/best-llm-32gb-ram))، فلا يتسع له الخادم مع أن ما يعمل منه عند كل كلمة نحو ٣ مليارات معامل فقط.

أما سرعة النماذج اللغوية على أربعة معالجات، فالمثال الرسمي في llama-bench لنموذج 7B بتكميم Q4_0 يعطي **١٣٫٤ كلمة رمزية في الثانية عند قراءة الطلب و٥٫٦٤ عند التوليد** ([llama-bench README](https://sources.debian.org/src/llama.cpp/7965%2Bdfsg-1/tools/llama-bench/README.md)). ويعطي Qwen3-4B نحو ٥٩ للقراءة و١١٫٦ للتوليد، لكن على عتاد لم يُذكر ([llamaperf](https://llamaperf.com/model/qwen3)). وبالحساب التقريبي من هذه الأرقام: نموذج 7B يصنّف نحو ٢٧٠ مقطعًا من ألف كلمة رمزية في المهمة الواحدة، ويلخص نحو ٧٠ فصلًا، ونموذج 3–4B يصنّف نحو ٩٠٠–١٠٠٠ مقطع. هذه تقديرات لا قياسات، وأي قرار بشأنها ينتظر القياس على الخادم نفسه.

ولا يتكرر في الجداول التالية ما يشغّله الموقع اليوم إلا للمقارنة. والقائم هو: tesseract-ocr-ara، وsurya-ocr، وQARI-OCR، وfaster-whisper large-v3/turbo، وedge-tts (عبر الشبكة)، وCATT-EO للتشكيل، والفهرس الصرفي المقلوب، وGemini مع Cloudflare Workers AI وGroq للتوليد. وكل المخرجات تمر على الإدارة قبل النشر.

## التعرف الضوئي: QARI يبقى الأول، وتُضاف قراءة ثانية رخيصة

لم يظهر نموذج مفتوح يتفوق على QARI في الكتب المطبوعة المشكولة. حقق QARI v0.2 **معدل خطأ حرفي (CER) 0.061** على ٢٠٠ صفحة مطبوعة مشكولة تشكيلًا كاملًا ([arXiv 2506.02295](https://arxiv.org/html/2506.02295v1)). وفي دراسة ٢٠٢٦ لعشرة أنظمة جاء Surya أدقَّ نظام يُشغَّل ذاتيًّا بمتوسط **0.199**، والنصوص فيها مختلطة اللغات ([arXiv 2610.25235](https://arxiv.org/html/2610.25235)). وسجل Tesseract نحو **٥٤٪** في KITAB-Bench ([Codesota](https://www.codesota.com/browse/computer-vision/document-ocr/kitab-bench)). وهذا يؤكد أن دوره الصحيح هو القراءة المساعدة الرخيصة، لا المصدر الأساس.

الإضافة الواعدة هي أسرة PP-OCRv6. نسختها المتوسطة لا تتجاوز ٣٤٫٥ مليون معامل، وسجلت **CER 9.38٪ وWER 38.90٪** على ١٩٢٦ سطرًا عربيًّا، ومن بيانات تدريبها مطبوعات OpenITI ([arXiv 2606.13108](https://arxiv.org/pdf/2606.13108)، [Zenodo](https://zenodo.org/records/21788410)). وهي أضعف كثيرًا من QARI، لكنها صغيرة وسريعة. ولهذا يصلح أن تكون قراءة ثانية مستقلة: تُطابَق القراءتان، ولا يُرسل إلى المصحح إلا موضع الخلاف. وتسند هذه الفكرةَ دراسةُ المخطوطات التي وجدت أن تصحيح نموذج لغوي مشروطٍ بقراءة OCR يتفوق غالبًا على كل منهما منفردًا، وأفضل نتيجة فيها **Tesseract ثم Fanar-2 بخطأ ١٥٫٥٪**. وتنبه الدراسة إلى أن القراءة الأولية الخاطئة باطراد تضر بالتصحيح ([arXiv 2608.22366](https://arxiv.org/html/2608.22366v1)). وللخطوط المتكررة، كخط ناشر واحد في عشرات الكتب، يملك Kraken مزية فريدة: تقارير OpenITI القديمة تذكر **دقة تتجاوز ٩٧٫٥٪ بعد تدريبه على ٨٠٠–١٠٠٠ سطر من الخط نفسه** ([Savant et al. 2017](https://www.middleeastmedievalists.com/wp-content/uploads/2017/11/UW-25-Savant-et-al.pdf)). لكن نموذجه العام بلا تدريب أعطى خطأً بين ٣٠ و٥٠٪ ([JAIS 2026](https://journals.uio.no/JAIS/article/download/13616/11103)).

| النموذج | الترخيص | الحجم | النتيجة المنشورة | على المعالج | الحكم |
|---|---|---|---|---|---|
| QARI v0.2.x `NAMAA-Space/Qari-OCR-0.2.2.1-VL-2B-Instruct` (قائم) | لم يُتحقق منه | 2B | CER 0.059–0.061 مطبوع مشكول ([HF](https://huggingface.co/NAMAA-Space/Qari-OCR-0.2.2.1-VL-2B-Instruct)) | على الحد، والأسلم توزيعه على مهام متوازية | يبقى الأساس |
| PP-OCRv6 medium `small-models-for-glam/kraken-ppocrv6-medium` | لم يُتحقق منه | ≤34.5M | CER 9.38٪ | سريع | **يُجرَّب** قراءةً ثانية |
| `PaddlePaddle/arabic_PP-OCRv5_mobile_rec` | لم يُتحقق منه | 7.6 MB | دقة السطر 81.27٪ ([PaddleOCR](https://paddlepaddle.github.io/PaddleOCR/main/en/version3.x/algorithm/PP-OCRv5/PP-OCRv5_multi_languages.html)) | سريع | يُجرَّب مع إصلاح تحجيم الأسطر |
| Kraken + نماذج OpenITI | لم يُتحقق منه | صغير | ٣٠–٥٠٪ عام، و>٩٧٫٥٪ بعد التدريب على الخط | سريع | **يُجرَّب** للخطوط المتكررة |
| DocLayout-YOLO `opendatalab/DocLayout-YOLO` | لم يُتحقق منه | صغير | لا رقم عربي | سريع | يُجرَّب لفصل الحواشي والأعمدة |
| Baseer (Misraj، Qwen2.5-VL-3B) | الأوزان المفتوحة غير مؤكدة | 3B | WER 0.25 تقرير ذاتي ([arXiv 2509.18174](https://arxiv.org/abs/2509.18174)) | على الحد | يُفحص ترخيصه أولًا |
| dots.ocr | لم يُتحقق منه | غير معروف | CER 0.28 على Misraj-DocOCR ([Liner](https://liner.com/review/baseer-visionlanguage-model-for-arabic-documenttomarkdown-ocr)) | على الحد (GGUF مجتمعي) | اختياري |
| Arabic-Nougat | لم يُتحقق منه | غير معروف | CER 6.1٪ أو 6.62٪ (تعارض) ([arXiv 2411.17835](https://arxiv.org/pdf/2411.17835)) | غير معروف | أولوية منخفضة |
| olmOCR 2 | — | فئة 7B | متوسط 0.241 نصوص مختلطة | غير عملي | يُترك |

**التثبيت:** `pip install paddleocr` أو `pip install kraken` مع تنزيل النموذج العربي صراحة، لأن Kraken لا يحمل نموذجًا عربيًّا افتراضيًّا وقد أخرج نصًّا فارغًا في كل الأسطر حين اختُبر بلا نموذج ([arXiv 2608.22366](https://arxiv.org/html/2608.22366v1)). أما QARI بصيغة GGUF فيعمل عبر llama.cpp مع ملف رؤية مستقل (mmproj) ([bartowski](https://huggingface.co/bartowski/Qwen2-VL-2B-Instruct-GGUF)). وفيه تحذير: تقرير من مطلع ٢٠٢٥ وجد أن ترميز الصورة وحده استغرق **نحو ٤ دقائق للصورة على المعالج** ([llama.cpp #9246](https://github.com/ggml-org/llama.cpp/issues/9246)). وإن صح هذا اليوم فتشغيل QARI لكتاب كامل في مهمة واحدة غير ممكن، ويلزم تقسيمه أو تصغير الصورة المرسلة.

**تصحيح النص بعد التعرف:** لم يُعثر على نموذج عربي منشور مخصص لتصحيح أخطاء OCR. أقرب البدائل نماذج CAMeL لتصحيح الأخطاء النحوية والإملائية `CAMeL-Lab/text-editing-qalb14-15-zaebuc-insert`، وهي مبنية على AraBERT وتعمل بمرور واحد ([GitHub](https://github.com/CAMeL-Lab/text-editing)). لكنها دُرِّبت على أخطاء المتعلمين والأخبار، لا على أخطاء النقاط (ب/ت/ث/ن/ي) والكلمات الملتصقة. فلن تفيد إلا بعد تدريبها على أخطاء OCR مصطنعة تُولَّد من صفحات الموقع التي صحّحها Gemini، وهي متوفرة عندنا.

## التشكيل: CATT-EO في محله، وSadeed رأيٌ ثانٍ لا بديل

الاختيار القائم سليم. على مجموعة اختبار CATT جاء **CATT-ED بخطأ تشكيل (DER) 8.62٪ وCATT-EO بـ8.76٪، وكلاهما أفضل من GPT-4 (9.52٪) وShakkala (13.49٪) وAlkhalil (14.23٪) وFarasa (17.83٪)** ([HyperAI](https://hyper.ai/en/sota/tasks/arabic-text-diacritization/benchmark/arabic-text-diacritization-on-catt-dataset)). والأهم أن **ترخيص CATT تغيّر من CC-BY-NC إلى Apache 2.0**، ويدعم التصدير إلى ONNX ([github.com/abjadai/catt](https://github.com/abjadai/catt)). فلا يستحق التحول إلى ED فارقًا قدره ١٤ من المئة من نقطة واحدة مع بطء توليده.

المكمّل الأوثق صلة بالتراث هو Sadeed من Misraj، وهو مبني على Kuwain 1.5B ومدرّب على Tashkeela المصفّاة. يعلن **خطأ ١٫٢٪ في التشكيل و٢٫٤٪ في الكلمات** دون أن يحدد مجموعة الاختبار ([github.com/misraj-ai/Sadeed](https://github.com/misraj-ai/Sadeed)). وعلى معياره SadeedDiac-25 (نصفه فصيح معاصر ونصفه تراثي) سجل 7.29 مع أواخر الكلم و5.26 بدونها ([arXiv 2504.21635](https://arxiv.org/pdf/2504.21635)). ويقول مؤلفوه إن مجموعة اختبار CATT نفسها فيها أخطاء توصيف. وبما أنه نموذج توليدي فهو بطيء على المعالج وقد يغيّر الحروف. فالصواب أن يُشغَّل على الجمل المختلف فيها فقط، بشرط التحقق آليًّا من أن الحروف لم تتغير بعد نزع الحركات. وفي الكتب المشكولة أصلًا تظل قراءة QARI للتشكيل المطبوع هي المرجع، ويُستعمل CATT لتنبيه المراجع إلى المواضع المختلفة، لا للكتابة فوق تشكيل المطبوع.

| النموذج | الترخيص | الحجم | النتيجة المنشورة | على المعالج | الحكم |
|---|---|---|---|---|---|
| CATT-EO (قائم) | Apache 2.0 | صغير | DER 8.76٪ (مجموعة CATT) | سريع | يبقى |
| CATT-ED | Apache 2.0 | صغير | DER 8.62٪ | أبطأ | للنصوص القصيرة النفيسة فقط |
| Sadeed (Kuwain 1.5B) | لم يُذكر | 1.5B | DER 1.2٪ (اختبار غير محدد)، 5.26–7.29 SadeedDiac-25 | بطيء | رأي ثانٍ في مواضع الخلاف |
| Tashkeel-v4 `ahmedsamirtarjama/Tashkeel-v4` | لم يُتحقق منه | غير معروف | DER 1.55 SadeedDiac-25، 2.95 CATT (تقرير ذاتي) ([HF](https://huggingface.co/ahmedsamirtarjama/Tashkeel-v4)) | غير معروف | يُختبر إن ثبت ترخيصه |
| Mishkal | — | قواعد | DER 13.78٪ في دراسة Shakkala ([arXiv 1905.01965](https://arxiv.org/abs/1905.01965v1)) | سريع جدًّا | فحص احتياطي فقط |

**التثبيت:** `pip install catt-tashkeel` أو تشغيل ONNX عبر `run_onnx.py`.

## النطق الآلي: Piper بديل محلي فوري، وHabibi وSILMA للتقييم

عند الموقع ميزة تحل أكبر مشكلات النطق العربي: نصوصه مشكولة. والدراسة المرتبطة بـSILMA وجدت أن **التشكيل في بيانات التدريب يحسّن النطق عمومًا** ([arXiv 2603.01622](https://arxiv.org/html/2603.01622)). والبديل المحلي الجاهز اليوم هو Piper `ar_JO-kareem`: ترخيصه MIT، وصيغته ONNX، وحجم نسخته المنخفضة نحو **63.2 MB**، وله نسختان low وmedium ([HF piper-voices](https://huggingface.co/rhasspy/piper-voices/tree/main/ar/ar_JO)). ولم يُعثر له على تقييم جودة (MOS) ولا قياس سرعة. والمرشحان الأجود والأثقل نموذجان من أسرة F5-TTS. الأول Habibi-TTS بنحو ٣٣٥ مليون معامل، ونسخته الفصحى (MSA) مرخصة بـApache 2.0، أما نسخته الموحدة والسعودية والإماراتية فـCC-BY-NC-SA ([GitHub SWivid/Habibi-TTS](https://github.com/SWivid/Habibi-TTS)). والثاني SILMA TTS بـ١٥٠ مليون معامل وأوزان Apache-2.0 ([PyPI](https://pypi.org/project/silma-tts/)). وأخف نموذج عصبي فصيح هو Nabra (مبني على Kokoro-82M)، وتفيد مشكلة مفتوحة في sherpa-onnx بأنه عمل على محرك Kokoro فيها دون تعديل ([sherpa-onnx #3897](https://github.com/k2-fsa/sherpa-onnx/issues/3897)). لكن ترخيص أوزانه مجهول.

ويُذكر Fasih-TTS-V1 لأنه موجه إلى منصة صوتية إسلامية، وسجل **خطأ حرفيًّا ١٫٣٪ مقابل ١٫٨٪ للتسجيل البشري** وجاء ثانيًا بين ١١ نظامًا مفتوحًا. غير أنه مبني على XTTS-v2 ذي الترخيص غير التجاري، والورقة مسودة حديثة (سبتمبر ٢٠٢٦) تستوجب الحذر ([arXiv 2609.31511](https://arxiv.org/pdf/2609.31511)). ويبقى أن كل استعمال يخضع لضوابط docs/tts-rules.md في المشروع، ومنها ألا تُتلى الآيات بصوت مصنَّع.

| النموذج | الترخيص | الحجم | النتيجة المنشورة | على المعالج | الحكم |
|---|---|---|---|---|---|
| Piper `ar_JO-kareem` medium/low | MIT | ~63 MB | لا تقييم منشور | سريع (ONNX) | **يُجرَّب أولًا** بديلًا لـedge-tts |
| Habibi-TTS (نسخة MSA) | Apache 2.0 (الموحدة NC-SA) | ~335M | يعلن تفوقه على ElevenLabs v3 في أغلب اللهجات ([Moonlight](https://www.themoonlight.io/review/habibi-laying-the-open-source-foundation-of-unified-dialectal-arabic-speech-synthesis)) | أبطأ من الزمن الحقيقي غالبًا (تقدير) | يُقيَّم للكتب الصوتية |
| SILMA TTS | Apache-2.0 | 150M | لا رقم مستخرج | متوسط (تقدير) | يُقيَّم |
| Nabra `oddadmix/Nabra-82M-v0.1` | مجهول | 82M | — | الأخف عصبيًّا | بعد التحقق من الترخيص |
| Fasih-TTS-V1 (XTTS-v2) | غير تجاري (CPML) | — | CER 1.3٪ | غير معروف | غير تجاري |
| `facebook/mms-tts-ara` | CC-BY-NC-4.0 | 114 MB ONNX ([HF](https://huggingface.co/facebook/mms-tts-ara)) | «إيقاع ضعيف» ([Handbook](https://github.com/h9-tec/Arabic-Speech-Handbook)) | سريع | غير تجاري، يُترك |

**التثبيت:** `pip install piper-tts` أو sherpa-onnx بالحزمة `vits-piper-ar_JO-kareem-medium`، و`pip install habibi-tts`، و`pip install silma-tts`.

## التفريغ الصوتي: نموذج صغير يفوق Whisper في الفصحى

هذا المجال فيه أوضح فرصة للتحسين. في لوحة Open Universal Arabic ASR يبلغ متوسط خطأ whisper-large-v3 نحو **36.86٪**، ويتقدم عليه نموذج Cohere العربي بـ25.87 ([lemura card](https://huggingface.co/lemuralabs/lemura-arabic-asr-lite)). ونموذج NVIDIA `stt_ar_fastconformer_hybrid_large_pc_v1.0` لا يتجاوز **١١٥ مليون معامل**، ويعلن خطأً في الكلمات قدره **11.46٪ على MASC و10.20٪ على Common Voice 17 و8.18٪ على FLEURS**، ويخرج علامات الترقيم ([HF](https://huggingface.co/nvidia/stt_ar_fastconformer_hybrid_large_pc_v1.0)). وله نسخة `pcd` تراعي التشكيل وسجلت **6.65٪ على EveryAyah** ([pcd card](https://huggingface.co/nvidia/stt_ar_fastconformer_hybrid_large_pcd_v1.0/blame/main/README.md)). أما Cohere Transcribe Arabic `CohereLabs/cohere-transcribe-arabic-07-2026` فبملياري معامل وترخيص Apache 2.0 ([Cohere docs](https://docs.cohere.com/docs/transcribe-arabic))، وحجمه قريب من Whisper large، فسرعته على المعالج تقاربه أو تقل عنه. ويلزم التنبه إلى أن اللوحة **غيّرت طريقة احتسابها في ٢٧ يوليو ٢٠٢٦ دون إعادة احتساب الصفوف القديمة**، فلا تُقارن الأرقام القديمة بالجديدة مباشرة ([arXiv 2611.19512](https://arxiv.org/pdf/2611.19512)).

ومع ذلك لا يُترك faster-whisper. فهو يعطي توقيت الكلمات، ويضم كاشف الصمت Silero VAD الذي يعالج مقطع ٣٠ ملّي ثانية في أقل من ملّي ثانية على نواة واحدة ([silero-vad](https://raw.githubusercontent.com/snakers4/silero-vad/v6.2.3/README.md)). والمقارنة المطلوبة تجريبية: تفريغ ٣٠–٦٠ دقيقة من دروس الموقع ومقارنة النتيجتين بتفريغ مرجعي مُراجَع، لأنه لا يوجد معيار عام يغطي أسماء الرواة ومصطلحات الدروس. ولفصل صوت الشيخ عن صوت السائل يتاح `pyannote/speaker-diarization-community-1`، ويصفه صانعوه بأنه أفضل كثيرًا من نسخة 3.1 ([HF](https://huggingface.co/pyannote/speaker-diarization-community-1)). لكنه يحتاج رمز وصول من Hugging Face لأنه مقيّد.

| النموذج | الترخيص | الحجم | النتيجة المنشورة | على المعالج | الحكم |
|---|---|---|---|---|---|
| faster-whisper large-v3 (قائم) | MIT | 1.55B | متوسط اللوحة ~36.9٪ | بطيء ومعروف | يبقى للتوقيت |
| NVIDIA FastConformer pc / pcd | لم يُتحقق منه | ~115M | WER 8.18–11.46٪؛ pcd 6.65٪ EveryAyah | مناسب جدًّا (تقدير) | **يُجرَّب أولًا** |
| Cohere Transcribe Arabic 07-2026 | Apache 2.0 | 2B | 25.87 متوسط اللوحة؛ 6.77 MGB-2 ([Abu-Dju](https://huggingface.co/Abu-Dju/whisper-large-v3-ar)) | ثقيل | يُجرَّب إن وُجد له محرك سريع على المعالج |
| `lemuralabs/lemura-arabic-asr-lite` | لم يُتحقق منه | 0.12B | 25.08 (تقرير ذاتي) | خفيف | يُفحص ترخيصه |
| Meta Omnilingual `facebook/omniASR-CTC-300M` | Apache 2.0 | ~325M، ذاكرة ~2 GiB ([Meta](https://ai.meta.com/blog/omnilingual-asr-advancing-automatic-speech-recognition/)) | لا رقم عربي | مناسب | أولوية منخفضة |
| Silero VAD | MIT أو CC-BY-NC (تعارض) | صغير | <1 ms لكل 30 ms | سريع جدًّا | قائم ضمن faster-whisper |

**التثبيت:** NeMo (`pip install nemo_toolkit[asr]`) أو تصدير ONNX، و`pip install omnilingual-asr`. وعند تدريب FastConformer على بيانات خاصة يجب تجنب تغيير المقطِّع (tokenizer)، لأن ذلك علّق الخطأ عند ١٠٠٪ في إحدى الحالات المبلّغ عنها ([NeMo #15778](https://github.com/NVIDIA-NeMo/Speech/issues/15778)).

## النماذج اللغوية الصغيرة: للتصنيف والاستخراج داخل النص، لا للفتوى

ما يتسع له الخادم هو نماذج 7–9B بتكميم Q4 (نحو ٥ GB)، وما دونها. وأرقام لوحة OALL المتاحة متضاربة بين المصادر والنسخ، فلا تصلح وحدها للحسم. وتصل عربية Qwen3 في الأحجام الصغيرة إلى أوائل الخمسينات تقريبًا، وهو دون النماذج العربية ([benchmarklist](https://benchmarklist.com/benchmarks/open_arabic_llm_leaderboard/)).

| النموذج | الترخيص | الحجم | النتيجة المنشورة | على المعالج | الحكم |
|---|---|---|---|---|---|
| `silma-ai/SILMA-Kashif-2B-Instruct-v1.0` | Gemma | Q4_K_M 1.71 GB ([mradermacher](https://huggingface.co/mradermacher/SILMA-Kashif-2B-Instruct-v1.0-GGUF/tree/main)) | مخصص للإجابة من النص؛ انخفاض 2.6٪ فقط بالتكميم ([HF](https://huggingface.co/silma-ai/SILMA-Kashif-2B-Instruct-v1.0)) | سريع نسبيًّا | **يُجرَّب** مدقِّقًا: «هل الجواب مسنود بالنص؟» |
| Qwen3-1.7B / 4B | Apache-2.0 | صغير | عربية أضعف | الأسرع | للتصنيف الكثيف |
| `humain-ai/ALLaM-7B-Instruct-preview` | Apache-2.0 في البيانات الوصفية، و«ترخيص بحثي» عند طرف ثالث | 7B | OALL 63.3–65.25 ([arXiv 2509.14008](https://arxiv.org/pdf/2509.14008)) | ~٢٧٠ مقطعًا في المهمة (تقدير) | يُجرَّب بعد قراءة ملف الترخيص |
| Fanar-1-9B-Instruct (QCRI) | يُرجَّح Gemma (يُتحقق) | 9B | ArabicMMLU 67.35 ([HF](https://huggingface.co/QCRI/Fanar-2-27B-Instruct)) | أبطأ من 7B | يُجرَّب للتلخيص |
| `silma-ai/SILMA-9B-Instruct-v1.0` | Gemma | Q4_K_M 5.37 GB | MMLU عربي 52.55 ([promptlayer](https://www.promptlayer.com/models/silma-9b-instruct-v10-gguf)) | أبطأ من 7B | بديل |
| Jais-2-8B | Apache-2.0، مقيّد الوصول | 8B | OALL2 ~72.4 (طرف ثالث) ([azrty](https://www.azrty.com/blog/best-arabic-llm-for-business-jais-2-falcon-or-gpt-5)) | مثل 7B | يحتاج رمز وصول |
| Falcon-H1-Arabic 3B/7B | ترخيص TII، والمصادر متضاربة | 3B/7B | ~71.7 لـ7B (طرف ثالث) | دعم llama.cpp غير مؤكد | ينتظر التحقق |
| Command R7B Arabic | **CC-BY-NC** | 7B | — | مثل 7B | **غير تجاري** |
| Fanar-2-27B / Qwen3-30B-A3B | Apache-2.0 | 27B / 30B | Fanar-2 ArabicMMLU 74.67 | لا يتسع له الخادم | يُترك |

وفي المحتوى الشرعي تحديدًا، تدل مهمة IslamicEval 2025 (كشف هلوسة النماذج في نصوص القرآن والحديث) على أن نموذجًا صغيرًا مدربًا بلغ **F1 87.10** ([BurhanAI](https://aclanthology.org/2025.arabicnlp-sharedtasks.69.pdf)). وتصدرت مسابقة QIAS أنظمةٌ تسترجع النصوص أولًا ثم تعتمد على نماذج كبيرة عبر الشبكة ([QIAS 2025](https://aclanthology.org/2025.arabicnlp-sharedtasks.117.pdf)). والنتيجة العملية للموقع أن النموذج المحلي لا يُسأل في الفقه والعقيدة من ذاكرته. يُعطى النص المصدر ويُطلب منه الاستخراج أو التصنيف، ويُتحقق من حرفية الاقتباس بمطابقة نصية في Python لا بالنموذج.

**التثبيت:** حزمة llama.cpp الجاهزة لـUbuntu (`llama-<tag>-bin-ubuntu-x64.tar.gz`) مع تثبيت رقم الإصدار، وتشغيل `llama-server` بأربعة خيوط ([simplified.guide](https://www.simplified.guide/llama-cpp/release-binary-install)). وتُخزَّن ملفات GGUF بـ`actions/cache` أو في R2، ويُضبط `HF_TOKEN` لتجنب حدود التنزيل المجهول ([HF rate limits](https://huggingface.co/docs/hub/rate-limits)). ولا يتسع القرص لأكثر من ملفين بحجم 7–9B في المهمة الواحدة.

## البحث الدلالي وإعادة الترتيب: إضافة إلى الفهرس الصرفي لا بديل عنه

لم يُعثر على أي معيار يقيس الاسترجاع في النصوص التراثية. ولهذا فالمسار الآمن بحث هجين يجمع الفهرس الصرفي القائم إلى فهرس دلالي (متجهات)، ويدمج النتائج بطريقة RRF. فالنماذج العامة لم تتدرب على صيغ الإسناد ومصطلحات الفقه. وفي معيار ArabicMTEB يتقدم Swan-Large (٦٢٫٤٥) على multilingual-e5-large (٦١٫٦٥)، لكنه بحجم ٧ مليارات معامل فلا يصلح لملايين المقاطع ([arXiv 2411.01192](https://arxiv.org/html/2411.01192v3)). أما النموذج الثابت `minishlab/potion-multilingual-128M` فسريع جدًّا: قاس فريق Qdrant **١١–١٥ ألف مستند في الثانية**، لكن جودته أدنى (متوسط MTEB 47.31) ([Qdrant](https://qdrant.tech/articles/embedding-at-the-speed-of-light/)، [HF](https://huggingface.co/minishlab/potion-multilingual-128M)). ويحل التكميم الثنائي مشكلة الحجم، فيقلص التخزين ٣٢ مرة ويحفظ **نحو ٩٦٪ من جودة الاسترجاع مع إعادة الترتيب** ([HF blog](https://huggingface.co/blog/embedding-quantization)). وبالحساب: خمسة ملايين مقطع بـ٢٥٦ بتًّا لكل منها تشغل نحو ١٦٠ MB، فتُقسَّم على ملفات أصغر من حد Cloudflare Pages (٢٥ MiB للملف).

| النموذج | الترخيص | الحجم | النتيجة المنشورة | على المعالج | الحكم |
|---|---|---|---|---|---|
| multilingual-e5-small/base (`Xenova/multilingual-e5-small`) | لم يُتحقق منه | صغير | قريب من e5-large في ArabicMTEB | جيد بـONNX int8 (تقدير) | **يُجرَّب أولًا** للفهرس الرئيس |
| BGE-M3 (`onnx-community/bge-m3-ONNX`) | لم يُتحقق منه | ~560M | ~857 ms للتضمين الواحد بـONNX ([Sophia-AI](https://huggingface.co/Sophia-AI/bge-m3-onnx)) | أبطأ ٥–١٠ مرات من small (تقدير) | للمجموعات المختارة |
| Qwen3-Embedding-0.6B | Apache-2.0 (لم يُتحقق) | 0.6B | MMTEB 64.33 ([arXiv 2506.05176](https://arxiv.org/pdf/2506.05176)) | أبطأ | للحديث والتفسير |
| potion-multilingual-128M | لم يُتحقق منه | ثابت | MTEB 47.31 | الأسرع | خط أساس للمكتبة كلها |
| GATE-AraBERT-v1 | لم يُتحقق منه | BERT-base | STS عربي 68.54 ([arXiv 2505.24581](https://arxiv.org/abs/2505.24581v1)) | جيد | لكشف التكرار لا للبحث |
| jina-embeddings-v3 | **CC-BY-NC** | — | — | — | غير تجاري |
| bge-reranker-v2-m3 | لم يُتحقق منه | 568M | رفع درجة RAG عربية من 70.99 إلى 74.15 ([arXiv 2506.06339](https://arxiv.org/pdf/2506.06339)) | ثوانٍ لكل ٥٠ زوجًا (تقدير) | **إعادة الترتيب الافتراضية**، مسبقًا لا لحظيًّا |
| `NAMAA-Space/Namaa-ARA-Reranker-V1` | لم يُتحقق منه | — | 0.934 مقابل 0.902 (تقرير ذاتي) ([HF](https://huggingface.co/NAMAA-Space/Namaa-ARA-Reranker-V1)) | مثل السابق | يُقارَن |
| Qwen3-Reranker-0.6B (GGUF) | لم يُتحقق منه | 0.6B | MIRACL 57.70 مقابل 69.32 لـbge ([Jina](https://jina.ai/news/jina-reranker-v3-0-6b-listwise-reranker-for-sota-multilingual-retrieval/)) | عبر llama-server | بعض نسخه تعطي درجات صفرية ([ggml-org](https://huggingface.co/ggml-org/Qwen3-Reranker-0.6B-Q8_0-GGUF)) |

والتقدير غير المقيس أن نموذجًا بحجم e5-small يعالج عشرات إلى مئات المقاطع في الثانية، وأن نموذجًا كبيرًا بنحو ٢٠ مقطعًا في الثانية يحتاج قرابة ٧٠ ساعة معالجة لخمسة ملايين مقطع. ولهذا يكون الترميز تدريجيًّا، كتابًا كتابًا، مع حفظ النتائج في R2. ولأن إعادة الترتيب بطيئة على دوال Cloudflare، فإما أن تُحسب مسبقًا («مقاطع ذات صلة»)، وإما أن يتولاها Gemini داخل المساعد.

**التثبيت:** `pip install sentence-transformers onnxruntime model2vec`، وفي المتصفح transformers.js لتضمين الاستعلام عند المستخدم.

## الصرف والإعراب والكيانات: أدوات ناضجة، والإعراب الآلي غائب

CAMeL Tools هي العدة الأكمل: محلل صرفي، ومُزيل لبس سريع (MLE) أو أدق مبني على CAMeLBERT، وتعرّف على الكيانات بنحو **83٪ F1 على ANERcorp**، وتعرّف على اللهجة في ٢٦ فئة ([LREC 2020](https://aclanthology.org/2020.lrec-1.868v2.pdf)، [arXiv 2302.03512](https://arxiv.org/pdf/2302.03512)). وأهم ما فيها للمكتبة النموذج التراثي `CAMeL-Lab/bert-base-arabic-camelbert-ca`، المدرّب على ٨٤٧ مليون كلمة من OpenITI. وقد وجدت ورقته أن **قرب نوع بيانات التدريب من نوع النص المستهدف أهم من حجمها** ([arXiv 2103.06678](https://arxiv.org/pdf/2103.06678)). وهو الأساس الطبيعي لتدريب نموذج يتعرف على الرواة.

| الأداة | الترخيص | الحجم | النتيجة المنشورة | على المعالج | الحكم |
|---|---|---|---|---|---|
| CAMeL Tools (MLE) | MIT (لم يُتحقق) | خفيف | NER ~83٪ F1 | يصلح لملايين الكلمات | **يُجرَّب أولًا** مكمّلًا للفهرس الصرفي |
| SinaTools / Alma (بيرزيت) | لم يُتحقق منه | — | تجذيع 87.82٪، أقسام الكلم 92.7٪ ([Alma](https://www.jarrar.info/publications/JAH24.pdf)) | سريع | بديل |
| Wojood (كيانات متداخلة) | لم يُتحقق منه | AraBERT | 89.42٪ F1، ٢١ نوعًا ([SinaTools](https://arxiv.org/pdf/2411.01523)) | جيد | للكيانات العامة |
| Farasa | قد يكون للبحث فقط (لم يُتحقق) | Java | تقطيع 98.76–98.94٪، أسرع ١٠ مرات ([LREC 2016](https://aclanthology.org/L16-1170/)) | الأسرع | يُفحص ترخيصه |
| Stanza (PADT) | حزم اللغة ODC-By | — | — | جيد | تحليل نحوي حديث |
| GlotLID | لم يُتحقق منه | fastText | يتفوق على CLD3 وNLLB-LID ([arXiv 2310.16248](https://arxiv.org/abs/2310.16248)) | سريع جدًّا | لتمييز العربية من الفارسية والأردية |
| MASAQ / Quranic Arabic Corpus | CC | بيانات | إعراب تقليدي للقرآن كله ([Mendeley](https://data.mendeley.com/datasets/9yvrzxktmr/3)) | — | بيانات لا نموذج |

**والإعراب:** لا يوجد نموذج إنتاجي يعرب النثر التراثي. الموجود بنوك شجرية قرآنية (MASAQ، QAC، EQTB). ونموذج يُدرَّب عليها سيعاني من الانتقال من نص القرآن إلى النثر. ولذلك يبقى الإعراب التوضيحي عبر خدمة التحرير القائمة بـGemini مع مراجعة الإدارة.

**التثبيت:** `pip install camel-tools` ثم تنزيل قواعد البيانات، و`pip install stanza`.

## الحديث والقرآن: بيانات كثيرة ونماذج جاهزة قليلة

لم يُعثر على نموذج جاهز للتنزيل يتعرف على الرواة. المتاح بيانات: AR-Sanad بنحو ٢٨٠ ألف إسناد اصطناعي و١٨٢٩٨ راويًا ([Information 13(2)](https://api.crossref.org/works/10.3390%2FINFO13020055))، وMIDS لصحيح مسلم بـ٧٧٤٨ حديثًا ([Mendeley](https://data.mendeley.com/datasets/gzprcr93zn/2))، وملفات `muhaddithat/isnad-datasets` للرواة وتراجمهم ([GitHub](https://github.com/muhaddithat/isnad-datasets)). وفي التخريج وكشف النقل بين الكتب تبقى أداة passim المعتمدة في مشروع KITAB أنجع وسيلة مفتوحة. وقد كشفت أن نحو **٢٠٪ من مدونة OpenITI منقول نصًّا** ([KITAB](https://kitab-project.org/methods/text-reuse)، [Belinkov et al.](https://ar5iv.arxiv.org/html/1809.03891)). لكنها لا ترى النقل بالمعنى، وهذا ما تُستعمل له المتجهات. وفي استرجاع مقاطع القرآن بلغ أفضل نظام في Qur'an QA 2023 **MAP@10 = 0.3128** ([arXiv 2508.06971](https://arxiv.org/html/2508.06971v2)). وهذا يدل على صعوبة المهمة حتى على الأنظمة المتخصصة.

وتحذير صريح: تبلغ نماذج تصنيف درجة الحديث (صحيح/ضعيف) دقة بين ٧٧ و٩٣٪، لكن على مجموعات صغيرة غير متماثلة لا تصح المقارنة بينها ([Tarmom et al.](https://eprints.whiterose.ac.uk/185583/)، [KFU](https://services.kfu.edu.sa/ScientificJournal/en/Home/ContentsDetails/28699)). فلا يجوز أن تُستعمل في الحكم على الأحاديث. وأقصى ما تصلح له أن تنبّه المراجع إلى مواضع تحتاج نظرًا.

| المسار | الوسيلة على المعالج | الحكم |
|---|---|---|
| التخريج النصي | passim أو مقارنة المقاطع المتداخلة (n-gram/MinHash) بعد التسوية ونزع الإسناد | **يُجرَّب**، وهو حتمي بلا نموذج |
| النقل بالمعنى | متجهات e5/BGE-M3، ثم تحقق Gemini من الأزواج المرشحة | بعد بناء الفهرس الدلالي |
| التعرف على الرواة | تدريب CAMeLBERT-CA على بيانات الإسناد وقوائم الرواة وأنماط «حدثنا/أخبرنا/عن» | مشروع لاحق |
| مشابهة تراثية | `SarahSav/arabert-openiti-911`، وفيه F1 80٪ مقابل 71.4٪ في اختبار واحد ([HF](https://huggingface.co/SarahSav/arabert-openiti-911)) | مقيّد وتحت التطوير |
| الحكم على الحديث آليًّا | — | **يُترك** |

## الترجمة: محلية للعناوين والفهارس، لا للنصوص الشرعية

في اختبار واحد نشره quickmt سجل `quickmt-ar-en` **44.11 BLEU**، مقابل 39.13 لـNLLB-600M و34.22 لـopus-mt-ar-en. ونموذج quickmt بصيغة CTranslate2 ومرخص بـCC-BY-4.0 ([quickmt](https://huggingface.co/quickmt/quickmt-ar-en/commit/a81dfb30ecb6f7309857c22c5679e92b6de045ea)). أما NLLB-200 فمرخص بـCC-BY-NC و«غير مُطلق للإنتاج» ([NLLB card](https://huggingface.co/Narsil/nllb/blob/refs%2Fpr%2F1/README.md?code=true)). ولم يقس أي مصدر جودة الترجمة على النص التراثي أو الديني. ولهذا يُقصر استعمالها على العناوين والفهارس والملخصات، ويوسم ما يُترجم آليًّا، وتُقدَّم الترجمات البشرية المعتمدة لمعاني القرآن والحديث.

| النموذج | الترخيص | الحجم | النتيجة المنشورة | على المعالج | الحكم |
|---|---|---|---|---|---|
| quickmt ar-en / en-ar | CC-BY-4.0 | صغير (CT2) | 44.11 BLEU | سريع | **يُجرَّب أولًا** |
| opus-mt-tc-big-ar-en (CT2) | لم يُتحقق منه | صغير | 34.22 BLEU في الاختبار نفسه | الأسرع (3.7 ث) | بديل |
| MADLAD-400-3B-MT ct2-int8 | Apache-2.0 ([google](https://huggingface.co/google/madlad400-3b-mt/raw/main/README.md)) | 3B | لا رقم عربي | أبطأ نحو ٥ مرات | احتياطي |
| NLLB-200 / SeamlessM4T | CC-BY-NC | — | 39.13 BLEU | — | غير تجاري |

**التثبيت:** `pip install ctranslate2` مع النموذج المحوَّل.

## ترتيب العمل المقترح

يبدأ العمل بمهمة القياس لساعة واحدة على `ubuntu-latest`. تقيس سرعة llama-bench لنموذجين (`-t 4 -p 512 -n 128`)، وتضمين عشرة آلاف مقطع بثلاثة نماذج، وتفريغ ساعة صوت بنموذجين، والتعرف على ٢٠ صفحة بثلاثة محركات، ونطق صفحتين. وبعدها تأتي التجارب حسب العائد. أعلاها البحث الهجين بـmultilingual-e5-small مكمّمًا تكميمًا ثنائيًّا مع bge-reranker-v2-m3 محسوبًا مسبقًا، لأنه يضيف قدرة غائبة اليوم بكلفة صغيرة. ثم CAMeL Tools لتقوية الفهرس الصرفي واستخراج الأعلام. ثم مقارنة FastConformer بـfaster-whisper على دروس الموقع. ثم Piper kareem بديلًا محليًّا لـedge-tts يُغني عن الخدمة الخارجية. ثم PP-OCRv6 قراءةً ثانية لا يُرسل إلى Gemini إلا مواضع خلافها مع QARI، وهذا يقلص استهلاك المفاتيح. وفي المرتبة الثانية تأتي SILMA-Kashif-2B مدققًا على إجابات المساعد، وSadeed في مواضع خلاف التشكيل، وHabibi وSILMA TTS للكتب الصوتية، وKraken للخطوط المتكررة، وquickmt للعناوين، والتخريج النصي بـn-gram.

ويُترك ما يلي: Fanar-2-27B وQwen3-30B-A3B وolmOCR 2 وSwan-Large لأن الخادم لا يتسع لها، والحكم الآلي على الأحاديث، وإعراب النثر بنموذج محلي. وما هو **غير تجاري** يُعزل ولا يدخل الإنتاج إلا بقرار صريح من الإدارة: Command R7B Arabic، وMMS-TTS-ara، وXTTS-v2 وFasih-TTS، ونسخ Habibi الموحدة والسعودية والإماراتية، وNLLB-200، وjina-embeddings-v3، والنماذج المشتقة من F5-TTS الأساسي.

## التراخيص: Apache وMIT أولًا، وما فيه «NC» يُعزل

أسلم التراخيص للموقع Apache-2.0 وMIT: CATT وPiper وHabibi-MSA وSILMA TTS وCohere Transcribe وOmnilingual وQwen3 وMADLAD، وCC-BY-4.0 لـquickmt مع شرط النسبة. وتراخيص Gemma (SILMA وكاشف، وFanar-1 على الأرجح) تجيز الاستعمال التجاري مع سياسة استعمال محظور. وفي بعضها تضارب يوجب قراءة ملف الترخيص نفسه قبل التبني. من ذلك ALLaM: Apache-2.0 في البيانات الوصفية، و«ترخيص بحثي» عند طرف ثالث ([HF](https://huggingface.co/humain-ai/ALLaM-7B-Instruct-preview/raw/main/README.md)، [lmmarketcap](https://lmmarketcap.com/reports/allam)). ومنها Falcon-H1-Arabic، وSilero VAD (MIT أم CC-BY-NC)، ومشتق KasbahTTS الذي يدّعي ترخيص MIT خلافًا لأصله ([HF](https://huggingface.co/MenaVoice/KasbahTTS-V0)). والنماذج المقيدة الوصول (Jais-2 وpyannote) تحتاج `HF_TOKEN` يُحفظ سرًّا في المستودع بعد قبول الشروط مرة واحدة. وأما «غير التجاري» (NC): فكون المكتبة مجانية لا تبيع شيئًا يقوّي حجة استعماله، لكن المسألة غير محسومة قانونًا، وشرط المشاركة بالمثل (SA) يفرض قيودًا على ما يُشتق منه. فالأحوط ألا يُبنى عليه خط إنتاجي. ولم يُتحقق من تراخيص كثير من النماذج في الجداول لتعذر فتح بطاقاتها، وهي مكتوبة فيها «لم يُتحقق منه».

## حدود هذا البحث

موقعا huggingface.co وarxiv.org كانا محجوبين عن جلسة البحث، ومعهما k2-fsa.github.io وcodesota.com. ولذلك جاءت أكثر الأرقام وبيانات التراخيص من ملخصات محركات البحث لتلك الصفحات، لا من الجداول نفسها. ويجب التحقق من كل رقم في بطاقة النموذج أو الورقة قبل الاستشهاد به في قرار. ومن أمثلة التضارب الذي يوجب الحذر: رقم Surya الشاذ في KITAB-Bench (495٪)، وتعارض رقمَي Arabic-Nougat، وتعارض أرقام OALL، وتغيير لوحة التفريغ الصوتي طريقة احتسابها في ٢٧ يوليو ٢٠٢٦. وكثير من النتائج تقارير ذاتية من صانعي النماذج. والأهم أنه **لا يوجد قياس سرعة واحد على خادم GitHub الفعلي** لأي نموذج في هذا التقرير. فكل أرقام «المقاطع في المهمة» و«الثواني للصفحة» حساب مستنتج من أجهزة أخرى، ولم يُعثر على أي معيار يقيس الأداء على الكتب التراثية الإسلامية تحديدًا سوى مجموعة QARI ذات المئتي صفحة. ولم يُتحقق أيضًا من حد التخزين المؤقت في GitHub Actions ولا من عدد المهام المتوازية المسموح به للمستودعات العامة. والخطوة التالية مهمة قياس لساعة واحدة على الخادم، ومعها مجموعة اختبار صغيرة من الموقع نفسه: صفحات مصححة، ودروس مفرَّغة، واستعلامات بحث بإجاباتها. فبها وحدها يُحسم الاختيار.

## الخاتمة

الدرس الأهم أن الذي يحدد ما يتسع له الخادم المجاني هو الوقت والقرص، أما الذاكرة فنادرًا ما تكون هي القيد. ولذلك فالنماذج النافعة للمكتبة هي الصغيرة المتخصصة، وكثير منها أدق في مهمته من النماذج الكبيرة العامة: مُفرِّغ بـ١١٥ مليون معامل يفوق Whisper في الفصحى، ومُشكِّل صغير يفوق GPT-4. ثم إن أقوى الأفكار هنا ليست نموذجًا بعينه بل طريقة عمل: قراءتان مستقلتان يُقارن بينهما ولا يُحال إلى Gemini إلا موضع خلافهما، وبحث يجمع الصرف إلى المعنى، وتحقق آلي حتمي من حرفية النقول. وهذه الطريقة تتفق مع منهج المراجعة البشرية القائم في الموقع، وتقلص الاعتماد على المفاتيح الخارجية دون أن تُنزل الثقة من مقام المراجع إلى مقام النموذج.


## التشغيل القياسي

سير العمل `local-bench.yml` (يدوي) يقيس المرشحين على خادم GitHub نفسه بكتب الموقع ودروسه: البحث بالمعنى وإعادة الترتيب (embed)، والكيانات والصرف (ner)، والتفريغ (asr)، والصوت المحلي (tts)، والقراءة الآلية (ocr). النتائج في `data/bench/local-bench.md`، والسكربت `tools/local-bench.py`. ولا يُعتمد نموذج إلا بعد مراجعتها.

## ما رُبط بالموقع

### ١. التفريغ الصوتي المزدوج المحلي (١٢ ديسمبر ٢٠٢٦)
- **النتيجة التي بُني عليها** (`data/bench/local-asr.json`): FastConformer أسرع من faster-whisper ثماني مرات (RTF 0.02 مقابل 0.17) بتوافق مقارب مع المرجع (0.607 مقابل 0.611).
- **موضعه:** في `tools/transcribe.py` المحرك المحلي هو آخر بديل بعد Gemini ثم Groq Whisper، وترتيبهما لم يتغير.
- **آلية العمل** (`TR_LOCAL=dual`، الافتراضي): يفرّغ faster-whisper النص الأساسي، ويفرّغ FastConformer كل نافذة من ٢٠ ثانية. النافذة التي تقل فيها نسبة التوافق بين المحركين عن ٠٫٤٥ تُحفظ بقراءتيها في `alt` داخل ملف عمل الدرس (`data/transcribe/_work/<id>.json`) للمراجعة، ويُوسم الجزء `whisper+fastconformer`.
- **أوضاع أخرى:** `TR_LOCAL=fc` يشغّل FastConformer وحده، وهو الأسرع، ويناسب طوابير الدروس الطويلة. و`TR_LOCAL=whisper` يرجع إلى السلوك السابق.
- **التثبيت:** تُثبَّت حزمة nemo عند الحاجة فقط، فلا يبطئ ذلك التشغيلات التي يتولاها Gemini. وإن تعذّر تثبيتها عمل faster-whisper وحده كما كان.
