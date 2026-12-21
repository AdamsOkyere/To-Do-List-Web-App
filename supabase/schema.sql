create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "profiles_read_authenticated" on public.profiles;
create policy "profiles_read_authenticated" on public.profiles for select
  to authenticated using (true);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email) values (new.id, coalesce(new.email, ''))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert or update of email on auth.users
for each row execute function public.handle_new_user();
insert into public.profiles(id,email)
select id, coalesce(email,'') from auth.users
on conflict (id) do update set email=excluded.email;

create table if not exists public.lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text text not null check (length(btrim(text)) > 0),
  done boolean not null default false,
  due_at timestamptz,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.items add column if not exists due_at timestamptz;
alter table public.items add column if not exists position integer not null default 0;

create table if not exists public.list_members (
  list_id uuid not null references public.lists(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(list_id,user_id)
);

create or replace function public.can_access_list(p_list_id uuid)
returns boolean language sql security definer stable set search_path=public as $$
  select exists (
    select 1 from public.lists l where l.id=p_list_id and l.user_id=auth.uid()
  ) or exists (
    select 1 from public.list_members m where m.list_id=p_list_id and m.user_id=auth.uid()
  );
$$;

create or replace function public.share_list_by_email(p_list_id uuid,p_email text)
returns void language plpgsql security definer set search_path=public as $$
declare target_id uuid;
begin
  if not exists(select 1 from public.lists where id=p_list_id and user_id=auth.uid()) then
    raise exception 'Only the list owner can share it';
  end if;
  select id into target_id from public.profiles where lower(email)=lower(btrim(p_email)) limit 1;
  if target_id is null then raise exception 'User account not found'; end if;
  if target_id=auth.uid() then raise exception 'Cannot share with yourself'; end if;
  insert into public.list_members(list_id,user_id) values(p_list_id,target_id)
  on conflict do nothing;
end;
$$;

alter table public.lists enable row level security;
alter table public.items enable row level security;
alter table public.list_members enable row level security;

drop policy if exists "lists_select_own" on public.lists;
drop policy if exists "lists_insert_own" on public.lists;
drop policy if exists "lists_update_own" on public.lists;
drop policy if exists "lists_delete_own" on public.lists;
drop policy if exists "items_select_own" on public.items;
drop policy if exists "items_insert_own" on public.items;
drop policy if exists "items_update_own" on public.items;
drop policy if exists "items_delete_own" on public.items;

drop policy if exists "lists_select" on public.lists;
create policy "lists_select" on public.lists for select using (public.can_access_list(id));
drop policy if exists "lists_insert" on public.lists;
create policy "lists_insert" on public.lists for insert with check (auth.uid()=user_id);
drop policy if exists "lists_update" on public.lists;
create policy "lists_update" on public.lists for update using (public.can_access_list(id))
  with check (public.can_access_list(id));
drop policy if exists "lists_delete" on public.lists;
create policy "lists_delete" on public.lists for delete using (auth.uid()=user_id);

drop policy if exists "items_all" on public.items;
create policy "items_all" on public.items for all using (public.can_access_list(list_id))
  with check (public.can_access_list(list_id));

drop policy if exists "members_owner_read" on public.list_members;
create policy "members_owner_read" on public.list_members for select using (
  user_id=auth.uid() or exists(select 1 from public.lists l where l.id=list_id and l.user_id=auth.uid())
);
drop policy if exists "members_owner_insert" on public.list_members;
create policy "members_owner_insert" on public.list_members for insert
  with check (exists(select 1 from public.lists l where l.id=list_id and l.user_id=auth.uid()));
drop policy if exists "members_owner_delete" on public.list_members;
create policy "members_owner_delete" on public.list_members for delete
  using (exists(select 1 from public.lists l where l.id=list_id and l.user_id=auth.uid()));

grant usage on schema public to anon,authenticated;
grant select,insert,update,delete on public.lists,public.items,public.list_members to authenticated;
grant select on public.profiles to authenticated;
grant execute on function public.share_list_by_email(uuid,text) to authenticated;
