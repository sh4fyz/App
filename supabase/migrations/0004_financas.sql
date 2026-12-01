-- Minha Agenda: tela Finanças
-- Rode este arquivo inteiro no Supabase em SQL Editor → New query → Run (depois do 0001 ao 0003).
-- Pode rodar de novo sem problema: nada é apagado.

set client_min_messages = warning;

-- mesma função de regras de acesso do 0001 (é apagada no fim)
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

-- ---------- categorias (criadas e editadas no app) com orçamento do mês ----------
create table if not exists public.finance_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 60),
  -- limite por mês (Planejamento); vazio = sem limite
  orcamento numeric(12, 2) check (orcamento is null or orcamento >= 0),
  criado_em timestamptz not null default now()
);

-- ---------- salário fixo: uma linha por pessoa ----------
create table if not exists public.finance_profile (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  salario numeric(12, 2) check (salario is null or salario >= 0),
  dia_salario smallint check (dia_salario is null or dia_salario between 1 and 31),
  criado_em timestamptz not null default now()
);

-- ---------- despesas: categoria, origem (conta fixa) e parcelas ----------
alter table public.expenses add column if not exists categoria_id uuid references public.finance_categories (id) on delete set null;
alter table public.expenses add column if not exists fixed_bill_id uuid references public.fixed_bills (id) on delete set null;
alter table public.expenses add column if not exists parcela_grupo uuid;
alter table public.expenses add column if not exists parcela_num smallint;
alter table public.expenses add column if not exists parcela_total smallint;
alter table public.expenses drop constraint if exists expenses_parcela_check;
alter table public.expenses add constraint expenses_parcela_check
  check ((parcela_grupo is null and parcela_num is null and parcela_total is null)
      or (parcela_grupo is not null and parcela_num between 1 and parcela_total and parcela_total between 2 and 120));
create index if not exists expenses_vencimento_idx on public.expenses (vencimento);
create index if not exists expenses_categoria_id_idx on public.expenses (categoria_id);
create index if not exists expenses_parcela_grupo_idx on public.expenses (parcela_grupo);
-- uma conta fixa vira no máximo uma despesa por vencimento (o botão "lançar" não duplica)
create unique index if not exists expenses_conta_fixa_unica on public.expenses (fixed_bill_id, vencimento) where fixed_bill_id is not null;

alter table public.fixed_bills add column if not exists categoria_id uuid references public.finance_categories (id) on delete set null;
create index if not exists fixed_bills_categoria_id_idx on public.fixed_bills (categoria_id);

-- ---------- metas: prazo opcional ----------
alter table public.goals add column if not exists prazo date;

create index if not exists extra_income_data_idx on public.extra_income (data);

-- ---------- regras de acesso das tabelas novas ----------
select public.ligar_rls(t) from unnest(array['finance_categories', 'finance_profile']) as t;

drop function public.ligar_rls(text);
