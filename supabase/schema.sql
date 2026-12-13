-- Connectly initial database schema
-- Run this in Supabase SQL Editor. Row Level Security is enabled on every public table.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  full_name text not null default '',
  avatar_url text,
  bio text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 5000),
  image_url text,
  visibility text not null default 'public' check (visibility in ('public','private')),
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index if not exists posts_created_at_idx on public.posts(created_at desc);
create index if not exists posts_user_id_idx on public.posts(user_id);
create index if not exists comments_post_id_idx on public.comments(post_id);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;

drop policy if exists "Profiles are viewable by signed-in users" on public.;
drop policy if exists "Profiles are viewable by signed-in users" on public.profiles;
create policy "Profiles are viewable by signed-in users"
on public.profiles for select to authenticated using (true);
drop policy if exists "Users can create their own profile" on public.profiles;
drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile"
on public.profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Public posts are visible to signed-in users" on public.profiles;
drop policy if exists "Public posts are visible to signed-in users" on public.posts;
create policy "Public posts are visible to signed-in users"
on public.posts for select to authenticated using (visibility = 'public' or auth.uid() = user_id);
drop policy if exists "Users can create their own posts" on public.posts;
drop policy if exists "Users can create their own posts" on public.posts;
create policy "Users can create their own posts"
on public.posts for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own posts" on public.posts;
drop policy if exists "Users can update their own posts" on public.posts;
create policy "Users can update their own posts"
on public.posts for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own posts" on public.posts;
drop policy if exists "Users can delete their own posts" on public.posts;
create policy "Users can delete their own posts"
on public.posts for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "Comments on visible posts can be read" on public.posts;
drop policy if exists "Comments on visible posts can be read" on public.comments;
create policy "Comments on visible posts can be read"
on public.comments for select to authenticated using (
  exists (select 1 from public.posts p where p.id = post_id and (p.visibility = 'public' or p.user_id = auth.uid()))
);
drop policy if exists "Users can add comments as themselves" on public.comments;
drop policy if exists "Users can add comments as themselves" on public.comments;
create policy "Users can add comments as themselves"
on public.comments for insert to authenticated with check (
  auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id and (p.visibility = 'public' or p.user_id = auth.uid()))
);
drop policy if exists "Users can delete their own comments" on public.comments;
drop policy if exists "Users can delete their own comments" on public.comments;
create policy "Users can delete their own comments"
on public.comments for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "Likes on visible posts can be read" on public.comments;
drop policy if exists "Likes on visible posts can be read" on public.likes;
create policy "Likes on visible posts can be read"
on public.likes for select to authenticated using (
  exists (select 1 from public.posts p where p.id = post_id and (p.visibility = 'public' or p.user_id = auth.uid()))
);
drop policy if exists "Users can like as themselves" on public.likes;
drop policy if exists "Users can like as themselves" on public.likes;
create policy "Users can like as themselves"
on public.likes for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can remove their own likes" on public.likes;
drop policy if exists "Users can remove their own likes" on public.likes;
create policy "Users can remove their own likes"
on public.likes for delete to authenticated using (auth.uid() = user_id);

-- Create a profile automatically when a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();
