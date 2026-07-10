-- 기존 Auditaste Supabase 프로젝트에 닉네임 중복 방지를 추가합니다.
-- Supabase Dashboard > SQL Editor > New query에서 전체를 실행하세요.

update public.profiles
set display_name = regexp_replace(trim(display_name), '\s+', ' ', 'g')
where display_name <> regexp_replace(trim(display_name), '\s+', ' ', 'g');

-- 기존에 동일한 닉네임이 여러 개 있으면 아래 UNIQUE INDEX 단계에서 오류가 납니다.
-- 그 경우 Table Editor에서 중복 닉네임을 먼저 서로 다르게 바꾼 뒤 다시 실행하세요.
create unique index if not exists profiles_display_name_unique_idx
  on public.profiles (lower(trim(display_name)));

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
