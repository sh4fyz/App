import { supabase } from '@/lib/supabase'
import { deIso, diasAte, iso, somarDias } from '@/lib/datas'
import type { Avaliacao, CategoriaMaterial, Materia, Material, TipoMaterial } from './tipos'

export const AREA_ESTUDOS = 'estudos'
export const BUCKET = 'materiais'
/** Pasta do Drive da faculdade (fonte do projeto) */
export const PASTA_DRIVE = 'https://drive.google.com/drive/folders/1iktr8ibYtSgzE8w8Fk5A1suyRqDPj4it'
export const LIMITE_ARQUIVO = 50 * 1024 * 1024

/** Matérias do 3º semestre, para criar de uma vez */
export const MATERIAS_3_SEMESTRE = [
  'Psicologia Social II',
  'Processos Psicológicos Básicos II',
  'Avaliação Psicológica: Instrumentos Objetivos',
  'Psicologia do Desenvolvimento do Adulto e do Idoso',
  'Psicologia e Políticas Públicas',
  'Prática de Pesquisa Qualitativa em Psicologia',
  'Estágio Básico em Avaliação Psicológica I',
  'Atividade de Extensão III',
]

export const CATEGORIAS: { valor: CategoriaMaterial; titulo: string }[] = [
  { valor: 'materia', titulo: 'Aula' },
  { valor: 'trabalho', titulo: 'Trabalho' },
  { valor: 'livro', titulo: 'Livro' },
]
export const nomeCategoria = (c: CategoriaMaterial) => CATEGORIAS.find((x) => x.valor === c)!.titulo

// ---------- organização automática ----------
const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

const PALAVRAS_VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'o', 'i', 'ii', 'iii', 'psicologia', 'psicologica', 'psicologicos'])

/** Apelidos que aparecem em nome de arquivo, além das palavras do nome da matéria */
const APELIDOS: [RegExp, string[]][] = [
  [/processos psicologicos basicos/, ['ppb', 'memoria', 'atencao', 'percepcao', 'linguagem', 'pensamento']],
  [/avaliacao psicologica: instrumentos/, ['testes', 'teste', 'psicometria', 'instrumentos', 'wisc', 'wais', 'bfp', 'satepsi']],
  [/estagio basico em avaliacao/, ['estagio', 'laudo', 'anamnese']],
  [/desenvolvimento do adulto/, ['idoso', 'envelhecimento', 'velhice', 'adultez', 'dai']],
  [/politicas publicas/, ['sus', 'suas', 'cras', 'creas', 'caps', 'politicas', 'publicas']],
  [/pesquisa qualitativa/, ['qualitativa', 'entrevista', 'tcle', 'metodologia', 'ppq']],
  [/social/, ['social', 'grupos', 'preconceito', 'identidade']],
  [/extensao/, ['extensao']],
]

const termos = (s: string) => semAcento(s).split(/[^a-z0-9]+/).filter(Boolean)

function palavrasDaMateria(nome: string) {
  const n = semAcento(nome)
  const proprias = termos(nome).filter((t) => t.length > 2 && !PALAVRAS_VAZIAS.has(t))
  const extras = APELIDOS.filter(([re]) => re.test(n)).flatMap(([, p]) => p)
  return new Set([...proprias, ...extras])
}

/** Tipo do arquivo pela extensão */
export function tipoPorNome(nome: string, mime = ''): TipoMaterial {
  const ext = semAcento(nome).split('.').pop() ?? ''
  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf'
  if (['ppt', 'pptx', 'key', 'odp'].includes(ext)) return 'slides'
  if (['doc', 'docx', 'odt', 'txt', 'rtf', 'xls', 'xlsx', 'csv'].includes(ext)) return 'documento'
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'heic', 'webp'].includes(ext)) return 'imagem'
  if (ext === 'epub') return 'pdf'
  return 'outro'
}

/**
 * Sugere onde o arquivo vai: matéria, se é aula, trabalho ou livro, e um nome limpo.
 * Olha só o nome do arquivo, o tipo e o tamanho. A Madu confirma ou troca antes de salvar.
 */
