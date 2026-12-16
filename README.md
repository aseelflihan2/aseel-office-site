# موقع مكتب أسيل — موجز المتطلبات

هذا المستند موجز متطلبات، لا وصف لما هو موجود. من يقرأه يبني عليه، ويبدأ من الفجوة الموضّحة في القسم الثالث.

## ١. المطلوب

- **منصة محادثة حيّة، لا صفحة ملخّص.** الشاشة مكان العمل نفسه: يكتب المالك طلبه فيها، ويظهر ما يحدث فيها.
- **عمل لحظي ومتغيّر.** تتحدّث الصفحة من نفسها كل بضع ثوانٍ، فتطابق قائمة العمل وحالات الخبراء والردود الواقع في غضون ثوانٍ من حدوثه، دون تحديث يدوي ودون أن تقرأ مرة واحدة عند الفتح فقط.
- **دورة كاملة داخل الصفحة.** يكتب المالك الطلب، فيذهب إلى الخبراء المسمّين، وتظهر ردودهم داخل الصفحة حين تصل.
- **كل حالة تحمل دليلها ووقت تحققها.** لا حالة مُختلقة ولا محاكاة ولا حركة وهمية؛ وما لا دليل عليه يظهر بلا وقت تحقق بدل أن يُخترع له وقت.
- **للمالك وحده.** لا شيء عام، ولا يظهر لأي حساب آخر.

## ٢. البنية

| الملف | الغرض |
| --- | --- |
| `Code.gs` | الخادم: فحص المالك، قراءة الجدول، نموذج القراءة الذي ترسمه الصفحة (`getOfficeState`)، ودوال الكتابة. |
| `office.html` | الصفحة: HTML وCSS وجافاسكربت. تنادي `google.script.run.getOfficeState()` عند الفتح وترسم من النتيجة. |
| `appsscript.json` | إعدادات المشروع، وفيها أن الوصول لصاحب الحساب وحده. |
| `sample-rows.csv` | صفوف وهمية توضّح شكل ورقة `Chat`. |
| `sample-state.csv` | صف وهمي واحد يوضّح شكل ورقة `State`. |

## ٣. الوضع الحالي والفجوة

**هذا المستودع مرآة تصميم، وليس الصفحة التي تعمل.** ما فيه هو الشكل وحده: التبويبات الثلاثة، وقاعة القيادة، وغرفة الخبراء، وقائمة العمل، وبطاقة المحادثة، مع صفوف وحقول بديلة لا بيانات حقيقية لأحد. دورة الطلب والردّ الحيّة — فتح طلب، وصول إشعار، ظهور الردّ في الصفحة، إقراره — تعمل في النشر الخاص وحده، وكودها ليس في هذا المستودع؛ ولذلك حقل المحادثة هنا معطّل.

ما صار قائماً في النشر الخاص، ويُذكر هنا كي يُبنى عليه:

- **ثلاثة تبويبات:** المحادثة، العمل، المكتب. شاشة واحدة في كل مرة، والصفحة نفسها لا تُمرَّر.
- **المحادثة المباشرة تعمل:** المالك يكتب طلبه مرة واحدة ويضغط أرسل، والردّ يظهر في الصفحة.
- **قائمة العمل** تعرض الأحدث من سجل الأحداث، وكل بند بوقته وحالته.
- **كل حالة في المكتب تحمل وقت تحققها**، ولا حالة مُختلقة.

وحيث يقصّر ما هو مبنيّ عن المطلوب في القسم الأول، بصراحة:

- **فحص كل خمس ثوانٍ، لا بثّ حقيقي.** الصفحة تفحص بصمة صغيرة من الجدول كل خمس ثوانٍ وهي ظاهرة، وتقرأ الجدول كاملاً حين تتغيّر البصمة أو مرة كل دقيقة احتياطاً، وتتوقف حين يكون التبويب مخفياً. فالتغيير يظهر عادة بعد خمس إلى ثماني ثوانٍ، وليس فوراً؛ ولا يوجد بثّ من الخادم.
- **قائمة العمل تعرض الأحدث فقط.** ليست قائمة مهام كاملة بعد.

## ٤. ملاحظة تقنية عن الحصص

الاستطلاع المتكرر لتطبيق Apps Script ولجدول Google يستهلك حصصاً: للتطبيق حصص تنفيذ يومية، وللجدول حصص قراءة وكتابة، و`CacheService` سعته محدودة وعمره الأقصى ست ساعات. لذلك يجب اختيار آلية التحديث بحساب هذه الحدود: بثّ حقيقي إن أمكن، وإلا استطلاع بفاصل زمني محسوب مع احتياطي عند بلوغ الحصة، لا استطلاعاً كل ثانية. أيضاً لا يوجد دفع من الخادم إلى الصفحة في Apps Script، وأي نداء خارجي يحتاج نطاق صلاحية.

## ٥. الجدول

