export type Area = 'aula' | 'estudo' | 'estagio' | 'trabalho' | 'outro'

export type Evento = {
  id: string
  titulo: string
  detalhe: string
  area: Area
  /** avulso: 'AAAA-MM-DD' */
  data: string | null
  /** repete: 0 = domingo … 6 = sábado */
  dias_semana: number[] | null
  /** 'HH:MM:SS' */
  inicio: string
  fim: string | null
}

export type Tarefa = {
  id: string
  titulo: string
  area: string
  data: string | null
  concluida: boolean
  project_id?: string | null
  /** preenchido pelo banco quando a tarefa é marcada */
  concluida_em?: string | null
  criado_em?: string
}
export type Lembrete = { id: string; titulo: string; quando: string; area: string; feito: boolean; exam_id?: string | null }
export type Nota = { id: string; texto: string; tipo: 'ideia' | 'nota' | 'reuniao'; area: string; criado_em: string; subject_id?: string | null }
export type Prazo = { id: string; titulo: string; tipo: 'prova' | 'entrega'; data: string; subject_id: string | null; conteudo: string; nota: string | null }
export type Materia = { id: string; nome: string; semestre: string | null; media_minima?: number | null }
/** Avaliação de uma matéria com peso e nota (nota nula = ainda não saiu) */
export type Avaliacao = { id: string; subject_id: string; titulo: string; peso: number; nota: number | null; nota_max: number; criado_em?: string }
export type ItemRevisao = { id: string; subject_id: string | null; exam_id: string | null; titulo: string; feito: boolean; criado_em?: string }
export type CategoriaMaterial = 'materia' | 'trabalho' | 'livro'
export type TipoMaterial = 'pdf' | 'slides' | 'pasta' | 'link' | 'documento' | 'imagem' | 'outro'
export type Material = {
  id: string
  subject_id: string | null
  titulo: string
  /** link externo (Drive, site…) */
  url: string | null
  tipo: TipoMaterial
  categoria: CategoriaMaterial
  /** caminho do arquivo guardado no app (Storage) */
  caminho: string | null
  nome_arquivo: string | null
  tamanho: number | null
  para_drive: boolean
  drive_url: string | null
  criado_em: string
}
export type ArquivoLink = { id: string; nome: string; url: string; area: string; subject_id: string | null }

export type StatusProjeto = 'aberto' | 'andamento' | 'esperando' | 'concluido'
export type Projeto = { id: string; nome: string; status: StatusProjeto; obs: string; criado_em: string }
export type ItemRotina = { id: string; titulo: string; horario: string | null; ordem: number; ativo: boolean }
export type CheckRotina = { id: string; item_id: string; data: string }
export type Plataforma = 'ifood' | 'amazon' | 'shopee' | 'outra'
export type ConferenciaPagamento = { id: string; plataforma: Plataforma; data: string; valor: number | null; status: 'pendente' | 'conferido'; obs: string }

// ---------- finanças ----------
export type CategoriaFin = { id: string; nome: string; orcamento: number | null; criado_em?: string }
export type PerfilFin = { id: string; salario: number | null; dia_salario: number | null }
export type Despesa = {
  id: string
  descricao: string
  valor: number
  categoria_id: string | null
  /** 'AAAA-MM-DD': define em que mês a despesa conta */
  vencimento: string | null
  pago: boolean
  pago_em: string | null
  fixed_bill_id: string | null
  parcela_grupo: string | null
  parcela_num: number | null
  parcela_total: number | null
  /** 'banco' = veio da sincronização com o banco */
  origem: 'manual' | 'banco'
  criado_em?: string
}
export type ContaFixa = { id: string; descricao: string; valor: number; categoria_id: string | null; dia_vencimento: number; ativa: boolean; criado_em?: string }
export type RendaExtra = { id: string; descricao: string; valor: number; data: string; origem?: 'manual' | 'banco'; criado_em?: string }
export type ConexaoBanco = {
  id: string
  item_id: string
  banco: string
  logo: string | null
  status: string
  erro: string | null
  ultima_sync: string | null
  importar_entradas: boolean
  criado_em?: string
}
/** Uma casinha marcada no desafio de economia do ano */
export type CheckDesafio = { id: string; ano: number; valor: number; data: string; criado_em?: string }
export type Meta = { id: string; nome: string; alvo: number; guardado: number; prazo: string | null; criado_em?: string }

// ---------- estágio ----------
export type RegistroEstagio = {
  id: string
  data: string
  texto: string
  tipo: 'registro' | 'supervisao'
  /** 'HH:MM:SS'; os dois juntos contam as horas do dia */
  entrada: string | null
  saida: string | null
  criado_em?: string
}
export type PerfilEstagio = { id: string; local: string; supervisora: string; meta_horas: number | null; inicio: string | null; fim: string | null }
export type DocumentoEstagio = { id: string; titulo: string; feito: boolean; prazo: string | null; criado_em?: string }
export type TesteAplicado = { id: string; data: string; teste: string; codigo: string; obs: string; subject_id: string | null; criado_em?: string }
export type RelatorioEstagio = { id: string; titulo: string; inicio: string | null; fim: string | null; texto: string; atualizado_em: string; criado_em?: string }

