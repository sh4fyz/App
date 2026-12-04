import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ChevronLeft, ChevronRight, Database, Eye, EyeOff, Pencil, Plus, Repeat } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Topo, TituloPagina } from '@/components/layout/Topo'
import { useAcoesRapidas } from '@/components/layout/AcoesRapidas'
import { useDados } from '@/data/dados'
import {
  CATEGORIAS_SUGERIDAS,
  diaNoMes,
  fixasParaLancar,
  gastosPorCategoria,
  mesDe,
  noMes,
  nomeDespesa,
  resumoDoMes,
  somarMeses,
  useFormatarValor,
  useOcultarValores,
} from '@/data/financas'
import { TABELAS_FINANCAS, type Despesa } from '@/data/tipos'
import { MESES, deIso, diasAte, hoje, iso } from '@/lib/datas'
import { cn } from '@/lib/utils'
import { CardBanco } from './CardBanco'

const ABAS = [
  { id: 'despesas', titulo: 'Despesas' },
  { id: 'planejamento', titulo: 'Planejamento' },
  { id: 'renda', titulo: 'Renda extra' },
  { id: 'metas', titulo: 'Metas' },
] as const
type Aba = (typeof ABAS)[number]['id']

const nomeMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number)
  const nome = MESES[m - 1]
  return `${nome[0].toUpperCase()}${nome.slice(1)}${a === hoje().getFullYear() ? '' : ` de ${a}`}`
}

export default function Financas() {
  const { faltando, online } = useDados()
  const semBanco = online && faltando.some((t) => TABELAS_FINANCAS.includes(t))
  const [params, setParams] = useSearchParams()
  const aba: Aba = (ABAS.find((a) => a.id === params.get('aba'))?.id ?? 'despesas') as Aba
  const [mes, setMes] = useState(() => mesDe(hoje()))
  const { oculto, alternar } = useOcultarValores()

  const trocarAba = (id: Aba) => setParams(id === 'despesas' ? {} : { aba: id }, { replace: true })

  return (
    <>
      <Topo>
        <TituloPagina titulo="Finanças" descricao="Despesas, planejamento, renda extra e metas" />
      </Topo>
      {semBanco && <AvisoMigracao />}

      <div className="mb-4 flex items-center gap-1">
        <Button variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => setMes((m) => somarMeses(m, -1))}>
          <ChevronLeft className="size-5" strokeWidth={1.75} />
        </Button>
        <h2 className="min-w-32 text-center text-[15px] font-semibold" aria-live="polite">
          {nomeMes(mes)}
        </h2>
        <Button variant="ghost" size="icon" aria-label="Próximo mês" onClick={() => setMes((m) => somarMeses(m, 1))}>
          <ChevronRight className="size-5" strokeWidth={1.75} />
        </Button>
        {mes !== mesDe(hoje()) && (
          <Button variant="link" size="sm" onClick={() => setMes(mesDe(hoje()))}>
            Voltar pra hoje
          </Button>
        )}
        <Button variant="ghost" size="icon" className="ml-auto" aria-pressed={oculto} aria-label={oculto ? 'Mostrar valores' : 'Esconder valores'} onClick={alternar}>
          {oculto ? <EyeOff className="size-5" strokeWidth={1.75} /> : <Eye className="size-5" strokeWidth={1.75} />}
        </Button>
      </div>

      <Resumo mes={mes} />

      <div role="tablist" aria-label="Áreas das finanças" className="vidro my-5 grid grid-cols-2 gap-1 rounded-2xl border p-1 md:grid-cols-4">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            id={`aba-${a.id}`}
            aria-selected={aba === a.id}
            aria-controls="painel-financas"
            onClick={() => trocarAba(a.id)}
            className={cn(
              'min-h-11 whitespace-nowrap rounded-xl px-3 text-sm font-medium transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
              aba === a.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            {a.titulo}
          </button>
        ))}
      </div>

      <div id="painel-financas" role="tabpanel" aria-labelledby={`aba-${aba}`}>
        {aba === 'despesas' && <AbaDespesas mes={mes} />}
        {aba === 'planejamento' && <AbaPlanejamento mes={mes} />}
        {aba === 'renda' && <AbaRenda mes={mes} />}
        {aba === 'metas' && <AbaMetas />}
      </div>
    </>
  )
}

