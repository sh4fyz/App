import { useRef, useState, type DragEvent } from 'react'
import { toast } from 'sonner'
import { ChevronRight, Download, ExternalLink, File, FileText, Folder, Image, Link2, Pencil, Plus, Presentation, Upload, type LucideIcon } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Checklist } from '@/components/comum/Checklist'
import { SeloData } from '@/components/comum/SeloData'
import { useAcoesRapidas } from '@/components/layout/AcoesRapidas'
import { useDados } from '@/data/dados'
import { CATEGORIAS, PASTA_DRIVE, abrirMaterial, calcularMedia, linkDoArquivo, nomeCategoria, numero, tamanhoLegivel } from '@/data/estudos'
import type { CategoriaMaterial, Material, TipoMaterial } from '@/data/tipos'
import { diasAte, faltam } from '@/lib/datas'
import { cn } from '@/lib/utils'

const classeLinhaBotao =
  'flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl py-2 text-left hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none'
const classeIcone =
  'grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none'

// ---------- próximas provas ----------
export function CardProvas({ materiaId, className }: { materiaId?: string; className?: string }) {
  const { prazos, materias } = useDados()
  const abrir = useAcoesRapidas()
  const lista = prazos.filter((p) => diasAte(p.data) >= 0 && (materiaId ? p.subject_id === materiaId : p.subject_id || p.tipo === 'prova'))
  const nomeMateria = (id: string | null) => materias.find((m) => m.id === id)?.nome

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Próximas provas</CardTitle>
        <Button variant="outline" size="sm" onClick={() => abrir({ tipo: 'prazo', materiaId })}>
          <Plus strokeWidth={1.75} aria-hidden />
          Nova
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        {lista.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma prova ou entrega marcada. Quando o professor passar a data, cadastra aqui.</p>}
        {lista.map((p) => {
          const n = diasAte(p.data)
          return (
            <button key={p.id} type="button" onClick={() => abrir({ tipo: 'prazo', item: p })} className={cn(classeLinhaBotao, 'px-2 -mx-2')}>
              <SeloData data={p.data} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium leading-snug">{p.titulo}</span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                  {p.tipo === 'entrega' ? 'Entrega' : 'Prova'}
                  {!materiaId && nomeMateria(p.subject_id) ? ` · ${nomeMateria(p.subject_id)}` : ''}
                </span>
              </span>
              <span className={cn('shrink-0 rounded-lg px-2 py-0.5 text-xs font-medium', n <= 3 ? 'bg-lilac-strong text-accent-foreground' : 'bg-muted text-muted-foreground')}>{faltam(p.data)}</span>
            </button>
          )
        })}
      </CardContent>
    </Card>
  )
}

