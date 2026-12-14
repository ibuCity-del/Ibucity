-- Connectly Stories: run this in Supabase SQL Editor.
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_url text not null,
  media_type text not null check (media_type in ('image','video')),
  caption text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);
create index if not exists stories_active_created_idx on public.stories (expires_at, created_at desc);
alter table public.stories enable row level security;
drop policy if exists "Signed-in users can view active stories" on public.stories;
create policy "Signed-in users can view active stories" on public.stories for select to authenticated using (expires_at > now());
drop policy if exists "Users can create their own stories" on public.stories;
create policy "Users can create their own stories" on public.stories for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own stories" on public.stories;
create policy "Users can delete their own stories" on public.stories for delete to authenticated using (auth.uid() = user_id);

create table if not exists public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);
alter table public.story_views enable row level security;
drop policy if exists "Viewers can record their own story views" on public.story_views;
create policy "Viewers can record their own story views" on public.story_views for insert to authenticated with check (auth.uid() = viewer_id);
drop policy if exists "Viewers can update their own story views" on public.story_views;
create policy "Viewers can update their own story views" on public.story_views for update to authenticated using (auth.uid() = viewer_id) with check (auth.uid() = viewer_id);
drop policy if exists "Story owners can see views" on public.story_views;
create policy "Story owners can see views" on public.story_views for select to authenticated using (exists (select 1 from public.stories s where s.id = story_id and s.user_id = auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stories','stories',true,26214400,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=true,file_size_limit=26214400,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Signed-in users can upload their own stories" on storage.objects;
create policy "Signed-in users can upload their own stories" on storage.objects for insert to authenticated with check (bucket_id='stories' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Users can delete their own story files" on storage.objects;
create policy "Users can delete their own story files" on storage.objects for delete to authenticated using (bucket_id='stories' and (storage.foldername(name))[1]=auth.uid()::text);
