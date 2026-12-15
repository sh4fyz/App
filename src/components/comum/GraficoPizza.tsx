import { useState } from 'react'
import { cn } from '@/lib/utils'

/** Cores por categoria, sempre na mesma ordem (a cor segue a categoria, não a posição no ranking) */
export const CORES_CATEGORIAS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
export const COR_SEM_CATEGORIA = '#a1a1aa'

export type FatiaPizza = { id: string; nome: string; valor: number; cor: string }

type Props = {
  fatias: FatiaPizza[]
  formatar: (v: number) => string
  rotulo: string
  className?: string
}

const pct = (v: number, total: number) => `${Math.round((v / total) * 1000) / 10}`.replace('.', ',') + '%'

/** Rosca (pizza com furo) + legenda com nome, valor e porcentagem */
export function GraficoPizza({ fatias, formatar, rotulo, className }: Props) {
  const [ativa, setAtiva] = useState<string | null>(null)
  const total = fatias.reduce((s, f) => s + f.valor, 0)
  if (!total) return null

  const raio = 42
  const espessura = 16
  const volta = 2 * Math.PI * raio
  let acumulado = 0
  const destaque = fatias.find((f) => f.id === ativa)

  return (
    <div className={cn('flex flex-col items-center gap-4 sm:flex-row sm:items-center', className)}>
      <div className="relative size-40 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={rotulo}>
          {fatias.map((f) => {
            const tamanho = (f.valor / total) * volta
            const inicio = acumulado
            acumulado += tamanho
            return (
              <circle
                key={f.id}
                cx="50"
                cy="50"
                r={raio}
                fill="none"
                stroke={f.cor}
                strokeWidth={ativa === f.id ? espessura + 3 : espessura}
                // 2px de folga entre as fatias
                strokeDasharray={`${Math.max(tamanho - (fatias.length > 1 ? 1 : 0), 0.5)} ${volta}`}
                strokeDashoffset={-inicio}
                className="cursor-pointer transition-[stroke-width] duration-150"
                onMouseEnter={() => setAtiva(f.id)}
                onMouseLeave={() => setAtiva(null)}
              >
                <title>{`${f.nome}: ${formatar(f.valor)} (${pct(f.valor, total)})`}</title>
              </circle>
            )
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center" aria-hidden>
          <div className="max-w-24">
            <p className="truncate text-xs text-muted-foreground">{destaque ? destaque.nome : 'Total'}</p>
            <p className="text-sm font-semibold tabular-nums">{formatar(destaque ? destaque.valor : total)}</p>
            {destaque && <p className="text-xs tabular-nums text-muted-foreground">{pct(destaque.valor, total)}</p>}
          </div>
        </div>
      </div>

      <ul className="flex w-full min-w-0 flex-col gap-1" aria-label={rotulo}>
        {fatias.map((f) => (
          <li
            key={f.id}
            onMouseEnter={() => setAtiva(f.id)}
            onMouseLeave={() => setAtiva(null)}
            className={cn('flex items-center gap-2 rounded-lg px-1.5 py-1 text-[13px]', ativa === f.id && 'bg-muted/70')}
          >
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: f.cor }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{f.nome}</span>
            <span className="shrink-0 tabular-nums">{formatar(f.valor)}</span>
            <span className="w-11 shrink-0 text-right tabular-nums text-muted-foreground">{pct(f.valor, total)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
