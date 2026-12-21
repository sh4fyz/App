-- Minha Agenda: desafio de economia do ano (tabela de valores para marcar)
-- Rode este arquivo inteiro no Supabase em SQL Editor → New query → Run (depois do 0001 ao 0006).
-- Pode rodar de novo sem problema: nada é apagado.

set client_min_messages = warning;

-- cada linha é uma casinha marcada: o valor guardado e o dia
create table if not exists public.savings_challenge (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ano smallint not null check (ano between 2000 and 2100),
  valor integer not null check (valor > 0),
  data date not null default current_date,
  criado_em timestamptz not null default now(),
  -- cada valor só pode ser marcado uma vez por ano
  unique (user_id, ano, valor)
);

alter table public.savings_challenge enable row level security;
drop policy if exists "dono le" on public.savings_challenge;
drop policy if exists "dono cria" on public.savings_challenge;
drop policy if exists "dono altera" on public.savings_challenge;
drop policy if exists "dono apaga" on public.savings_challenge;
create policy "dono le" on public.savings_challenge for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.savings_challenge for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.savings_challenge for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.savings_challenge for delete to authenticated using ((select auth.uid()) = user_id);
create index if not exists savings_challenge_user_id_idx on public.savings_challenge (user_id);