export function sugerirDestino(arquivo: { name: string; size: number; type?: string }, materias: Materia[]) {
  const nome = arquivo.name
  const t = termos(nome.replace(/\.[^.]+$/, ''))
  const tem = (...p: string[]) => p.some((x) => t.includes(x))

  let categoria: CategoriaMaterial = 'materia'
  if (tem('trabalho', 'tcc', 'relatorio', 'entrega', 'seminario', 'resenha', 'fichamento', 'atividade', 'portfolio', 'grupo', 'artigo')) categoria = 'trabalho'
  if (tem('livro', 'cap', 'capitulo', 'ebook', 'edicao', 'ed', 'manual', 'isbn', 'volume', 'vol') || semAcento(nome).endsWith('.epub')) categoria = 'livro'
  else if (categoria === 'materia' && tipoPorNome(nome, arquivo.type) === 'pdf' && arquivo.size > 15 * 1024 * 1024) categoria = 'livro'

  let melhor: { id: string; pontos: number } | null = null
  for (const m of materias) {
    const p = palavrasDaMateria(m.nome)
    const pontos = t.filter((x) => p.has(x)).length
    if (pontos > 0 && (!melhor || pontos > melhor.pontos)) melhor = { id: m.id, pontos }
  }

  const titulo =
    nome
      .replace(/\.[^.]+$/, '')
      .replace(/[_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || nome

  return { categoria, subjectId: melhor?.id ?? null, tipo: tipoPorNome(nome, arquivo.type), titulo }
}

// ---------- arquivos no Storage ----------
function nomeSeguro(nome: string) {
  const ext = nome.includes('.') ? '.' + semAcento(nome.split('.').pop()!).replace(/[^a-z0-9]/g, '') : ''
  const base = semAcento(nome.replace(/\.[^.]+$/, '')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'arquivo'
  return base + ext
}

/** Sobe o arquivo para a pasta da pessoa e devolve o caminho, ou null se der erro */
export async function enviarArquivo(uid: string, arquivo: File) {
  if (!supabase) return null
  const caminho = `${uid}/${crypto.randomUUID()}-${nomeSeguro(arquivo.name)}`
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, arquivo, { contentType: arquivo.type || undefined, upsert: false })
  return error ? null : caminho
}

export async function apagarArquivo(caminho: string) {
  if (!supabase) return
  await supabase.storage.from(BUCKET).remove([caminho])
}

/** Link temporário (1 hora) para abrir ou baixar o arquivo */
export async function linkDoArquivo(caminho: string, baixarComo?: string) {
  if (!supabase) return null
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(caminho, 3600, baixarComo ? { download: baixarComo } : undefined)
  return data?.signedUrl ?? null
}

/** Abre o material: arquivo guardado no app, link do Drive ou link externo */
export async function abrirMaterial(m: Material) {
  // abre a aba antes do await para o navegador do celular não bloquear
  const aba = window.open('', '_blank')
  const url = m.caminho ? await linkDoArquivo(m.caminho) : (m.drive_url ?? m.url)
  if (!url) {
    aba?.close()
    return false
  }
  if (aba) aba.location.href = url
  else window.location.href = url
  return true
}

export function tamanhoLegivel(bytes: number | null) {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

// ---------- notas e média ----------
const fmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
export const numero = (n: number) => fmt.format(n)

/**
 * Média ponderada na escala de 0 a 10 e quanto precisa tirar (na mesma escala) nas avaliações
 * que ainda não saíram para chegar na média mínima.
 */
export function calcularMedia(avaliacoes: Avaliacao[], minima: number) {
  const com = avaliacoes.filter((a) => a.nota != null)
  const sem = avaliacoes.filter((a) => a.nota == null)
  const pesoCom = com.reduce((s, a) => s + Number(a.peso), 0)
  const pesoSem = sem.reduce((s, a) => s + Number(a.peso), 0)
  const pontos = com.reduce((s, a) => s + (Number(a.nota) / Number(a.nota_max)) * 10 * Number(a.peso), 0)
  const media = pesoCom ? pontos / pesoCom : null
  let precisa: number | null = null
  if (pesoSem > 0) precisa = Math.max(0, (minima * (pesoCom + pesoSem) - pontos) / pesoSem)
  const situacao: 'sem-notas' | 'aprovada' | 'em-risco' | 'reprovada' | 'no-caminho' =
    !avaliacoes.length || (!com.length && !pesoSem)
      ? 'sem-notas'
      : pesoSem === 0
        ? (media ?? 0) >= minima
          ? 'aprovada'
          : 'reprovada'
        : precisa! > 10
          ? 'em-risco'
          : 'no-caminho'
  return { media, precisa, situacao, lancadas: com.length, total: avaliacoes.length }
}

// ---------- plano de revisão ----------
/** Lembretes de revisão para uma prova: 7, 3 e 1 dia antes (só os que ainda não passaram) */
export function lembretesDeRevisao(titulo: string, data: string) {
  const dias = diasAte(data)
  return [
    { antes: 7, texto: `Começar a revisar: ${titulo}` },
    { antes: 3, texto: `Revisão: ${titulo} (faltam 3 dias)` },
    { antes: 1, texto: `Última revisão: ${titulo} é amanhã` },
  ]
    .filter((l) => dias - l.antes >= 0)
    .map((l) => ({ titulo: l.texto, quando: iso(somarDias(deIso(data), -l.antes)) }))
}
