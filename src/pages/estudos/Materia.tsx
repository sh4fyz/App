import { Link, useParams } from 'react-router'
import { ChevronLeft, Pencil } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Topo, TituloPagina } from '@/components/layout/Topo'
import { useAcoesRapidas } from '@/components/layout/AcoesRapidas'
import { CardAnotacoes, CardMaterial, CardNotas, CardProvas, CardRevisao } from '@/components/estudos/Cards'
import { useDados } from '@/data/dados'
import { numero } from '@/data/estudos'
import { TABELAS_ESTUDOS } from '@/data/tipos'
import { AvisoMigracao } from './Estudos'

export default function Materia() {
  const { id } = useParams()
  const { materias, carregando, faltando, online } = useDados()
  const abrir = useAcoesRapidas()
  const m = materias.find((x) => x.id === id)
  const semBanco = online && faltando.some((t) => TABELAS_ESTUDOS.includes(t))

  const voltar = (
    <Link to="/estudos" className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm text-muted-foreground hover:text-foreground">
      <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden />
      Estudos
    </Link>
  )

  if (!m) {
    return (
      <>
        {voltar}
        <Card className="p-6 text-sm text-muted-foreground">{carregando ? 'Carregando…' : 'Essa matéria não existe mais.'}</Card>
      </>
    )
  }

  const editar = (
    <Button variant="ghost" size="icon" aria-label="Editar matéria" onClick={() => abrir({ tipo: 'materia', item: m })}>
      <Pencil className="size-4" strokeWidth={1.75} />
    </Button>
  )

  return (
    <>
      {voltar}
      <Topo acoes={editar}>
        <div className="flex items-start gap-2">
          <div className="min-w-0">
            <TituloPagina titulo={m.nome} descricao={`${m.semestre ? `${m.semestre} semestre · ` : ''}média pra passar ${numero(Number(m.media_minima ?? 7))}`} />
          </div>
          <span className="-mt-2 hidden md:block">{editar}</span>
        </div>
      </Topo>
      {semBanco && <AvisoMigracao />}
      <div className="flex flex-col gap-4 md:grid md:grid-cols-3 md:items-start md:gap-5">
        <CardProvas materiaId={m.id} className="order-1 md:order-none" />
        <CardNotas materiaId={m.id} className="order-2 md:order-none" />
        <CardRevisao materiaId={m.id} className="order-3 md:order-none" />
        <CardAnotacoes materiaId={m.id} className="order-4 md:order-none md:col-span-2" />
        <CardMaterial materiaId={m.id} className="order-5 md:order-none" />
      </div>
    </>
  )
}
