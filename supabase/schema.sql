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
  created_at timestamptz not null default now()
);

alter table public.lists enable row level security;
alter table public.items enable row level security;

drop policy if exists "lists_select_own" on public.lists;
create policy "lists_select_own" on public.lists for select using (auth.uid() = user_id);

drop policy if exists "lists_insert_own" on public.lists;
create policy "lists_insert_own" on public.lists for insert
  with check (auth.uid() = user_id);

drop policy if exists "lists_update_own" on public.lists;
create policy "lists_update_own" on public.lists for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "lists_delete_own" on public.lists;
create policy "lists_delete_own" on public.lists for delete using (auth.uid() = user_id);

drop policy if exists "items_select_own" on public.items;
create policy "items_select_own" on public.items for select
  using (
    auth.uid() = user_id
    and exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid())
  );

drop policy if exists "items_insert_own" on public.items;
create policy "items_insert_own" on public.items for insert
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid())
  );

drop policy if exists "items_update_own" on public.items;
create policy "items_update_own" on public.items for update
  using (
    auth.uid() = user_id
    and exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid())
  )
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid())
  );

drop policy if exists "items_delete_own" on public.items;
create policy "items_delete_own" on public.items for delete
  using (
    auth.uid() = user_id
    and exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid())
  );

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.lists to authenticated;
grant select, insert, update, delete on public.items to authenticated;
