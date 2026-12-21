import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Database } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { useDados } from '@/data/dados'
import { useFormatarValor } from '@/data/financas'
import { TABELAS_DESAFIO } from '@/data/tipos'
import { MESES_CURTOS, deIso, hoje, iso } from '@/lib/datas'
import { cn } from '@/lib/utils'

/** Ano do desafio e os valores da tabela: 120 ímpares de R$ 5 a R$ 245 (sem o 125), que somam R$ 15.000 */
const ANO = 2027
const VALORES = Array.from({ length: 121 }, (_, i) => 5 + i * 2).filter((v) => v !== 125)
const META = VALORES.reduce((s, v) => s + v, 0)

// ordem misturada, sempre a mesma (sorteio com semente fixa)
const MISTURADOS = (() => {
  let semente = ANO
  const sorteio = () => (semente = (semente * 16807) % 2147483647) / 2147483647
  return VALORES.map((v) => [v, sorteio()] as const)
    .sort((a, b) => a[1] - b[1])
    .map(([v]) => v)
})()

type Filtro = 'todas' | 'faltam' | 'feitas'
type Ordem = 'misturado' | 'crescente'

const curta = (dataIso: string) => {
  const d = deIso(dataIso)
  return `${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}`
}

function Segmentos<T extends string>({ rotulo, opcoes, valor, mudar }: { rotulo: string; opcoes: [T, string][]; valor: T; mudar: (v: T) => void }) {
  return (
    <div role="group" aria-label={rotulo} className="vidro flex gap-0.5 rounded-xl border p-0.5">
      {opcoes.map(([id, texto]) => (
        <button
          key={id}
          type="button"
          aria-pressed={valor === id}
          onClick={() => mudar(id)}
          className={cn(
            'min-h-10 rounded-[10px] px-3 text-[13px] font-medium transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
            valor === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          {texto}
        </button>
      ))}
    </div>
  )
}

export function Desafio() {
  const { desafio, faltando, online, criar, remover } = useDados()
  const r$ = useFormatarValor()
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [ordem, setOrdem] = useState<Ordem>('misturado')
  const [novo, setNovo] = useState<number | null>(null)
  const [ocupado, setOcupado] = useState<number | null>(null)

  const marcados = useMemo(() => new Map(desafio.filter((c) => c.ano === ANO).map((c) => [c.valor, c])), [desafio])
  const total = [...marcados.values()].reduce((s, c) => s + c.valor, 0)
  const pct = Math.min(total / META, 1)
  const falta = Math.max(META - total, 0)

  // ritmo até 31/12: quanto por semana
  const inicio = hoje() < new Date(ANO, 0, 1) ? new Date(ANO, 0, 1) : hoje()
  const semanas = Math.max(1, Math.ceil((new Date(ANO, 11, 31).getTime() - inicio.getTime()) / 6048e5))
  const casasFaltam = VALORES.length - marcados.size

  const porMes = Array<number>(12).fill(0)
  for (const c of marcados.values()) {
    const d = deIso(c.data)
    if (d.getFullYear() === ANO) porMes[d.getMonth()] += c.valor
  }
  const maiorMes = Math.max(...porMes, META / 12)
  const mesAtual = hoje().getFullYear() === ANO ? hoje().getMonth() : -1

  let lista = ordem === 'crescente' ? VALORES : MISTURADOS
  if (filtro === 'faltam') lista = lista.filter((v) => !marcados.has(v))
  if (filtro === 'feitas') lista = lista.filter((v) => marcados.has(v))
  const historico = [...marcados.values()].sort((a, b) => b.data.localeCompare(a.data) || b.valor - a.valor)

  async function marcar(valor: number, data = iso(hoje())) {
    setOcupado(valor)
    const feito = await criar('savings_challenge', { ano: ANO, valor, data })
    setOcupado(null)
    if (!feito) return
    setNovo(valor)
    return feito
  }

  async function tocar(valor: number) {
    if (ocupado != null) return
    const ja = marcados.get(valor)
    if (ja) {
      setOcupado(valor)
      const ok = await remover('savings_challenge', ja.id)
      setOcupado(null)
      if (ok)
        toast(`R$ ${valor} desmarcado`, {
          action: { label: 'Desfazer', onClick: () => marcar(valor, ja.data) },
        })
    } else {
      const feito = await marcar(valor)
      if (feito)
        toast(`R$ ${valor} guardado hoje`, {
          action: {
            label: 'Desfazer',
            onClick: () => remover('savings_challenge', feito.id),
          },
        })
    }
  }

  if (online && faltando.some((t) => TABELAS_DESAFIO.includes(t))) {
    return (
      <div role="status" className="flex gap-3 rounded-xl bg-lilac px-4 py-3 text-[13px]">
        <Database className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
        <p>
          Falta atualizar o banco para o desafio funcionar. No Supabase, abra <b>SQL Editor</b>, cole o arquivo{' '}
          <code className="rounded bg-card px-1">supabase/migrations/0007_desafio.sql</code> e clique em <b>Run</b>.
        </p>
      </div>
    )
  }

  return (
    <section aria-labelledby="titulo-desafio" className="flex flex-col gap-4">
      <div>
        <h2 id="titulo-desafio" className="text-xl font-semibold">
          Desafio {ANO}: {r$(META).replace(',00', '')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Toque no valor que você guardou. Ele fica verde e entra na conta.</p>
      </div>

      <Card className="gap-4 p-5" aria-live="polite">
        <div>
          <p className="text-xs text-muted-foreground">Guardado até agora</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
            {r$(total)} <span className="text-[15px] font-medium tracking-normal text-muted-foreground">de {r$(META)}</span>
          </p>
        </div>
        <Progress value={pct * 100} className="h-2.5 bg-lilac-strong" aria-label={`Desafio: ${Math.round(pct * 100)}%`} />
        <dl className="grid grid-cols-3 gap-3">
          {[
            [`${(pct * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`, 'do desafio'],
            [r$(falta), 'faltam'],
            [`${marcados.size} de ${VALORES.length}`, 'casinhas'],
          ].map(([valor, rotulo]) => (
            <div key={rotulo} className="min-w-0">
              <dd className="truncate text-[17px] font-semibold tabular-nums">{valor}</dd>
              <dt className="text-xs text-muted-foreground">{rotulo}</dt>
            </div>
          ))}
        </dl>
        <div aria-hidden>
          <div className="grid h-14 grid-cols-12 items-end gap-1">
            {porMes.map((v, i) => (
              <div
                key={i}
                title={`${MESES_CURTOS[i]}: ${r$(v)}`}
                className={cn('min-h-1 rounded-t-[4px]', i === mesAtual ? 'bg-primary' : 'bg-lilac-strong')}
                style={{ height: `${Math.max((v / maiorMes) * 100, 6)}%` }}
              />
            ))}
          </div>
          <div className="mt-1 grid grid-cols-12 gap-1 text-center text-[10px] text-muted-foreground">
            {MESES_CURTOS.map((m) => (
              <span key={m}>{m[0].toUpperCase()}</span>
            ))}
          </div>
        </div>
        <p className="rounded-xl bg-lilac px-3 py-2.5 text-[13px]">
          {falta === 0
            ? 'Desafio completo. Os R$ 15 mil estão guardados!'
            : `Pra fechar até 31 de dezembro: uns ${r$(Math.ceil(falta / semanas))} por semana, ou umas ${Math.ceil(casasFaltam / semanas)} casinhas.`}
        </p>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Segmentos<Filtro>
          rotulo="Mostrar"
          valor={filtro}
          mudar={setFiltro}
          opcoes={[
            ['todas', 'Todas'],
            ['faltam', 'Faltam'],
            ['feitas', 'Feitas'],
          ]}
        />
        <Segmentos<Ordem>
          rotulo="Ordem"
          valor={ordem}
          mudar={setOrdem}
          opcoes={[
            ['misturado', 'Misturado'],
            ['crescente', 'Menor → maior'],
          ]}
        />
      </div>

      <div className="flex flex-col gap-4 md:grid md:grid-cols-[minmax(0,1fr)_280px] md:items-start">
        {lista.length ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-2" aria-label="Valores do desafio">
            {lista.map((v) => {
              const c = marcados.get(v)
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={!!c}
                  aria-label={`R$ ${v}${c ? `, guardado em ${curta(c.data)}` : ''}`}
                  disabled={ocupado === v}
                  onClick={() => tocar(v)}
                  onAnimationEnd={() => setNovo(null)}
                  className={cn(
                    'grid min-h-[60px] place-content-center gap-px rounded-xl border bg-card px-1 text-[15px] font-semibold tabular-nums transition-[transform,background-color] hover:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none active:scale-95 disabled:opacity-60',
                    c && 'border-success/40 bg-success-soft text-success',
                    novo === v && 'motion-safe:animate-[pulse_0.4s_ease-out_1]',
                  )}
                >
                  {v}
                  {c && <span className="text-[11px] font-medium">{curta(c.data)}</span>}
                </button>
              )
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{filtro === 'feitas' ? 'Nenhum valor marcado ainda.' : 'Todas as casinhas estão marcadas!'}</p>
        )}

        <Card className="md:sticky md:top-4">
          <CardHeader>
            <CardTitle>Últimos depósitos</CardTitle>
          </CardHeader>
          <CardContent>
            {historico.length ? (
              <ul className="max-h-96 overflow-auto">
                {historico.slice(0, 30).map((c) => (
                  <li key={c.id} className="flex justify-between gap-2 border-b py-2 text-sm tabular-nums last:border-0">
                    <span className="text-muted-foreground">{curta(c.data)}</span>
                    <b className="font-medium">{r$(c.valor)}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nada marcado ainda.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
