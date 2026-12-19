-- إصلاح: نشر حسابات المشايخ والأعضاء المميزين نصًّا حرًّا في مجتمع المكتبة (api/mpost.js، free=1)
-- الجدول الحي يشترط body = '' وquote غير فارغ، فيرفض المنشور الحر. هذا الترحيل يسمح بأحدهما: مختارة (quote) أو نص حر (body).
-- لا يمس الصلاحيات: لا سياسة إدراج للأعضاء، والكتابة من الخادم وحده بمفتاح الخدمة. آمن للتكرار.
alter table public.member_posts drop constraint if exists member_posts_body_check1;
alter table public.member_posts alter column quote drop not null;
alter table public.member_posts drop constraint if exists member_posts_quote_check;
alter table public.member_posts add constraint member_posts_quote_check check (quote is null or (jsonb_typeof(quote) = 'object' and length(quote::text) <= 6000 and quote ? 'b' and quote ? 't'));
alter table public.member_posts drop constraint if exists member_posts_has_content;
alter table public.member_posts add constraint member_posts_has_content check (quote is not null or length(body) >= 10);
