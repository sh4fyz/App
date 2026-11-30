import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ChevronRight, Database, GraduationCap, Plus } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Topo, TituloPagina } from '@/components/layout/Topo'
import { useAcoesRapidas } from '@/components/layout/AcoesRapidas'
import { CardMaterial, CardProvas, CardRevisao } from '@/components/estudos/Cards'
import { useDados } from '@/data/dados'
import { MATERIAS_3_SEMESTRE, calcularMedia, numero } from '@/data/estudos'
import { TABELAS_ESTUDOS } from '@/data/tipos'
import { diasAte, faltam } from '@/lib/datas'
import { cn } from '@/lib/utils'

export default function Estudos() {
  const { faltando, online, materias, carregando } = useDados()
  const semBanco = online && faltando.some((t) => TABELAS_ESTUDOS.includes(t))

  return (
    <>
      <Topo>
        <TituloPagina titulo="Estudos" descricao="Matérias, provas e material didático" />
      </Topo>
      {semBanco && <AvisoMigracao />}
      {!carregando && materias.length === 0 ? (
        <ComecarMaterias />
      ) : (
        <div className="flex flex-col gap-4 md:grid md:grid-cols-3 md:items-start md:gap-5">
          <CardMaterias className="md:col-span-2" />
          <CardProvas />
          <CardRevisao className="md:col-span-2" />
          <CardMaterial className="md:row-span-2" />
        </div>
      )}
    </>
  )
}

export function AvisoMigracao() {
  return (
    <div role="status" className="mb-4 flex gap-3 rounded-xl bg-lilac px-4 py-3 text-[13px]">
      <Database className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
      <p>
        Falta atualizar o banco pra guardar arquivos, notas e o plano de revisão. No Supabase, abra <b>SQL Editor</b>, cole o arquivo{' '}
        <code className="rounded bg-card px-1">supabase/migrations/0003_estudos.sql</code> e clique em <b>Run</b>.
      </p>
    </div>
  )
}

function ComecarMaterias() {
  const { criar } = useDados()
  const abrir = useAcoesRapidas()
  const [criando, setCriando] = useState(false)

  async function criarTodas() {
    setCriando(true)
    let n = 0
    for (const nome of MATERIAS_3_SEMESTRE) if (await criar('subjects', { nome, semestre: '3º' })) n++
    setCriando(false)
    if (n) toast(`${n} matérias criadas`)
  }

  return (
    <Card className="flex flex-col items-start gap-3 p-6">
      <span className="grid size-11 place-items-center rounded-xl bg-lilac text-primary">
        <GraduationCap className="size-5" strokeWidth={1.75} aria-hidden />
      </span>
      <p className="text-[15px] font-semibold">Comece pelas matérias</p>
      <p className="max-w-prose text-sm text-muted-foreground">Já tenho a lista do 3º semestre. É só tocar pra criar todas de uma vez, e dá pra editar depois.</p>
      <ul className="flex flex-col gap-1 text-[13px] text-muted-foreground">
        {MATERIAS_3_SEMESTRE.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button onClick={criarTodas} disabled={criando}>
          {criando ? 'Criando…' : 'Criar as 8 matérias'}
        </Button>
        <Button variant="outline" onClick={() => abrir('materia')}>
          Criar uma por uma
        </Button>
      </div>
    </Card>
  )
}

function CardMaterias({ className }: { className?: string }) {
  const { materias, prazos, notasAvaliacao, revisoes } = useDados()
  const abrir = useAcoesRapidas()

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Matérias</CardTitle>
        <Button variant="outline" size="sm" onClick={() => abrir('materia')}>
          <Plus strokeWidth={1.75} aria-hidden />
          Matéria
        </Button>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2 lg:grid-cols-2">
          {materias.map((m) => {
            const prova = prazos.find((p) => p.subject_id === m.id && diasAte(p.data) >= 0)
            const notas = notasAvaliacao.filter((a) => a.subject_id === m.id)
            const media = notas.length ? calcularMedia(notas, Number(m.media_minima ?? 7)).media : null
            const revisar = revisoes.filter((r) => r.subject_id === m.id && !r.feito).length
            const detalhe = [
              prova ? `${prova.tipo === 'entrega' ? 'Entrega' : 'Prova'}: ${faltam(prova.data)}` : null,
              revisar ? `${revisar} pra revisar` : null,
            ].filter(Boolean)
            return (
              <li key={m.id}>
                <Link
                  to={`/estudos/${m.id}`}
                  className="flex min-h-14 items-center gap-3 rounded-xl border px-4 py-2.5 hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium leading-snug">{m.nome}</span>
                    <span className={cn('mt-0.5 block truncate text-xs', prova && diasAte(prova.data) <= 3 ? 'text-primary' : 'text-muted-foreground')}>
                      {detalhe.length ? detalhe.join(' · ') : 'Nada marcado'}
                    </span>
                  </span>
                  {media != null && (
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-semibold tabular-nums">{numero(media)}</span>
                      <span className="block text-[11px] text-muted-foreground">média</span>
                    </span>
                  )}
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}