// ---------- aulas pra revisar ----------
export function CardRevisao({ materiaId, className }: { materiaId?: string; className?: string }) {
  const { revisoes, materias, prazos, atualizar } = useDados()
  const abrir = useAcoesRapidas()
  const [verFeitas, setVerFeitas] = useState(false)
  const daqui = revisoes.filter((r) => !materiaId || r.subject_id === materiaId)
  const pendentes = daqui.filter((r) => !r.feito)
  const feitas = daqui.filter((r) => r.feito)

  const nomeProva = (id: string | null) => prazos.find((p) => p.id === id)
  const alternar = (id: string) => {
    const r = revisoes.find((x) => x.id === id)
    if (r) atualizar('review_items', id, { feito: !r.feito })
  }
  const editar = (id: string) => abrir({ tipo: 'revisao', item: revisoes.find((r) => r.id === id) })
  const itens = (lista: typeof daqui) =>
    lista.map((r) => {
      const prova = nomeProva(r.exam_id)
      return { id: r.id, titulo: prova && diasAte(prova.data) >= 0 ? `${r.titulo} · ${prova.titulo}` : r.titulo, feito: r.feito }
    })

  // agrupado por matéria na tela geral
  const grupos = materiaId
    ? [{ id: materiaId, nome: '', lista: pendentes }]
    : [...materias.map((m) => ({ id: m.id, nome: m.nome, lista: pendentes.filter((r) => r.subject_id === m.id) })), { id: 'sem', nome: 'Sem matéria', lista: pendentes.filter((r) => !r.subject_id || !materias.some((m) => m.id === r.subject_id)) }].filter(
        (g) => g.lista.length
      )

  return (
    <Card className={className}>
      <CardHeader>
        <div>
          <CardTitle>Aulas pra revisar</CardTitle>
          {daqui.length > 0 && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {feitas.length} de {daqui.length} revisadas
            </p>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={() => abrir({ tipo: 'revisao', materiaId })}>
          <Plus strokeWidth={1.75} aria-hidden />
          Aula
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {daqui.length === 0 && <p className="text-sm text-muted-foreground">Anota aqui as aulas e os textos que você quer revisar antes da prova.</p>}
        {daqui.length > 0 && pendentes.length === 0 && <p className="text-sm text-muted-foreground">Tudo revisado por aqui.</p>}
        {grupos.map((g) => (
          <div key={g.id}>
            {g.nome && <h3 className="text-[13px] font-medium text-muted-foreground">{g.nome}</h3>}
            <Checklist itens={itens(g.lista)} aoAlternar={alternar} aoEditar={editar} />
          </div>
        ))}
        {feitas.length > 0 && (
          <div>
            <button
              type="button"
              aria-expanded={verFeitas}
              onClick={() => setVerFeitas((v) => !v)}
              className="-ml-2 flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-[13px] text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
            >
              <ChevronRight className={cn('size-4 transition-transform', verFeitas && 'rotate-90')} strokeWidth={1.75} aria-hidden />
              {feitas.length} {feitas.length === 1 ? 'revisada' : 'revisadas'}
            </button>
            {verFeitas && <Checklist itens={itens(feitas)} aoAlternar={alternar} aoEditar={editar} />}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ---------- material didático ----------
const ICONE_TIPO: Record<TipoMaterial, LucideIcon> = { pdf: FileText, slides: Presentation, pasta: Folder, link: Link2, documento: FileText, imagem: Image, outro: File }

function LinhaMaterial({ m, mostrarMateria }: { m: Material; mostrarMateria: boolean }) {
  const { materias } = useDados()
  const abrir = useAcoesRapidas()
  const Icone = ICONE_TIPO[m.tipo] ?? File
  const materia = materias.find((x) => x.id === m.subject_id)?.nome
  const detalhe = [nomeCategoria(m.categoria), mostrarMateria ? materia : null, m.caminho ? tamanhoLegivel(m.tamanho) : m.tipo === 'pasta' ? 'Pasta' : 'Link'].filter(Boolean).join(' · ')

  return (
    <li className="group flex items-center gap-1">
      <button
        type="button"
        onClick={async () => !(await abrirMaterial(m)) && toast('Não deu pra abrir. Confere a internet.')}
        className={cn(classeLinhaBotao, 'px-2 -ml-2')}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-lilac text-primary">
          <Icone className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium leading-snug">{m.titulo}</span>
          <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="truncate">{detalhe}</span>
            {m.para_drive && !m.drive_url && <span className="shrink-0 rounded-md bg-muted px-1.5 py-px text-[11px] font-medium">pro Drive</span>}
          </span>
        </span>
      </button>
      <button type="button" onClick={() => abrir({ tipo: 'material', item: m })} aria-label={`Editar ${m.titulo}`} className={cn(classeIcone, 'md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100')}>
        <Pencil className="size-4" strokeWidth={1.75} aria-hidden />
      </button>
    </li>
  )
}

export function CardMaterial({ materiaId, className }: { materiaId?: string; className?: string }) {
  const { materiais } = useDados()
  const abrir = useAcoesRapidas()
  const entrada = useRef<HTMLInputElement>(null)
  const [filtro, setFiltro] = useState<CategoriaMaterial | 'todos'>('todos')
  const [arrastando, setArrastando] = useState(false)
  const [todos, setTodos] = useState(false)

  const daqui = materiais.filter((m) => !materiaId || m.subject_id === materiaId)
  const lista = daqui.filter((m) => filtro === 'todos' || m.categoria === filtro)
  const mostrados = todos ? lista : lista.slice(0, 6)
  const proDrive = daqui.filter((m) => m.para_drive && !m.drive_url && m.caminho)

  const escolher = (arquivo?: File) => arquivo && abrir({ tipo: 'material', arquivo, materiaId })
  function soltar(e: DragEvent) {
    e.preventDefault()
    setArrastando(false)
    escolher(e.dataTransfer.files[0])
  }

  async function baixar(m: Material) {
    const url = m.caminho && (await linkDoArquivo(m.caminho, m.nome_arquivo ?? m.titulo))
    if (url) window.location.href = url
    else toast('Não deu pra baixar. Confere a internet.')
  }

  return (
    <Card className={className}>
      <CardHeader className="flex-wrap">
        <CardTitle>Material didático</CardTitle>
        <Button variant="outline" size="sm" onClick={() => abrir({ tipo: 'material', materiaId })}>
          <Link2 strokeWidth={1.75} aria-hidden />
          Link
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <input ref={entrada} type="file" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => (escolher(e.target.files?.[0]), (e.target.value = ''))} />
        <button
          type="button"
          onClick={() => entrada.current?.click()}
          onDragOver={(e) => (e.preventDefault(), setArrastando(true))}
          onDragLeave={() => setArrastando(false)}
          onDrop={soltar}
          className={cn(
            'flex min-h-16 items-center gap-3 rounded-xl border border-dashed px-4 py-3 text-left transition-colors hover:bg-lilac focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
            arrastando && 'border-primary bg-lilac'
          )}
        >
          <Upload className="size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
          <span>
            <span className="block text-sm font-medium">Guardar arquivo</span>
            <span className="block text-xs text-muted-foreground">
              <span className="md:hidden">Toca pra escolher. </span>
              <span className="hidden md:inline">Solta aqui ou clica pra escolher. </span>O app já separa por matéria.
            </span>
          </span>
        </button>

        {daqui.length > 0 && (
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1" role="group" aria-label="Filtrar material">
            {[{ valor: 'todos' as const, titulo: 'Tudo' }, ...CATEGORIAS].map((c) => (
              <button
                key={c.valor}
                type="button"
                aria-pressed={filtro === c.valor}
                onClick={() => setFiltro(c.valor)}
                className={cn(
                  'min-h-11 shrink-0 rounded-xl border px-3.5 text-[13px] transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
                  filtro === c.valor ? 'border-primary bg-lilac-strong font-medium text-accent-foreground' : 'bg-card hover:bg-muted'
                )}
              >
                {c.titulo}
              </button>
            ))}
          </div>
        )}

        {daqui.length > 0 && lista.length === 0 && <p className="text-sm text-muted-foreground">Nada nessa categoria ainda.</p>}
        {mostrados.length > 0 && (
          <ul className="flex flex-col">
            {mostrados.map((m) => (
              <LinhaMaterial key={m.id} m={m} mostrarMateria={!materiaId} />
            ))}
          </ul>
        )}
        {lista.length > 6 && (
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setTodos((v) => !v)}>
            {todos ? 'Mostrar menos' : `Ver tudo (${lista.length})`}
          </Button>
        )}

        {proDrive.length > 0 && (
          <div className="rounded-xl bg-lilac px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[13px] font-medium text-accent-foreground">Pra subir no Drive ({proDrive.length})</h3>
              <a
                href={PASTA_DRIVE}
                target="_blank"
                rel="noreferrer"
                className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-[13px] font-medium text-primary hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                Abrir Drive
                <ExternalLink className="size-3.5" strokeWidth={1.75} aria-hidden />
              </a>
            </div>
            <ul className="mt-1 flex flex-col">
              {proDrive.map((m) => (
                <li key={m.id} className="flex items-center gap-1">
                  <span className="min-w-0 flex-1 truncate text-sm">{m.titulo}</span>
                  <button type="button" onClick={() => baixar(m)} aria-label={`Baixar ${m.titulo}`} className={classeIcone}>
                    <Download className="size-4" strokeWidth={1.75} aria-hidden />
                  </button>
                  <button type="button" onClick={() => abrir({ tipo: 'material', item: m })} aria-label={`Colar link do Drive de ${m.titulo}`} className={classeIcone}>
                    <Link2 className="size-4" strokeWidth={1.75} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-muted-foreground">Baixa, sobe na pasta e cola o link aqui. Aí sai da lista.</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ---------- notas e média ----------
export function CardNotas({ materiaId, className }: { materiaId: string; className?: string }) {
  const { notasAvaliacao, materias } = useDados()
  const abrir = useAcoesRapidas()
  const materia = materias.find((m) => m.id === materiaId)
  const minima = Number(materia?.media_minima ?? 7)
  const lista = notasAvaliacao.filter((a) => a.subject_id === materiaId)
  const r = calcularMedia(lista, minima)

  const frase = {
    'sem-notas': `Cadastra as avaliações com o peso de cada uma. A média pra passar é ${numero(minima)}.`,
    aprovada: `Passou! Média final ${numero(r.media ?? 0)}.`,
    reprovada: `Média final ${numero(r.media ?? 0)}, abaixo de ${numero(minima)}.`,
    'em-risco': `Nem tirando 10 no que falta chega em ${numero(minima)}. Vale conversar com o professor sobre substitutiva.`,
    'no-caminho': r.precisa === 0 ? `Já garantiu a média ${numero(minima)}.` : `Precisa tirar ${numero(r.precisa ?? 0)} no que falta pra fechar com ${numero(minima)}.`,
  }[r.situacao]

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Notas e média</CardTitle>
        <Button variant="outline" size="sm" onClick={() => abrir({ tipo: 'avaliacao', materiaId })}>
          <Plus strokeWidth={1.75} aria-hidden />
          Avaliação
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {lista.length > 0 && (
          <div className="flex items-end gap-3">
            <span className="text-[28px] font-semibold leading-none tabular-nums">{r.media == null ? '—' : numero(r.media)}</span>
            <span className="pb-0.5 text-xs text-muted-foreground">
              média atual · {r.lancadas} de {r.total} {r.total === 1 ? 'nota' : 'notas'}
            </span>
          </div>
        )}
        <p
          className={cn(
            'rounded-xl px-4 py-3 text-[13px]',
            r.situacao === 'aprovada' || (r.situacao === 'no-caminho' && r.precisa === 0) ? 'bg-success-soft text-green-800' : 'bg-lilac text-accent-foreground'
          )}
        >
          {frase}
        </p>
        {lista.length > 0 && (
          <ul className="flex flex-col">
            {lista.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => abrir({ tipo: 'avaliacao', item: a, materiaId })} className={cn(classeLinhaBotao, 'w-full px-2 -mx-2')}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{a.titulo}</span>
                    <span className="text-xs text-muted-foreground">peso {numero(Number(a.peso))}</span>
                  </span>
                  <span className={cn('shrink-0 text-sm tabular-nums', a.nota == null ? 'text-muted-foreground' : 'font-medium')}>
                    {a.nota == null ? 'falta sair' : `${numero(Number(a.nota))} / ${numero(Number(a.nota_max))}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

// ---------- anotações de aula ----------
export function CardAnotacoes({ materiaId, className }: { materiaId: string; className?: string }) {
  const { notas } = useDados()
  const abrir = useAcoesRapidas()
  const [todas, setTodas] = useState(false)
  const lista = notas.filter((n) => n.subject_id === materiaId)
  const mostradas = todas ? lista : lista.slice(0, 4)
  const data = (ts: string) => new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Anotações de aula</CardTitle>
        <Button variant="outline" size="sm" onClick={() => abrir({ tipo: 'nota', materiaId })}>
          <Plus strokeWidth={1.75} aria-hidden />
          Nova
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {lista.length === 0 ? (
          <p className="text-sm text-muted-foreground">O que o professor falou, o que vai cair, dúvidas pra perguntar.</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {mostradas.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => abrir({ tipo: 'nota', item: n })}
                  className="flex h-full min-h-11 w-full flex-col gap-1 rounded-xl border px-4 py-3 text-left hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                >
                  <span className="text-xs text-muted-foreground">{data(n.criado_em)}</span>
                  <span className="line-clamp-4 whitespace-pre-line text-sm leading-snug">{n.texto}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {lista.length > 4 && (
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setTodas((v) => !v)}>
            {todas ? 'Mostrar menos' : `Ver todas (${lista.length})`}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