function AvisoMigracao() {
  return (
    <div role="status" className="mb-4 flex gap-3 rounded-xl bg-lilac px-4 py-3 text-[13px]">
      <Database className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
      <p>
        Falta atualizar o banco para as finanças funcionarem. No Supabase, abra <b>SQL Editor</b>, cole o arquivo{' '}
        <code className="rounded bg-card px-1">supabase/migrations/0004_financas.sql</code> e clique em <b>Run</b>.
      </p>
    </div>
  )
}

// ---------- resumo do mês ----------
function Resumo({ mes }: { mes: string }) {
  const dados = useDados()
  const abrir = useAcoesRapidas()
  const r$ = useFormatarValor()
  const r = resumoDoMes(mes, dados)

  const bloco = (rotulo: string, valor: number, detalhe: React.ReactNode, destaque = false) => (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p className={cn('mt-1 truncate text-xl font-semibold tabular-nums tracking-tight md:text-2xl', destaque && valor < 0 && 'text-destructive')}>{r$(valor)}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detalhe}</p>
    </div>
  )

  return (
    <Card className="p-5">
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-3">
        {bloco(
          'Entrou',
          r.entrou,
          <button type="button" onClick={() => abrir('salario')} className="inline-flex min-h-6 items-center gap-1 rounded-md underline-offset-2 hover:text-foreground hover:underline">
            {r.salario ? `Salário ${r$(r.salario)}` : 'Cadastrar salário'}
            <Pencil className="size-3" strokeWidth={1.75} aria-hidden />
          </button>
        )}
        {bloco('Saiu', r.pago, r.aPagar ? `${r$(r.aPagar)} ainda a pagar` : 'Nada a pagar')}
        <div className="col-span-2 md:col-span-1">{bloco('Sobra', r.sobra, 'Contando o que ainda falta pagar', true)}</div>
      </div>
    </Card>
  )
}

// ---------- despesas ----------
function rotuloVencimento(x: Despesa) {
  if (!x.vencimento) return ''
  const n = diasAte(x.vencimento)
  if (x.pago) return `Pago${x.pago_em ? ` dia ${deIso(x.pago_em).getDate()}` : ''}`
  if (n < 0) return n === -1 ? 'Venceu ontem' : `Venceu há ${-n} dias`
  if (n === 0) return 'Vence hoje'
  if (n === 1) return 'Vence amanhã'
  return `Vence dia ${deIso(x.vencimento).getDate()}`
}

function LinhaDespesa({ x }: { x: Despesa }) {
  const { categoriasFin, atualizar } = useDados()
  const abrir = useAcoesRapidas()
  const r$ = useFormatarValor()
  const cat = categoriasFin.find((c) => c.id === x.categoria_id)
  const atrasada = !x.pago && !!x.vencimento && diasAte(x.vencimento) < 0

  async function pagar() {
    if (await atualizar('expenses', x.id, { pago: true, pago_em: iso(hoje()) })) {
      toast(`${nomeDespesa(x)} paga`, { action: { label: 'Desfazer', onClick: () => atualizar('expenses', x.id, { pago: false, pago_em: null }) } })
    }
  }

  return (
    <li className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => abrir({ tipo: 'despesa', item: x })}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl py-2 pr-2 text-left hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium leading-snug">{nomeDespesa(x)}</span>
          <span className={cn('mt-0.5 block text-xs text-muted-foreground', atrasada && 'font-medium text-destructive')}>
            {rotuloVencimento(x)}
            {cat ? ` · ${cat.nome}` : ''}
            {x.origem === 'banco' && ' · do banco'}
          </span>
        </span>
        <span className="shrink-0 text-sm font-medium tabular-nums">{r$(x.valor)}</span>
      </button>
      {!x.pago && (
        <Button variant="outline" size="sm" onClick={pagar} aria-label={`Marcar ${nomeDespesa(x)} como paga`}>
          Pagar
        </Button>
      )}
    </li>
  )
}

