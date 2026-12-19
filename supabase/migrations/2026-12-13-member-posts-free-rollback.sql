-- تراجع عن 2026-12-13-member-posts-free.sql (يفشل إن وُجدت منشورات حرة؛ احذفها أو أبقِ الترحيل)
alter table public.member_posts drop constraint if exists member_posts_has_content;
alter table public.member_posts drop constraint if exists member_posts_quote_check;
alter table public.member_posts add constraint member_posts_quote_check check (jsonb_typeof(quote) = 'object' and length(quote::text) <= 6000 and quote ? 'b' and quote ? 't');
alter table public.member_posts alter column quote set not null;
alter table public.member_posts add constraint member_posts_body_check1 check (body = '');
