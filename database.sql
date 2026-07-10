-- Auditaste 다중 사용자 데이터베이스
-- Supabase Dashboard > SQL Editor에서 전체를 한 번 실행하세요.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.album_ratings (
  user_id uuid not null references public.profiles(id) on delete cascade,
  album_id text not null,
  score numeric(2,1) not null check (score >= 0.5 and score <= 5.0),
  album jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, album_id)
);

create table if not exists public.track_ratings (
  user_id uuid not null references public.profiles(id) on delete cascade,
  track_id text not null,
  score numeric(2,1) not null check (score >= 1.0 and score <= 5.0),
  track jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, track_id)
);

create table if not exists public.watchlist (
  user_id uuid not null references public.profiles(id) on delete cascade,
  album_id text not null,
  album jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, album_id)
);

create table if not exists public.reviews (
  user_id uuid not null references public.profiles(id) on delete cascade,
  album_id text not null,
  body text not null check (char_length(body) between 1 and 1500),
  album jsonb not null,
  score numeric(2,1) check (score is null or (score >= 0.5 and score <= 5.0)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, album_id)
);

create index if not exists album_ratings_user_id_idx
  on public.album_ratings(user_id);
create index if not exists track_ratings_user_id_idx
  on public.track_ratings(user_id);
create index if not exists watchlist_user_id_idx
  on public.watchlist(user_id);
create index if not exists reviews_user_id_idx
  on public.reviews(user_id);
create index if not exists reviews_album_id_idx
  on public.reviews(album_id);
create index if not exists reviews_updated_at_idx
  on public.reviews(updated_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(regexp_replace(trim(new.raw_user_meta_data ->> 'display_name'), '\s+', ' ', 'g'), ''),
      split_part(new.email, '@', 1),
      '사용자'
    )
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, display_name)
select
  id,
  coalesce(
    nullif(regexp_replace(trim(raw_user_meta_data ->> 'display_name'), '\s+', ' ', 'g'), ''),
    split_part(email, '@', 1),
    '사용자'
  )
from auth.users
on conflict (id) do nothing;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists album_ratings_set_updated_at on public.album_ratings;
create trigger album_ratings_set_updated_at
  before update on public.album_ratings
  for each row execute function public.set_updated_at();

drop trigger if exists track_ratings_set_updated_at on public.track_ratings;
create trigger track_ratings_set_updated_at
  before update on public.track_ratings
  for each row execute function public.set_updated_at();

drop trigger if exists reviews_set_updated_at on public.reviews;
create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.album_ratings enable row level security;
alter table public.track_ratings enable row level security;
alter table public.watchlist enable row level security;
alter table public.reviews enable row level security;

-- 프로필은 공개 조회, 본인만 수정
drop policy if exists "profiles_public_read" on public.profiles;
create policy "profiles_public_read"
  on public.profiles for select
  to anon, authenticated
  using (true);

drop policy if exists "profiles_owner_update" on public.profiles;
create policy "profiles_owner_update"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 앨범 평점은 본인만 조회·변경
drop policy if exists "album_ratings_owner_select" on public.album_ratings;
create policy "album_ratings_owner_select"
  on public.album_ratings for select
  to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "album_ratings_owner_insert" on public.album_ratings;
create policy "album_ratings_owner_insert"
  on public.album_ratings for insert
  to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "album_ratings_owner_update" on public.album_ratings;
create policy "album_ratings_owner_update"
  on public.album_ratings for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "album_ratings_owner_delete" on public.album_ratings;
create policy "album_ratings_owner_delete"
  on public.album_ratings for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 곡 평점은 본인만 조회·변경
drop policy if exists "track_ratings_owner_select" on public.track_ratings;
create policy "track_ratings_owner_select"
  on public.track_ratings for select
  to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "track_ratings_owner_insert" on public.track_ratings;
create policy "track_ratings_owner_insert"
  on public.track_ratings for insert
  to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "track_ratings_owner_update" on public.track_ratings;
create policy "track_ratings_owner_update"
  on public.track_ratings for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "track_ratings_owner_delete" on public.track_ratings;
create policy "track_ratings_owner_delete"
  on public.track_ratings for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 보관함은 본인만 조회·변경
drop policy if exists "watchlist_owner_select" on public.watchlist;
create policy "watchlist_owner_select"
  on public.watchlist for select
  to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "watchlist_owner_insert" on public.watchlist;
create policy "watchlist_owner_insert"
  on public.watchlist for insert
  to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "watchlist_owner_update" on public.watchlist;
create policy "watchlist_owner_update"
  on public.watchlist for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "watchlist_owner_delete" on public.watchlist;
create policy "watchlist_owner_delete"
  on public.watchlist for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 리뷰는 모두가 읽고, 작성자만 작성·수정·삭제
drop policy if exists "reviews_public_read" on public.reviews;
create policy "reviews_public_read"
  on public.reviews for select
  to anon, authenticated
  using (true);
drop policy if exists "reviews_owner_insert" on public.reviews;
create policy "reviews_owner_insert"
  on public.reviews for insert
  to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "reviews_owner_update" on public.reviews;
create policy "reviews_owner_update"
  on public.reviews for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "reviews_owner_delete" on public.reviews;
create policy "reviews_owner_delete"
  on public.reviews for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Data API 권한. RLS 정책이 실제 접근 범위를 제한합니다.
grant usage on schema public to anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant update on public.profiles to authenticated;
grant select, insert, update, delete on public.album_ratings to authenticated;
grant select, insert, update, delete on public.track_ratings to authenticated;
grant select, insert, update, delete on public.watchlist to authenticated;
grant select on public.reviews to anon, authenticated;
grant insert, update, delete on public.reviews to authenticated;


-- 닉네임은 앞뒤 공백과 대소문자를 무시하고 중복을 허용하지 않습니다.
create unique index if not exists profiles_display_name_unique_idx
  on public.profiles (lower(trim(display_name)));

-- 회원가입 전에 브라우저에서 호출하는 닉네임 중복 확인 함수입니다.
create or replace function public.is_display_name_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    char_length(trim(candidate)) between 1 and 30
    and not exists (
      select 1
      from public.profiles
      where lower(trim(display_name)) = lower(trim(candidate))
    );
$$;

revoke all on function public.is_display_name_available(text) from public;
grant execute on function public.is_display_name_available(text)
  to anon, authenticated;
