-- Minha Agenda: tela Estágio
-- Rode este arquivo inteiro no Supabase em SQL Editor → New query → Run (depois do 0001 ao 0004).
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

-- ---------- registros do dia: agora com horário (conta as horas) e tipo ----------
alter table public.internship_logs add column if not exists tipo text not null default 'registro';
alter table public.internship_logs drop constraint if exists internship_logs_tipo_check;
alter table public.internship_logs add constraint internship_logs_tipo_check check (tipo in ('registro', 'supervisao'));
alter table public.internship_logs add column if not exists entrada time;
alter table public.internship_logs add column if not exists saida time;
alter table public.internship_logs drop constraint if exists internship_logs_horario_check;
alter table public.internship_logs add constraint internship_logs_horario_check
  check ((entrada is null and saida is null) or (entrada is not null and saida is not null and saida > entrada));
alter table public.internship_logs drop constraint if exists internship_logs_texto_check;
alter table public.internship_logs add constraint internship_logs_texto_check check (char_length(texto) <= 20000);
create index if not exists internship_logs_data_idx on public.internship_logs (data);

-- ---------- dados do estágio: uma linha por pessoa ----------
create table if not exists public.internship_profile (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  local text not null default '',
  supervisora text not null default '',
  meta_horas numeric(6, 1) check (meta_horas is null or meta_horas > 0),
  -- período que conta para a meta de horas (vazio = todos os registros)
  inicio date,
  fim date,
  criado_em timestamptz not null default now(),
  check (inicio is null or fim is null or fim >= inicio)
);

-- ---------- checklist de documentos ----------
create table if not exists public.internship_docs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 200),
  feito boolean not null default false,
  prazo date,
  criado_em timestamptz not null default now()
);

-- ---------- testes aplicados (ligados a uma matéria, ex.: Avaliação Psicológica) ----------
create table if not exists public.internship_tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data date not null default current_date,
  teste text not null check (char_length(teste) between 1 and 120),
  -- só iniciais ou código, nunca o nome completo
  codigo text not null default '' check (char_length(codigo) <= 20),
  obs text not null default '' check (char_length(obs) <= 5000),
  subject_id uuid references public.subjects (id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists internship_tests_subject_id_idx on public.internship_tests (subject_id);

-- ---------- relatórios ----------
create table if not exists public.internship_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 200),
  inicio date,
  fim date,
  texto text not null default '' check (char_length(texto) <= 100000),
  atualizado_em timestamptz not null default now(),
  criado_em timestamptz not null default now(),
  check (inicio is null or fim is null or fim >= inicio)
);

-- ---------- regras de acesso das tabelas novas ----------
select public.ligar_rls(t) from unnest(array['internship_profile', 'internship_docs', 'internship_tests', 'internship_reports']) as t;

drop function public.ligar_rls(text);
