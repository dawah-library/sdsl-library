# بدائل مجانية تكمل مفاتيح Gemini (بحث ١٢ ديسمبر ٢٠٢٦)

طلب المدير: «ابحث عن بدائل دقيقة وجيدة مجانية تساعد وتكمل أعمال مفاتيح جيميناي».

## ما يعمل الآن (بلا تغيير)
| المزوّد | السر | الاستعمال |
|---|---|---|
| Cloudflare Workers AI (gemma-4، qwen3.8، gpt-oss-120b، llama-3.3) | `CLOUDFLARE_AI_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` | المحرك الأول للموسوعات والشبهات و«البداية» والتشكيل |
| Groq (qwen3.8، gpt-oss-120b) | `GROQ_API_KEY` | المحرك الثاني، و«الناقد» حين يكتب Cloudflare المسودة |
| Mistral OCR | `MISTRAL_API_KEY` | فحص التحويل فقط |

## ما أُضيف إلى البوابة (`tools/aigw.py`) وينتظر مفاتيحه
كل مزوّد هنا لا يعمل إلا إذا وُجد سره في أسرار المستودع (GitHub Secrets)؛ ويأتي في ذيل المسارات بعد المجرَّب، فلا يتقدم إلا إذا اجتاز قياس `ai-bench.yml` (أو جُرّب أولًا بوضع الظل `AIGW_SHADOW`).

| المزوّد | السر | لماذا | تنبيه |
|---|---|---|---|
| **فنار** (QCRI، قطر) `api.fanar.qa` | `FANAR_API_KEY` | نموذج عربي أولًا (Fanar 2.0، مارس ٢٠٢٦)، أقرب النماذج المتاحة إلى العربية الفصحى والمحتوى الإسلامي | يحتاج طلب حساب API من موقع فنار؛ شروط المجانية لم تُنشر بوضوح |
| **Cohere** Command A | `COHERE_API_KEY` | عربية قوية ودقة في الالتزام بالمصادر | مفتاح التجربة: نحو ١٠٠٠ طلب شهريًّا و٢٠ في الدقيقة، «للتقييم» |
| **NVIDIA NIM** `build.nvidia.com` | `NVIDIA_API_KEY` | نماذج مفتوحة كبيرة (qwen3-235b وغيرها) بالبريد وحده | الحدود تتغير؛ تُراجع في صفحة المزوّد |
| **OpenRouter** (نماذج `:free`) | `OPENROUTER_API_KEY` | منفذ واحد لنماذج مجانية متجددة | ٥٠ طلبًا يوميًّا (١٠٠٠ بشحن ١٠ دولارات مرة)، وقائمة المجاني تتبدل؛ اسم النموذج في `AIGW_OR_MODEL` |

أسماء النماذج قابلة للتغيير بلا تعديل الشيفرة: `AIGW_CO_MODEL`، `AIGW_FANAR_MODEL`، `AIGW_NV_MODEL`، `AIGW_OR_MODEL`.

## الحالة في ١٩ ديسمبر ٢٠٢٦ (ق-٣٢)
- **OpenRouter:** مفتاحه موجود، لكن نموذجه السابق `qwen3-235b:free` كان يفشل في كل طلب (١٣٣٧ خطأ يوم ١٦ ديسمبر). صار له الآن ثلاثة نماذج بالترتيب، أولها `nemotron-3-ultra:free` الذي نجح في قياس ١٣ ديسمبر. والنموذج المرفوض (غير موجود أو بلا رصيد أو مفتاح مرفوض) يُغلق حتى منتصف الليل فلا يُهدر الوقت (`_dead` في tools/aigw.py).
- **فنار وCohere وNVIDIA:** الشيفرة جاهزة، ولم يُسجَّل لها طلب قط، فمفاتيحها غير مضافة. تعمل وحدها من أول تشغيلة بعد إضافة السر.
- **الأمان على الدقة:** هذه المحركات في ذيل المسارات بعد Cloudflare وGroq، ولا تتقدم إلا إذا اجتازت قياس `ai-bench.yml` بدرجة ٠٫٨ من Gemini. ولا تدخل التدقيق على المصورة ولا تأليف شرح السنة ولا المدقق، فهذه لـ Gemini وحده. وما تكتبه في مسارات «المجاني أولًا» يحكم Gemini على عينة منه، ويعود المسار إلى Gemini إذا نزل القبول عن ٨٥٪.