function AbaDespesas({ mes }: { mes: string }) {
  const dados = useDados()
  const abrir = useAcoesRapidas()
  const [verPagas, setVerPagas] = useState(false)
  const doMes = dados.despesas.filter((x) => noMes(x.vencimento, mes))
  // atrasadas de meses anteriores aparecem no mês atual para não serem esquecidas
  const atrasadasAntes = mes === mesDe(hoje()) ? dados.despesas.filter((x) => !x.pago && x.vencimento && x.vencimento < `${mes}-01`) : []
  const abertas = [...atrasadasAntes, ...doMes.filter((x) => !x.pago)]
  const pagas = doMes.filter((x) => x.pago)
  const dataPadrao = mes === mesDe(hoje()) ? iso(hoje()) : `${mes}-01`

  return (
    <div className="flex flex-col gap-4 md:grid md:grid-cols-3 md:items-start md:gap-5">
      <div className="contents md:col-span-2 md:flex md:flex-col md:gap-5">
      <Card>
        <CardHeader>
          <CardTitle>Em aberto</CardTitle>
          <Button variant="outline" size="sm" onClick={() => abrir({ tipo: 'despesa', data: dataPadrao })}>
            <Plus strokeWidth={1.75} aria-hidden />
            Despesa
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {abertas.length ? (
            <ul className="-mx-2 flex flex-col px-2">
              {abertas.map((x) => (
                <LinhaDespesa key={x.id} x={x} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhuma conta em aberto neste mês.</p>
          )}
          {pagas.length > 0 && (
            <div className="border-t pt-2">
              <button
                type="button"
                aria-expanded={verPagas}
                onClick={() => setVerPagas((v) => !v)}
                className="-ml-2 flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-[13px] text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                <ChevronRight className={cn('size-4 transition-transform', verPagas && 'rotate-90')} strokeWidth={1.75} aria-hidden />
                {pagas.length} {pagas.length === 1 ? 'paga' : 'pagas'} neste mês
              </button>
              {verPagas && (
                <ul className="-mx-2 flex flex-col px-2">
                  {pagas.map((x) => (
                    <LinhaDespesa key={x.id} x={x} />
                  ))}
                </ul>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <CardContasFixas mes={mes} className="order-last md:order-none" />
      </div>
      <div className="contents md:flex md:flex-col md:gap-5">
        <CardBanco />
        <CardGastos mes={mes} />
      </div>
    </div>
  )
}

function CardContasFixas({ mes, className }: { mes: string; className?: string }) {
  const { contasFixas, despesas, criarVarios } = useDados()
  const abrir = useAcoesRapidas()
  const r$ = useFormatarValor()
  const [lancando, setLancando] = useState(false)
  const faltam = fixasParaLancar(mes, contasFixas, despesas)
  const total = contasFixas.filter((c) => c.ativa).reduce((s, c) => s + c.valor, 0)

  async function lancar() {
    setLancando(true)
    const criadas = await criarVarios(
      'expenses',
      faltam.map((c) => ({ descricao: c.descricao, valor: c.valor, categoria_id: c.categoria_id, vencimento: diaNoMes(mes, c.dia_vencimento), fixed_bill_id: c.id, pago: false }))
    )
    setLancando(false)
    if (criadas) toast(`${criadas.length} ${criadas.length === 1 ? 'conta lançada' : 'contas lançadas'} em ${nomeMes(mes).toLowerCase()}`)
  }

  return (
    <Card className={className}>
      <CardHeader className="flex-wrap">
        <div>
          <CardTitle>Contas fixas e assinaturas</CardTitle>
          {total > 0 && <CardDescription className="mt-1">{r$(total)} por mês</CardDescription>}
        </div>
        <Button variant="outline" size="sm" onClick={() => abrir('contaFixa')}>
          <Plus strokeWidth={1.75} aria-hidden />
          Conta fixa
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {faltam.length > 0 && (
          <Button onClick={lancar} disabled={lancando} className="self-start">
            <Repeat strokeWidth={1.75} aria-hidden />
            {lancando ? 'Lançando…' : `Lançar ${faltam.length === 1 ? 'a conta fixa' : `as ${faltam.length} contas fixas`} de ${nomeMes(mes).toLowerCase()}`}
          </Button>
        )}
        {contasFixas.length ? (
          <ul className="-mx-2 flex flex-col px-2">
            {contasFixas.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => abrir({ tipo: 'contaFixa', item: c })}
                  className={cn(
                    'flex min-h-11 w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
                    !c.ativa && 'opacity-60'
                  )}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-lilac text-[13px] font-semibold tabular-nums text-accent-foreground" aria-label={`Dia ${c.dia_vencimento}`}>
                    {c.dia_vencimento}
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    {c.descricao}
                    {!c.ativa && <span className="block text-xs text-muted-foreground">Cancelada</span>}
                  </span>
                  <span className="shrink-0 text-sm tabular-nums">{r$(c.valor)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Cadastre aluguel, internet, streaming… e lance todas no mês com um toque.</p>
        )}
      </CardContent>
    </Card>
  )
}

/** Barras horizontais: uma série (gasto por categoria), cor única, nome e valor escritos */
function CardGastos({ mes, className }: { mes: string; className?: string }) {
  const { despesas, categoriasFin } = useDados()
  const r$ = useFormatarValor()
  const lista = gastosPorCategoria(
    despesas.filter((x) => noMes(x.vencimento, mes)),
    categoriasFin
  )
  const maior = Math.max(...lista.map((l) => l.total), 1)
  const total = lista.reduce((s, l) => s + l.total, 0)

  return (
    <Card className={className}>
      <CardHeader>
        <div>
          <CardTitle>Gastos por categoria</CardTitle>
          {total > 0 && <CardDescription className="mt-1">{r$(total)} no mês, pagos e a pagar</CardDescription>}
        </div>
      </CardHeader>
      <CardContent>
        {lista.length ? (
          <ul className="flex flex-col gap-3" aria-label="Gastos por categoria">
            {lista.map((l) => (
              <li key={l.id ?? 'sem'} title={`${l.nome}: ${r$(l.total)} (${Math.round((l.total / total) * 100)}%)`}>
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate">{l.nome}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{r$(l.total)}</span>
                </div>
                <div className="mt-1.5 h-2 w-full" aria-hidden>
                  <div className="h-full rounded-r-[4px] bg-primary" style={{ width: `${Math.max((l.total / maior) * 100, 2)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Os gastos do mês aparecem aqui, separados por categoria.</p>
        )}
      </CardContent>
    </Card>
  )
}

// ---------- planejamento ----------
function AbaPlanejamento({ mes }: { mes: string }) {
  const { categoriasFin, despesas, criarVarios, carregando } = useDados()
  const abrir = useAcoesRapidas()
  const r$ = useFormatarValor()
  const [criando, setCriando] = useState(false)
  const gastos = gastosPorCategoria(
    despesas.filter((x) => noMes(x.vencimento, mes)),
    categoriasFin
  )
  const gastoDe = (id: string) => gastos.find((g) => g.id === id)?.total ?? 0
  const comLimite = categoriasFin.filter((c) => c.orcamento != null && c.orcamento > 0)
  const semLimite = categoriasFin.filter((c) => !(c.orcamento != null && c.orcamento > 0))
  const planejado = comLimite.reduce((s, c) => s + (c.orcamento ?? 0), 0)
  const gastoPlanejado = comLimite.reduce((s, c) => s + gastoDe(c.id), 0)

  async function sugerir() {
    setCriando(true)
    const ok = await criarVarios('finance_categories', CATEGORIAS_SUGERIDAS.map((nome) => ({ nome, orcamento: null })))
    setCriando(false)
    if (ok) toast('Categorias criadas. Toque numa delas para definir o limite.')
  }

  if (!carregando && categoriasFin.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-3 p-6">
        <p className="text-[15px] font-semibold">Comece pelas categorias</p>
        <p className="max-w-prose text-sm text-muted-foreground">Elas separam os gastos e recebem um limite por mês. Dá pra usar as sugeridas e editar depois.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={sugerir} disabled={criando}>
            {criando ? 'Criando…' : 'Usar as sugeridas'}
          </Button>
          <Button variant="outline" onClick={() => abrir('categoriaFin')}>
            Criar do zero
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Sugeridas: {CATEGORIAS_SUGERIDAS.join(', ')}.</p>
      </Card>
    )
  }

  const linha = (id: string, nome: string, orcamento: number | null) => {
    const gasto = gastoDe(id)
    const pct = orcamento ? (gasto / orcamento) * 100 : 0
    const estourou = orcamento != null && gasto > orcamento
    const cat = categoriasFin.find((c) => c.id === id)!
    return (
      <li key={id}>
        <button
          type="button"
          onClick={() => abrir({ tipo: 'categoriaFin', item: cat })}
          className="flex min-h-11 w-full flex-col gap-2 rounded-xl px-2 py-2.5 text-left hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
        >
          <span className="flex w-full items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-sm font-medium">{nome}</span>
            <span className={cn('shrink-0 text-xs tabular-nums text-muted-foreground', estourou && 'font-medium text-destructive')}>
              {orcamento ? `${r$(gasto)} de ${r$(orcamento)}` : r$(gasto)}
            </span>
          </span>
          {orcamento != null && orcamento > 0 && (
            <>
              <Progress value={Math.min(pct, 100)} aria-label={`${nome}: ${Math.round(pct)}% do limite`} className={cn(estourou && '[&>[data-slot=progress-indicator]]:bg-destructive')} />
              <span className={cn('text-xs text-muted-foreground', estourou && 'text-destructive')}>
                {estourou ? `Passou ${r$(gasto - orcamento)} do limite` : `Sobram ${r$(orcamento - gasto)}`}
              </span>
            </>
          )}
        </button>
      </li>
    )
  }

  return (
    <div className="flex flex-col gap-4 md:grid md:grid-cols-3 md:items-start md:gap-5">
      <Card className="md:col-span-2">
        <CardHeader>
          <div>
            <CardTitle>Limites do mês</CardTitle>
            {planejado > 0 && (
              <CardDescription className="mt-1">
                {r$(gastoPlanejado)} de {r$(planejado)} planejados
              </CardDescription>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={() => abrir('categoriaFin')}>
            <Plus strokeWidth={1.75} aria-hidden />
            Categoria
          </Button>
        </CardHeader>
        <CardContent>
          {comLimite.length ? (
            <ul className="-mx-2 flex flex-col">{comLimite.map((c) => linha(c.id, c.nome, c.orcamento))}</ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhuma categoria com limite. Toque numa categoria abaixo para definir quanto pode gastar por mês.</p>
          )}
        </CardContent>
      </Card>
      {semLimite.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Sem limite</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="-mx-2 flex flex-col">{semLimite.map((c) => linha(c.id, c.nome, null))}</ul>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ---------- renda extra ----------
function AbaRenda({ mes }: { mes: string }) {
  const { rendas } = useDados()
  const abrir = useAcoesRapidas()
  const r$ = useFormatarValor()
  const doMes = rendas.filter((r) => noMes(r.data, mes))
  const total = doMes.reduce((s, r) => s + r.valor, 0)

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <div>
          <CardTitle>Vendas e freelas</CardTitle>
          <CardDescription className="mt-1">
            {doMes.length ? `${r$(total)} em ${nomeMes(mes).toLowerCase()}` : `Nada registrado em ${nomeMes(mes).toLowerCase()}`}
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => abrir('renda')}>
          <Plus strokeWidth={1.75} aria-hidden />
          Entrada
        </Button>
      </CardHeader>
      <CardContent>
        {doMes.length ? (
          <ul className="-mx-2 flex flex-col">
            {doMes.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => abrir({ tipo: 'renda', item: r })}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                >
                  <span className="w-9 shrink-0 text-xs tabular-nums text-muted-foreground">dia {deIso(r.data).getDate()}</span>
                  <span className="min-w-0 flex-1 text-sm">{r.descricao}</span>
                  <span className="shrink-0 text-sm font-medium tabular-nums text-green-700">+{r$(r.valor)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Registre cada venda de docinhos ou freela. O total entra no resumo do mês.</p>
        )}
      </CardContent>
    </Card>
  )
}

// ---------- metas ----------
function AbaMetas() {
  const { metas } = useDados()
  const abrir = useAcoesRapidas()
  const r$ = useFormatarValor()

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => abrir('meta')}>
          <Plus strokeWidth={1.75} aria-hidden />
          Meta
        </Button>
      </div>
      {metas.length ? (
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {metas.map((m) => {
            const pct = Math.min((m.guardado / m.alvo) * 100, 100)
            const falta = Math.max(m.alvo - m.guardado, 0)
            const dias = m.prazo ? diasAte(m.prazo) : null
            const meses = dias != null && dias > 0 ? Math.max(Math.ceil(dias / 30), 1) : null
            const pronta = falta === 0
            return (
              <li key={m.id}>
                <Card className={cn('flex h-full flex-col gap-3 p-5', pronta && 'border-transparent bg-success-soft')}>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[15px] font-semibold leading-snug">{m.nome}</h3>
                    <Button variant="ghost" size="icon" className="-mr-3 -mt-3" aria-label={`Editar ${m.nome}`} onClick={() => abrir({ tipo: 'meta', item: m })}>
                      <Pencil className="size-4" strokeWidth={1.75} />
                    </Button>
                  </div>
                  <div>
                    <p className="text-sm tabular-nums">
                      <span className="text-xl font-semibold">{r$(m.guardado)}</span> <span className="text-muted-foreground">de {r$(m.alvo)}</span>
                    </p>
                    <Progress value={pct} className={cn('mt-2', pronta && '[&>[data-slot=progress-indicator]]:bg-success')} aria-label={`${m.nome}: ${Math.round(pct)}%`} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {pronta
                      ? 'Meta batida!'
                      : dias == null
                        ? `Faltam ${r$(falta)}`
                        : dias < 0
                          ? `O prazo passou. Faltam ${r$(falta)}`
                          : `Faltam ${r$(falta)}, uns ${r$(falta / (meses ?? 1))} por mês até ${deIso(m.prazo!).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '')}`}
                  </p>
                  <Button variant={pronta ? 'outline' : 'default'} className="mt-auto" onClick={() => abrir({ tipo: 'guardar', item: m })}>
                    {pronta ? 'Mexer na caixinha' : 'Guardar'}
                  </Button>
                </Card>
              </li>
            )
          })}
        </ul>
      ) : (
        <Card className="p-6">
          <p className="text-sm text-muted-foreground">Crie uma caixinha para juntar dinheiro: viagem, reserva de emergência, notebook novo…</p>
        </Card>
      )}
    </div>
  )
}
