-- تراجع البند 81: إزالة حاوية صور الأعضاء وسياساتها (لا يمس عمود avatar_url الأصلي في member_pages)
drop policy if exists "avatars public read" on storage.objects;
drop policy if exists "avatars own insert" on storage.objects;
drop policy if exists "avatars own update" on storage.objects;
drop policy if exists "avatars own delete" on storage.objects;
delete from storage.buckets where id = 'avatars';
