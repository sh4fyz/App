import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ChevronRight, Clock, Database, FileText, Pencil, Plus } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Checklist } from '@/components/comum/Checklist'
import { Topo, TituloPagina } from '@/components/layout/Topo'
import { useAcoesRapidas } from '@/components/layout/AcoesRapidas'
import { AgendaDia } from '@/components/inicio/AgendaDia'
import { useDados } from '@/data/dados'
import { hhmm } from '@/data/agenda'
import { DOCUMENTOS_SUGERIDOS, agendaEstagio, horasDe, resumoHoras, textoHoras } from '@/data/estagio'
import { TABELAS_ESTAGIO, type RegistroEstagio } from '@/data/tipos'
import { DIAS_CURTOS, MESES_CURTOS, deIso, diasAte, hoje, iso, somarDias } from '@/lib/datas'
import { cn } from '@/lib/utils'

const AREA = 'estagio'

export default function Estagio() {
  const { faltando, online, perfilEstagio } = useDados()
  const semBanco = online && faltando.some((t) => TABELAS_ESTAGIO.includes(t))
  const subtitulo = [perfilEstagio?.local, perfilEstagio?.supervisora && `Supervisão: ${perfilEstagio.supervisora}`].filter(Boolean).join(' · ')

  return (
    <>
      <Topo>
        <TituloPagina titulo="Estágio" descricao={subtitulo || 'Horas, registros, supervisão e relatório'} />
      </Topo>
      {semBanco && <AvisoMigracao />}
      {/* celular: uma coluna na ordem de uso; computador: duas colunas independentes */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:gap-5">
        <div className="contents md:flex md:w-1/3 md:shrink-0 md:flex-col md:gap-5">
          <CardHoras className="order-1 md:order-none" />
          <CardAgenda className="order-2 md:order-none" />
          <CardPendencias className="order-4 md:order-none" />
          <CardDocumentos className="order-7 md:order-none" />
        </div>
        <div className="contents md:flex md:min-w-0 md:flex-1 md:flex-col md:gap-5">
          <CardRegistros className="order-3 md:order-none" />
          <CardTestes className="order-6 md:order-none" />
          <CardRelatorios className="order-5 md:order-none" />
        </div>
      </div>
    </>
  )
}

function AvisoMigracao() {
  return (
    <div role="status" className="mb-4 flex gap-3 rounded-xl bg-lilac px-4 py-3 text-[13px]">
      <Database className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
      <p>
        Falta atualizar o banco para o estágio funcionar. No Supabase, abra <b>SQL Editor</b>, cole o arquivo{' '}
        <code className="rounded bg-card px-1">supabase/migrations/0005_estagio.sql</code> e clique em <b>Run</b>.
      </p>
    </div>
  )
}

// ---------- horas ----------
function CardHoras({ className }: { className?: string }) {
  const { registrosEstagio, perfilEstagio } = useDados()
  const abrir = useAcoesRapidas()
  const r = resumoHoras(registrosEstagio, perfilEstagio)
  const pct = r.meta ? Math.min((r.feitas / r.meta) * 100, 100) : 0
  const batida = r.meta != null && r.faltam === 0

  return (
    <Card className={cn('p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <span className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-lilac text-primary">
            <Clock className="size-[18px]" strokeWidth={1.75} aria-hidden />
          </span>
          <span className="text-[15px] font-semibold">Horas de estágio</span>
        </span>
        <Button variant="ghost" size="icon" className="-mr-3 -mt-2" aria-label="Editar meta e dados do estágio" onClick={() => abrir('perfilEstagio')}>
          <Pencil className="size-4" strokeWidth={1.75} />
        </Button>
      </div>
      <p className="mt-3 text-sm tabular-nums">
        <span className="text-2xl font-semibold tracking-tight">{textoHoras(r.feitas)}</span>
        {r.meta ? <span className="text-muted-foreground"> de {textoHoras(r.meta)}</span> : null}
      </p>
      {r.meta ? (
        <>
          <Progress value={pct} className={cn('mt-2', batida && '[&>[data-slot=progress-indicator]]:bg-success')} aria-label={`${Math.round(pct)}% da meta de horas`} />
          <p className="mt-2 text-xs text-muted-foreground">
            {batida ? 'Meta de horas batida!' : `Faltam ${textoHoras(r.faltam ?? 0)}`} · {r.dias} {r.dias === 1 ? 'dia' : 'dias'}
          </p>
        </>
      ) : (
        <button type="button" onClick={() => abrir('perfilEstagio')} className="mt-1 min-h-11 text-left text-xs text-primary underline-offset-2 hover:underline">
          Definir a meta de horas do semestre
        </button>
      )}
      <Button className="mt-4 w-full" onClick={() => abrir({ tipo: 'registroEstagio', registro: 'registro' })}>
        <Plus strokeWidth={1.75} aria-hidden />
        Registrar dia
      </Button>
    </Card>
  )
}

// ---------- agenda ----------
function CardAgenda({ className }: { className?: string }) {
  const { eventos } = useDados()
  const abrir = useAcoesRapidas()
  const dias = agendaEstagio(eventos, 7)
  const hojeIso = iso(hoje())
  const rotulo = (d: string) => {
    if (d === hojeIso) return 'Hoje'
    if (d === iso(somarDias(hoje(), 1))) return 'Amanhã'
    const x = deIso(d)
    return `${DIAS_CURTOS[x.getDay()]}, ${x.getDate()} ${MESES_CURTOS[x.getMonth()]}`
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Agenda do estágio</CardTitle>
        <Button variant="outline" size="sm" onClick={() => abrir({ tipo: 'compromisso', repete: true, area: AREA })}>
          <Plus strokeWidth={1.75} aria-hidden />
          Horário
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {dias.length ? (
          dias.map((d) => (
            <div key={d.data}>
              <h3 className="mb-1 text-xs font-medium text-muted-foreground">{rotulo(d.data)}</h3>
              <AgendaDia itens={d.itens} aoAbrir={(c) => abrir({ tipo: 'compromisso', item: c.evento })} />
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">Nada nos próximos 7 dias. Cadastre os horários fixos do estágio e as supervisões.</p>
        )}
      </CardContent>
    </Card>
  )
}

// ---------- registros e supervisões ----------
function CardRegistros({ className }: { className?: string }) {
  const { registrosEstagio } = useDados()
  const abrir = useAcoesRapidas()
  const [filtro, setFiltro] = useState<'todos' | RegistroEstagio['tipo']>('todos')
  const [limite, setLimite] = useState(15)
  const lista = registrosEstagio
    .filter((r) => filtro === 'todos' || r.tipo === filtro)
    .sort((a, b) => b.data.localeCompare(a.data) || String(b.criado_em ?? '').localeCompare(String(a.criado_em ?? '')))

  const filtros = [
    { id: 'todos', titulo: 'Tudo' },
    { id: 'registro', titulo: 'Dias' },
    { id: 'supervisao', titulo: 'Supervisões' },
  ] as const

  return (
    <Card className={className}>
      <CardHeader className="flex-wrap">
        <CardTitle>Registros</CardTitle>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => abrir({ tipo: 'registroEstagio', registro: 'supervisao' })}>
            <Plus strokeWidth={1.75} aria-hidden />
            Supervisão
          </Button>
          <Button variant="outline" size="sm" onClick={() => abrir({ tipo: 'registroEstagio', registro: 'registro' })}>
            <Plus strokeWidth={1.75} aria-hidden />
            Dia
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div role="group" aria-label="Filtrar registros" className="flex gap-1.5">
          {filtros.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filtro === f.id}
              onClick={() => setFiltro(f.id)}
              className={cn(
                'min-h-11 rounded-xl border px-3 text-[13px] transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
                filtro === f.id ? 'border-primary bg-lilac-strong font-medium text-accent-foreground' : 'bg-card hover:bg-muted'
              )}
            >
              {f.titulo}
            </button>
          ))}
        </div>
        {lista.length ? (
          <ol className="-mx-2 flex flex-col">
            {lista.slice(0, limite).map((r) => {
              const d = deIso(r.data)
              const h = horasDe(r)
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => abrir({ tipo: 'registroEstagio', item: r })}
                    className="flex w-full gap-3 rounded-xl px-2 py-3 text-left hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                  >
                    <span className="flex w-11 shrink-0 flex-col items-center rounded-xl border bg-card py-1.5 leading-none">
                      <span className="text-[10px] font-medium uppercase text-muted-foreground">{MESES_CURTOS[d.getMonth()]}</span>
                      <span className="mt-1 text-base font-semibold tabular-nums">{String(d.getDate()).padStart(2, '0')}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        {r.tipo === 'supervisao' ? (
                          <span className="rounded-lg bg-lilac-strong px-2 py-0.5 font-medium text-accent-foreground">Supervisão</span>
                        ) : (
                          <span>{DIAS_CURTOS[d.getDay()]}</span>
                        )}
                        {h > 0 && (
                          <span className="tabular-nums">
                            {hhmm(r.entrada)}–{hhmm(r.saida)} · {textoHoras(h)}
                          </span>
                        )}
                      </span>
                      <span className={cn('mt-1 line-clamp-3 block whitespace-pre-line text-sm leading-snug', !r.texto && 'text-muted-foreground')}>{r.texto || 'Sem anotação'}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">
            {filtro === 'supervisao' ? 'Nenhuma supervisão registrada.' : 'Registre cada dia de estágio: o horário conta as horas e o texto vira material pro relatório.'}
          </p>
        )}
        {lista.length > limite && (
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setLimite((l) => l + 15)}>
            Ver mais antigos
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

// ---------- pendências (tarefas do estágio) ----------
function CardPendencias({ className }: { className?: string }) {
  const { tarefas, atualizar } = useDados()
  const abrir = useAcoesRapidas()
  const limite = somarDias(hoje(), -2).getTime()
  const lista = tarefas
    .filter((t) => t.area === AREA && (!t.concluida || !t.concluida_em || new Date(t.concluida_em).getTime() >= limite))
    .sort((a, b) => Number(a.concluida) - Number(b.concluida))

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Pendências</CardTitle>
        <Button variant="outline" size="sm" onClick={() => abrir({ tipo: 'tarefa', area: AREA })}>
          <Plus strokeWidth={1.75} aria-hidden />
          Nova
        </Button>
      </CardHeader>
      <CardContent>
        {lista.length ? (
          <Checklist
            itens={lista.map((t) => ({ id: t.id, titulo: t.titulo, feito: t.concluida }))}
            aoAlternar={(id) => {
              const t = tarefas.find((x) => x.id === id)
              if (t) atualizar('tasks', id, { concluida: !t.concluida })
            }}
            aoEditar={(id) => abrir({ tipo: 'tarefa', item: tarefas.find((t) => t.id === id) })}
          />
        ) : (
          <p className="text-sm text-muted-foreground">As pendências que você anotar na supervisão aparecem aqui.</p>
        )}
      </CardContent>
    </Card>
  )
}

// ---------- relatórios ----------
function CardRelatorios({ className }: { className?: string }) {
  const { relatoriosEstagio } = useDados()
  const abrir = useAcoesRapidas()
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Relatório</CardTitle>
        <Button variant="outline" size="sm" onClick={() => abrir('relatorio')}>
          <Plus strokeWidth={1.75} aria-hidden />
          Novo
        </Button>
      </CardHeader>
      <CardContent>
        {relatoriosEstagio.length ? (
          <ul className="-mx-2 flex flex-col">
            {relatoriosEstagio.map((r) => (
              <li key={r.id}>
                <Link
                  to={`/estagio/relatorio/${r.id}`}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-2 py-2 hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                >
                  <FileText className="size-[18px] shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.titulo}</span>
                    <span className="block text-xs text-muted-foreground">Editado em {new Date(r.atualizado_em).toLocaleDateString('pt-BR')}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Crie um relatório e o app monta o rascunho com seus registros, supervisões e testes do período.</p>
        )}
      </CardContent>
    </Card>
  )
}

// ---------- testes aplicados ----------
function CardTestes({ className }: { className?: string }) {
  const { testesAplicados, materias } = useDados()
  const abrir = useAcoesRapidas()
  const [limite, setLimite] = useState(8)
  const testes = [...testesAplicados].sort((a, b) => b.data.localeCompare(a.data))
  return (
    <Card className={className}>
      <CardHeader>
        <div>
          <CardTitle>Testes aplicados</CardTitle>
          {testesAplicados.length > 0 && <CardDescription className="mt-1">{testesAplicados.length} no total</CardDescription>}
        </div>
        <Button variant="outline" size="sm" onClick={() => abrir('teste')}>
          <Plus strokeWidth={1.75} aria-hidden />
          Teste
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {testesAplicados.length ? (
          <ul className="-mx-2 grid md:grid-cols-2 md:gap-x-4">
            {testes.slice(0, limite).map((t) => {
              const materia = materias.find((m) => m.id === t.subject_id)
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => abrir({ tipo: 'teste', item: t })}
                    className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                  >
                    <span className="w-12 shrink-0 text-xs tabular-nums text-muted-foreground">{deIso(t.data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        {t.teste}
                        {t.codigo && <span className="font-normal text-muted-foreground"> · {t.codigo}</span>}
                      </span>
                      {materia && <span className="block truncate text-xs text-muted-foreground">{materia.nome}</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Anote cada instrumento aplicado (BDI, WAIS, HTP…). Eles entram no relatório e ficam ligados à matéria.</p>
        )}
        {testesAplicados.length > limite && (
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setLimite((l) => l + 8)}>
            Ver mais
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

// ---------- documentos ----------
function CardDocumentos({ className }: { className?: string }) {
  const { documentosEstagio, atualizar, criarVarios, carregando } = useDados()
  const abrir = useAcoesRapidas()
  const [criando, setCriando] = useState(false)
  const feitos = documentosEstagio.filter((d) => d.feito).length

  async function sugerir() {
    setCriando(true)
    const ok = await criarVarios('internship_docs', DOCUMENTOS_SUGERIDOS.map((titulo) => ({ titulo, feito: false })))
    setCriando(false)
    if (ok) toast('Checklist criada')
  }

  return (
    <Card className={className}>
      <CardHeader>
        <div>
          <CardTitle>Documentos</CardTitle>
          {documentosEstagio.length > 0 && (
            <CardDescription className="mt-1">
              {feitos} de {documentosEstagio.length} prontos
            </CardDescription>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={() => abrir('documentoEstagio')}>
          <Plus strokeWidth={1.75} aria-hidden />
          Novo
        </Button>
      </CardHeader>
      <CardContent>
        {documentosEstagio.length ? (
          <>
            <Progress value={(feitos / documentosEstagio.length) * 100} className="mb-2" aria-label="Documentos prontos" />
            <Checklist
              itens={documentosEstagio.map((d) => {
                const n = d.prazo && !d.feito ? diasAte(d.prazo) : null
                const quando = n == null ? '' : n < 0 ? ' (atrasado)' : n === 0 ? ' (hoje)' : n <= 7 ? ` (em ${n} ${n === 1 ? 'dia' : 'dias'})` : ''
                return { id: d.id, titulo: d.titulo + quando, feito: d.feito }
              })}
              aoAlternar={(id) => {
                const d = documentosEstagio.find((x) => x.id === id)
                if (d) atualizar('internship_docs', id, { feito: !d.feito })
              }}
              aoEditar={(id) => abrir({ tipo: 'documentoEstagio', item: documentosEstagio.find((d) => d.id === id) })}
            />
          </>
        ) : (
          !carregando && (
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-muted-foreground">Monte a checklist do que precisa entregar e assinar.</p>
              <Button variant="outline" size="sm" onClick={sugerir} disabled={criando}>
                {criando ? 'Criando…' : 'Usar a lista sugerida'}
              </Button>
              <p className="text-xs text-muted-foreground">{DOCUMENTOS_SUGERIDOS.join(', ')}.</p>
            </div>
          )
        )}
      </CardContent>
    </Card>
  )
}
