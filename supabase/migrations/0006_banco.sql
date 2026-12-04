-- Minha Agenda: conexão com o banco (Open Finance pela Pluggy)
-- Rode este arquivo inteiro no Supabase em SQL Editor → New query → Run (depois do 0001 ao 0005).
-- Pode rodar de novo sem problema: nada é apagado.

set client_min_messages = warning;

create or replace function public.ligar_rls(tabela text) returns void
language plpgsql as $$
begin
  execute format('alter table public.%I enable row level security', tabela);
  execute format('drop policy if exists "dono le" on public.%I', tabela);
  execute format('drop policy if exists "dono cria" on public.%I', tabela);
  execute format('drop policy if exists "dono altera" on public.%I', tabela);
  execute format('drop policy if exists "dono apaga" on public.%I', tabela);
  execute format('create policy "dono le" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', tabela);
  execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', tabela);
  execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', tabela);
  execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', tabela);
  execute format('create index if not exists %I on public.%I (user_id)', tabela || '_user_id_idx', tabela);
end $$;

-- ---------- bancos conectados (um "item" da Pluggy por banco) ----------
create table if not exists public.bank_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id text not null check (char_length(item_id) between 1 and 100),
  banco text not null default '' check (char_length(banco) <= 120),
  logo text check (logo is null or char_length(logo) <= 500),
  status text not null default '' check (char_length(status) <= 60),
  erro text check (erro is null or char_length(erro) <= 500),
  ultima_sync timestamptz,
  -- entradas (Pix recebido etc.) viram renda extra; o salário é sempre pulado
  importar_entradas boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (user_id, item_id)
);

-- ---------- transações já vistas: evita duplicar e não traz de volta o que você apagou ----------
create table if not exists public.bank_seen (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  transacao_id text not null check (char_length(transacao_id) between 1 and 100),
  visto_em timestamptz not null default now(),
  primary key (user_id, transacao_id)
);

-- ---------- de onde veio cada despesa / entrada ----------
alter table public.expenses add column if not exists origem text not null default 'manual';
alter table public.expenses drop constraint if exists expenses_origem_check;
alter table public.expenses add constraint expenses_origem_check check (origem in ('manual', 'banco'));
alter table public.expenses add column if not exists transacao_id text;
create unique index if not exists expenses_transacao_unica on public.expenses (user_id, transacao_id) where transacao_id is not null;

alter table public.extra_income add column if not exists origem text not null default 'manual';
alter table public.extra_income drop constraint if exists extra_income_origem_check;
alter table public.extra_income add constraint extra_income_origem_check check (origem in ('manual', 'banco'));
alter table public.extra_income add column if not exists transacao_id text;
create unique index if not exists extra_income_transacao_unica on public.extra_income (user_id, transacao_id) where transacao_id is not null;

select public.ligar_rls(t) from unnest(array['bank_connections', 'bank_seen']) as t;

drop function public.ligar_rls(text);
