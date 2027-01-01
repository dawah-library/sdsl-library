-- مشاركة إجابات المساعد العلمي (ق-٩١): السؤال والجواب اللذان اختار العضو نشرهما برابط /ask/s/<id>.
-- يكتب فيه ويقرأ منه الخادم وحده (api/askshare بمفتاح الخدمة)؛ RLS بلا سياسات = مغلق على العموم. إضافة فقط، وآمن لإعادة التشغيل.
-- uid لا يخرج إلى المتصفح أبدًا: يُستعمل ليلغي العضو رابطه. التراجع: 2027-01-01-ask-share-down.sql
create table if not exists public.ask_share (
  id text primary key check (id ~ '^[a-z0-9]{12}$'),   -- من بصمة السؤال والجواب: فمشاركة الجواب نفسه مرتين رابط واحد
  at timestamptz not null default now(),
  uid uuid references auth.users(id) on delete set null,
  q text not null check (length(q) <= 3000),
  a text not null check (length(a) <= 80000),
  mode text,
  refs text[] not null default '{}',
  nosrc boolean not null default false,                 -- لم يجد المساعد في المكتبة ما يوثقه
  badq boolean not null default false,                  -- فيه نقل لم يطابق نصه
  hid boolean not null default false                    -- حجبته الإدارة
);
create index if not exists ask_share_at on public.ask_share (at);
create index if not exists ask_share_uid on public.ask_share (uid);
alter table public.ask_share enable row level security;
revoke all on public.ask_share from anon, authenticated;
