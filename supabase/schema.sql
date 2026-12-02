-- かんたん家計簿：Supabaseデータベース設定
-- Supabase Dashboard > SQL Editor で、このファイル全体を実行してください。

create table if not exists public.expenses (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  date date not null,
  category text not null check (category in ('食費', '日用品', '娯楽・交際費')),
  amount integer not null check (amount > 0),
  memo text not null default '',
  created bigint not null,
  primary key (user_id, id)
);

create index if not exists expenses_user_date_idx
  on public.expenses (user_id, date desc);

alter table public.expenses enable row level security;

drop policy if exists "Users can read their own expenses" on public.expenses;
create policy "Users can read their own expenses"
  on public.expenses for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own expenses" on public.expenses;
create policy "Users can insert their own expenses"
  on public.expenses for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own expenses" on public.expenses;
create policy "Users can update their own expenses"
  on public.expenses for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own expenses" on public.expenses;
create policy "Users can delete their own expenses"
  on public.expenses for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.expenses to authenticated;
