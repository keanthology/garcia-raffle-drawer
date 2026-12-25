-- Change the two emails below, then run this once in the Supabase SQL Editor.
create table public.raffle(id int primary key, data jsonb not null default '{}', version int not null default 0);
insert into public.raffle(id) values (1);
alter table public.raffle enable row level security;
grant select on public.raffle to anon, authenticated;
grant update on public.raffle to authenticated;
create policy "anyone can view" on public.raffle for select using (true);
create policy "hosts can edit" on public.raffle for update to authenticated
  using ((auth.jwt()->>'email') in ('tech@example.com','host@example.com'))
  with check ((auth.jwt()->>'email') in ('tech@example.com','host@example.com'));
alter publication supabase_realtime add table public.raffle;