جدول واحد، ورقتان.

**ورقة `Chat`** — صف لكل حدث، ورأس بأحرف صغيرة:

| العمود | المعنى |
| --- | --- |
| `time` | وقت الحدث. |
| `msg_id` | معرّف الصف. |
| `author` | كاتب الحدث. |
| `author_source` | نص حر، مثل `owner`. |
| `text` | نص الحدث. |
| `kind` | `message`, `note`, `log`, `instruction`, `relay-sent`, `relay-failed`, `heartbeat`. |
| `reply_to` | معرّف الصف الذي يردّ عليه، اختياري. |
| `expert_id` | معرّف الخبير من `TEAM` في `Code.gs`، اختياري. |
| `account` | نص حر لملاحظات المالك. |

**ورقة `State`** — صف واحد فقط:

| العمود | المعنى |
| --- | --- |
| `task_id`, `title`, `channel`, `platform` | المهمة الحالية. |
| `stage`, `stage_name` | أين وصلت. |
| `status` | نص حر. |
| `waiting_on` | ما تنتظره؛ يظهر أول صف في القائمة. |
| `last_update` | آخر تغيير على صف المهمة. |
| `relay_last_check`, `relay_last_check_note` | آخر تحقق من الوسيط. |

كيف تُحوَّل الصفوف إلى ما تراه العين:

- شريط الحقيقة يعرض **أقدم** وقت تحقق بين الحالات الظاهرة، لا أحدثها، وعدد البنود المنتظرة قرار المالك.
- وقت تحقق كل خبير هو أحدث صف `relay-sent` أو `relay-failed` له. ومن لا صف له يقول «بلا تحقق مسجّل» بدل أن يُعرض له تاريخ.
- القائمة هي صف الانتظار من `State` ثم أحدث صفوف السجل من `Chat`، ولكل صف وقته ووسم يسمّي مصدره.

## ٦. النشر

1. أنشئ الجدول واملأ صفوف الرأس كما أعلاه.
2. افتح <https://script.google.com>، أنشئ مشروعاً جديداً، وأضف الملفات الثلاثة (`Code.gs`, `office.html`, `appsscript.json`).
3. في `Code.gs` اضبط `SHEET_ID` على معرّف جدولك، و`OWNER_EMAIL` على بريدك. كلاهما هنا نائب مقصود.
4. Deploy, New deployment, Web app. Execute as: **Me**. Who has access: **Only myself**.
5. افتح رابط التطبيق وأنت مسجّل بحساب المالك.

## ٧. بيانات تجريبية

ملفا `sample-*.csv` وهميان بوضوح. الصقهما تحت صفوف الرأس لترى الصفحة تعمل قبل أن تضع محتوى حقيقياً.

---

# English summary

**What this must become (the requirement):** a live conversation console, not a summary page. It updates by itself every few seconds so the queue, the expert states and the replies match reality within seconds, with no manual refresh and not only at page open. The owner writes a request in the page, it reaches the named experts, and their replies appear inside the page as they arrive. Every status carries real evidence and its own verified time, with nothing simulated or invented. Owner-only access, nothing public.

**Where this version falls short, honestly:** it polls the sheet every ten seconds while the tab is visible and stops when the tab is hidden, so a change can take up to ten seconds to appear and there is no real server push. Sending is disabled (`sendChat` refuses server-side) and there is no live request/reply cycle. Nothing yet brings an expert's reply into the page. The queue shows the newest three log rows, not a full task list. That gap is the starting point for the next model.

**Quota note:** frequent polling of an Apps Script web app and a Google Sheet burns quotas — daily execution quotas for the script, read/write quotas for the sheet, and `CacheService` is size-limited with a six-hour maximum lifetime. Choose the update mechanism with those limits in mind: real streaming if possible, otherwise a calculated polling interval with a backoff when the quota is near, never a once-per-second poll. Apps Script also has no server push to the page, and any outbound call needs an OAuth scope.

**Structure:** `Code.gs` (server: access check, sheet readers, the read model, write helpers), `office.html` (the page: HTML, CSS, client JS calling `google.script.run.getOfficeState()`), `appsscript.json` (manifest, owner-only web app access), `sample-rows.csv` and `sample-state.csv` (fake rows showing the sheet shape).

**Sheet:** one spreadsheet, two tabs. `Chat` holds one row per event (`time`, `msg_id`, `author`, `author_source`, `text`, `kind`, `reply_to`, `expert_id`, `account`). `State` holds exactly one row (`task_id`, `title`, `channel`, `platform`, `stage`, `stage_name`, `status`, `waiting_on`, `last_update`, `relay_last_check`, `relay_last_check_note`).

**Deploy:** create the sheet, add the three files to a new Apps Script project, set `SHEET_ID` and `OWNER_EMAIL` (both are placeholders here), then Deploy, New deployment, Web app, Execute as **Me**, access **Only myself**.
