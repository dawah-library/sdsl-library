-- حسابات الأبناء في «الطلائع» (طلب المدير، ٢٨ نوفمبر ٢٠٢٦): يسجّل العضو (الوالد) عددًا من أبنائه وبناته، لكل منهم ملفه ومرحلته وتقدمه،
-- محفوظة في حسابه فيتابعها من أي جهاز، وتصله تنبيهات المتابعة (انقطاع عن الدراسة، وتقرير أسبوعي) من api/remind.js. آمن للتكرار.
create table if not exists public.tala_kids (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kid_id text not null,
  name text not null, g text check (g in ('b','g')), age int check (age between 3 and 25), track text, av text,
  prog jsonb not null default '{}',                 -- تقدم الطفل كما في جهاز الأسرة (القراءات والدروس والأنشطة والتأملات)
  lessons int not null default 0, mins int not null default 0,
  last_at timestamptz,                              -- آخر نشاط دراسي
  remind boolean not null default true, remind_days int not null default 3 check (remind_days between 1 and 14),
  last_sent date, week_sent date, wk_base int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (user_id, kid_id)
);
alter table public.tala_kids enable row level security;
drop policy if exists "tala kids own" on public.tala_kids;
create policy "tala kids own" on public.tala_kids for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
