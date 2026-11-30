-- Minha Agenda: tela Estudos (matérias, revisão e material didático com arquivos)
-- Rode este arquivo inteiro no Supabase em SQL Editor → New query → Run (depois do 0001 e do 0002).
-- Pode rodar de novo sem problema: nada é apagado.

set client_min_messages = warning;

-- ---------- matérias: ordem na lista ----------
alter table public.subjects add column if not exists ordem integer not null default 0;

-- ---------- material didático: agora aceita arquivo guardado no app, além de link ----------
alter table public.materials alter column url drop not null;
alter table public.materials drop constraint if exists materials_url_check;
alter table public.materials add constraint materials_url_check check (url is null or url ~* '^https?://');

alter table public.materials drop constraint if exists materials_tipo_check;
alter table public.materials add constraint materials_tipo_check
  check (tipo in ('pdf', 'slides', 'pasta', 'link', 'documento', 'imagem', 'outro'));

-- matéria (aula), trabalho ou livro
alter table public.materials add column if not exists categoria text not null default 'materia';
alter table public.materials drop constraint if exists materials_categoria_check;
alter table public.materials add constraint materials_categoria_check check (categoria in ('materia', 'trabalho', 'livro'));

-- caminho do arquivo no Storage (pasta do usuário / nome)
alter table public.materials add column if not exists caminho text;
alter table public.materials add column if not exists nome_arquivo text;
alter table public.materials add column if not exists tamanho bigint;

-- separar pra subir no Drive e, depois, o link de lá
alter table public.materials add column if not exists para_drive boolean not null default false;
alter table public.materials add column if not exists drive_url text;
alter table public.materials drop constraint if exists materials_drive_url_check;
alter table public.materials add constraint materials_drive_url_check check (drive_url is null or drive_url ~* '^https?://');

alter table public.materials drop constraint if exists materials_url_ou_arquivo;
alter table public.materials add constraint materials_url_ou_arquivo check (url is not null or caminho is not null);

create index if not exists materials_subject_id_idx on public.materials (subject_id);
create index if not exists review_items_subject_id_idx on public.review_items (subject_id);
create index if not exists review_items_exam_id_idx on public.review_items (exam_id);

-- ---------- onde os arquivos ficam: bucket privado, cada pessoa só mexe na própria pasta ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('materiais', 'materiais', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "materiais dono le" on storage.objects;
drop policy if exists "materiais dono cria" on storage.objects;
drop policy if exists "materiais dono altera" on storage.objects;
drop policy if exists "materiais dono apaga" on storage.objects;

create policy "materiais dono le" on storage.objects for select to authenticated
  using (bucket_id = 'materiais' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "materiais dono cria" on storage.objects for insert to authenticated
  with check (bucket_id = 'materiais' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "materiais dono altera" on storage.objects for update to authenticated
  using (bucket_id = 'materiais' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "materiais dono apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'materiais' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- notas e média ----------
alter table public.subjects add column if not exists media_minima numeric(4, 2) default 7;

create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 200),
  peso numeric(6, 2) not null default 1 check (peso > 0),
  nota numeric(6, 2) check (nota >= 0),
  nota_max numeric(6, 2) not null default 10 check (nota_max > 0),
  criado_em timestamptz not null default now()
);
create index if not exists grades_subject_id_idx on public.grades (subject_id);

-- ---------- anotações de aula: nota ligada a uma matéria ----------
alter table public.notes add column if not exists subject_id uuid references public.subjects (id) on delete cascade;
create index if not exists notes_subject_id_idx on public.notes (subject_id);

-- ---------- plano de revisão: lembretes ligados à prova somem junto com ela ----------
alter table public.reminders add column if not exists exam_id uuid references public.exams (id) on delete cascade;
create index if not exists reminders_exam_id_idx on public.reminders (exam_id);

-- ---------- regras de acesso da tabela nova ----------
alter table public.grades enable row level security;
drop policy if exists "dono le" on public.grades;
drop policy if exists "dono cria" on public.grades;
drop policy if exists "dono altera" on public.grades;
drop policy if exists "dono apaga" on public.grades;
create policy "dono le" on public.grades for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.grades for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.grades for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.grades for delete to authenticated using ((select auth.uid()) = user_id);
create index if not exists grades_user_id_idx on public.grades (user_id);