/** Tabelas que o app carrega, com o tipo de cada linha */
export type Tabelas = {
  events: Evento
  tasks: Tarefa
  reminders: Lembrete
  notes: Nota
  exams: Prazo
  subjects: Materia
  links: ArquivoLink
  projects: Projeto
  routine_items: ItemRotina
  routine_checks: CheckRotina
  payment_checks: ConferenciaPagamento
  review_items: ItemRevisao
  materials: Material
  grades: Avaliacao
  expenses: Despesa
  fixed_bills: ContaFixa
  extra_income: RendaExtra
  goals: Meta
  savings_challenge: CheckDesafio
  finance_categories: CategoriaFin
  finance_profile: PerfilFin
  bank_connections: ConexaoBanco
  internship_logs: RegistroEstagio
  internship_profile: PerfilEstagio
  internship_docs: DocumentoEstagio
  internship_tests: TesteAplicado
  internship_reports: RelatorioEstagio
}
export type NomeTabela = keyof Tabelas

export const TABELAS: NomeTabela[] = [
  'events', 'tasks', 'reminders', 'notes', 'exams', 'subjects', 'links',
  'projects', 'routine_items', 'routine_checks', 'payment_checks',
  'review_items', 'materials', 'grades',
  'expenses', 'fixed_bills', 'extra_income', 'goals', 'savings_challenge', 'finance_categories', 'finance_profile', 'bank_connections',
  'internship_logs', 'internship_profile', 'internship_docs', 'internship_tests', 'internship_reports',
]

/** Tabela criada pelo arquivo 0007_desafio.sql */
export const TABELAS_DESAFIO: NomeTabela[] = ['savings_challenge']

/** Tabelas e colunas que dependem do arquivo 0006_banco.sql */
export const TABELAS_BANCO: NomeTabela[] = ['bank_connections']

/** Tabelas e colunas que dependem do arquivo 0005_estagio.sql */
export const TABELAS_ESTAGIO: NomeTabela[] = ['internship_logs', 'internship_profile', 'internship_docs', 'internship_tests', 'internship_reports']

/** Tabelas e colunas que dependem do arquivo 0004_financas.sql */
export const TABELAS_FINANCAS: NomeTabela[] = ['expenses', 'fixed_bills', 'finance_categories', 'finance_profile']

/** Tabelas criadas pelo arquivo 0002_trabalho.sql */
export const TABELAS_TRABALHO: NomeTabela[] = ['projects', 'routine_items', 'routine_checks', 'payment_checks']

/** Tabelas que dependem do arquivo 0003_estudos.sql (materials pede as colunas novas, então dá erro se faltar rodar) */
export const TABELAS_ESTUDOS: NomeTabela[] = ['materials', 'grades']

/** Colunas pedidas ao banco quando não é '*' */
export const COLUNAS: Partial<Record<NomeTabela, string>> = {
  materials: 'id,subject_id,titulo,url,tipo,categoria,caminho,nome_arquivo,tamanho,para_drive,drive_url,criado_em',
  expenses: 'id,descricao,valor,categoria_id,vencimento,pago,pago_em,fixed_bill_id,parcela_grupo,parcela_num,parcela_total,origem,criado_em',
  fixed_bills: 'id,descricao,valor,categoria_id,dia_vencimento,ativa,criado_em',
  goals: 'id,nome,alvo,guardado,prazo,criado_em',
  internship_logs: 'id,data,texto,tipo,entrada,saida,criado_em',
}

/** Tabelas que crescem todo dia: só os últimos N dias vêm do banco */
export const JANELA_DIAS: Partial<Record<NomeTabela, { coluna: string; dias: number }>> = {
  routine_checks: { coluna: 'data', dias: 45 },
  payment_checks: { coluna: 'data', dias: 90 },
}

/** Ordem em que cada tabela chega do banco */
export const ORDEM: Record<NomeTabela, { coluna: string; asc: boolean }> = {
  events: { coluna: 'inicio', asc: true },
  tasks: { coluna: 'criado_em', asc: true },
  reminders: { coluna: 'quando', asc: true },
  notes: { coluna: 'criado_em', asc: false },
  exams: { coluna: 'data', asc: true },
  subjects: { coluna: 'nome', asc: true },
  links: { coluna: 'nome', asc: true },
  projects: { coluna: 'criado_em', asc: true },
  routine_items: { coluna: 'ordem', asc: true },
  routine_checks: { coluna: 'data', asc: true },
  payment_checks: { coluna: 'data', asc: true },
  review_items: { coluna: 'criado_em', asc: true },
  materials: { coluna: 'criado_em', asc: false },
  grades: { coluna: 'criado_em', asc: true },
  expenses: { coluna: 'vencimento', asc: true },
  fixed_bills: { coluna: 'dia_vencimento', asc: true },
  extra_income: { coluna: 'data', asc: false },
  goals: { coluna: 'criado_em', asc: true },
  savings_challenge: { coluna: 'data', asc: false },
  finance_categories: { coluna: 'nome', asc: true },
  finance_profile: { coluna: 'criado_em', asc: true },
  bank_connections: { coluna: 'criado_em', asc: true },
  internship_logs: { coluna: 'data', asc: false },
  internship_profile: { coluna: 'criado_em', asc: true },
  internship_docs: { coluna: 'criado_em', asc: true },
  internship_tests: { coluna: 'data', asc: false },
  internship_reports: { coluna: 'criado_em', asc: false },
}
