-- Tightening only, no data change: remove TRUNCATE (and the rarely needed TRIGGER, REFERENCES) from the public roles on public tables,
-- and from default privileges for new tables. RLS does not protect against TRUNCATE, so this closes a real hole. Safe to re-run.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, trigger, references on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke truncate, trigger, references on tables from anon, authenticated;
