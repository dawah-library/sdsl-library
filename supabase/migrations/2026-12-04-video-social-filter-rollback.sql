drop trigger if exists video_comment_filter on public.video_comments;
drop function if exists public.video_comment_filter();
drop function if exists public.video_norm(text);
drop table if exists public.video_blocked_terms;