### فحص المفاتيح الفعلي (١٩ ديسمبر، free-keys-check.yml ← data/qa/free-keys.json)
أضاف المدير مفتاحي NVIDIA وCohere. وسؤال الفحص: معنى «الإحسان» في حديث جبريل.
- **Cohere:** أجاب `command-a-plus-05-2026` و`command-a-03-2025` إجابة صحيحة. والمفتاح التجريبي نحو ١٠٠٠ طلب شهريًّا، فهو في ذيل المسارات.
- **NVIDIA:** أجاب `nemotron-3-ultra-550b` إجابة صحيحة. واستُبعد `kimi-k3.1-pro` لأنه تجاوز المهلة، و`qwen4-35b` لأنه خلط حروفًا صينية بالعربية.
- **OpenRouter:** أجاب `nemotron-3-ultra:free` إجابة صحيحة. والنموذجان الآخران رفضا مؤقتًا بسبب الزحام (429).
- **فنار:** لم يُضف مفتاحه بعد.
- **قدرات متاحة بالمفتاحين لم تُستعمل بعد**، وتُعرض على المدير بعد قياسها:
  - قراءة الصور: Cohere `command-a-vision` و`aya-vision`، وNVIDIA `nemotron-3.5-super-vl`.
  - البحث بالمعنى وترتيب النتائج: Cohere `embed-v5.0` و`rerank-v5.0`.
  - تحويل الكلام إلى نص: Cohere `cohere-transcribe-2.0`.
  - البرمجة: Cohere `north-mini-code`، وNVIDIA `starcoder2`.
  - ولا يُستعمل أي نموذج موسيقى (`lyria`) ولا ما في معناه.

### خطوات المدير لإضافة المفاتيح (مرة واحدة)
| المزوّد | أين يُنشأ المفتاح | اسم السر في GitHub |
|---|---|---|
| فنار (قطر) | `api.fanar.qa` (طلب حساب API من موقع فنار) | `FANAR_API_KEY` |
| Cohere | `dashboard.cohere.com` ← API Keys (مفتاح التجربة المجاني) | `COHERE_API_KEY` |
| NVIDIA | `build.nvidia.com` ← Get API Key (بالبريد وحده) | `NVIDIA_API_KEY` |
| OpenRouter | موجود؛ ويزيد حده اليومي من ٥٠ إلى ١٠٠٠ طلب بشحن ١٠ دولارات مرة واحدة (اختياري) | `OPENROUTER_API_KEY` |

ثم في GitHub: المستودع ← Settings ← Secrets and variables ← Actions ← New repository secret، بالاسم المذكور. ولا يُلصق المفتاح في المحادثة ولا في ملف.

## ما لم يعد مجانيًّا (لا يُعتمد عليه)
- GitHub Models: أُوقف في ٣٠ يوليو ٢٠٢٦.
- Cerebras: لا طبقة مجانية دائمة منذ يوليو ٢٠٢٦ (تجربة مؤقتة).
- Mistral وHugging Face: تقارير بإيقاف واجهات الحسابات المجانية في نوفمبر ٢٠٢٦.

## «الناقد»: تقوية النماذج المجانية بالخبراء
`AIGW_CRITIC=1` (مفعّل في الشبهات و«البداية»): بعد أن يكتب مزوّد المسودة يراجعها مزوّد آخر بتعليمات «الناقد» للخبير نفسه (قائمة فحصه والهوية المنهجية: `experts.critic` المطابقة لـ `lib/experts.js`)، ويعيدها مصححة بالصيغة نفسها، وتُسجَّل ملاحظاته في تنبيهات المسودة. ثم تسري بوابات التحقق الآلي (الاقتباس الحرفي والعزو والآيات) كما هي، ثم اعتماد الإدارة.

## خطوة المدير
لتفعيل أي مزوّد: أنشئ حسابًا مجانيًّا عنده، وأضف مفتاحه في GitHub ← Settings ← Secrets and variables ← Actions باسم السر المذكور. لا يُلصق المفتاح في المحادثة ولا في ملف.

المصادر: [OpenRouter: Free LLM APIs compared](https://openrouter.ai/blog/tutorials/free-llm-apis-compared/)، [Free LLM API Limits (Nov 2026)](https://plugsky.com/free-llm-api)، [klymentiev: tested nightly](https://klymentiev.com/blog/free-llm-api)، [Fanar 2.0 (QCRI)](https://qcai.qcri.org/?p=5258)، [Fanar GenAI Platform](https://qcai.qcri.org/research/fanar-genai-platform)، [Free LLM API Hub (Dec 2026)](https://freellmapihub.com/guides/free-llm-api-without-credit-card).


> بحث مكمّل (١٢ ديسمبر ٢٠٢٦): النماذج المفتوحة العاملة على خوادم GitHub بلا مفاتيح — docs/local-models-research.md
