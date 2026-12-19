drop trigger if exists video_report_autohide on public.video_reports;
drop function if exists public.video_report_autohide();
drop table if exists public.video_reports, public.video_comments, public.video_saves, public.video_reactions cascade;
drop view if exists public.video_reaction_counts;
alter table public.profiles drop column if exists child_under12;
