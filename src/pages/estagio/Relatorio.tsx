import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { ChevronLeft, Copy, Sparkles, Trash2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Topo, TituloPagina } from '@/components/layout/Topo'
import { Campo, classeTexto } from '@/components/formularios/partes'
import { useDados } from '@/data/dados'
import { montarRascunho } from '@/data/estagio'
import { cn } from '@/lib/utils'

/** Página própria do relatório: editar o texto, montar o rascunho e copiar */
export default function Relatorio() {
  const { id } = useParams()
  const navegar = useNavigate()
  const dados = useDados()
  const rel = dados.relatoriosEstagio.find((r) => r.id === id)
  const [titulo, setTitulo] = useState(rel?.titulo ?? '')
  const [inicio, setInicio] = useState(rel?.inicio ?? '')
  const [fim, setFim] = useState(rel?.fim ?? '')
  const [texto, setTexto] = useState(rel?.texto ?? '')
  const [salvando, setSalvando] = useState(false)

  // quando os dados chegam do banco depois de abrir a página
  useEffect(() => {
    if (!rel) return
    setTitulo(rel.titulo)
    setInicio(rel.inicio ?? '')
    setFim(rel.fim ?? '')
    setTexto(rel.texto)
    // só ao trocar de relatório
  }, [rel?.id])

  const voltar = (
    <Link to="/estagio" className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm text-muted-foreground hover:text-foreground">
      <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden />
      Estágio
    </Link>
  )

  if (!rel) {
    return (
      <>
        {voltar}
        <Card className="p-6 text-sm text-muted-foreground">{dados.carregando ? 'Carregando…' : 'Esse relatório não existe mais.'}</Card>
      </>
    )
  }

  const mudou = titulo !== rel.titulo || inicio !== (rel.inicio ?? '') || fim !== (rel.fim ?? '') || texto !== rel.texto

  async function salvar() {
    if (!titulo.trim()) return toast('Dê um nome ao relatório.')
    if (inicio && fim && fim < inicio) return toast('O fim do período precisa ser depois do início.')
    setSalvando(true)
    const ok = await dados.atualizar('internship_reports', rel!.id, {
      titulo: titulo.trim(),
      inicio: inicio || null,
      fim: fim || null,
      texto,
      atualizado_em: new Date().toISOString(),
    })
    setSalvando(false)
    if (ok) toast('Relatório salvo')
  }

  function montar() {
    if (texto.trim() && !window.confirm('Montar o rascunho de novo? O texto atual vai ser substituído.')) return
    setTexto(
      montarRascunho({
        inicio: inicio || null,
        fim: fim || null,
        registros: dados.registrosEstagio,
        testes: dados.testesAplicados,
        documentos: dados.documentosEstagio,
        perfil: dados.perfilEstagio,
      })
    )
    toast('Rascunho montado. Revise e salve.')
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      toast('Texto copiado')
    } catch {
      toast('Não deu para copiar. Selecione o texto e copie à mão.')
    }
  }

  async function excluir() {
    if (!window.confirm(`Excluir o relatório "${rel!.titulo}"?`)) return
    if (await dados.remover('internship_reports', rel!.id)) {
      toast('Relatório excluído')
      navegar('/estagio')
    }
  }

  return (
    <>
      {voltar}
      <Topo>
        <TituloPagina titulo={rel.titulo} descricao={`Editado em ${new Date(rel.atualizado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`} />
      </Topo>

      <div className="flex flex-col gap-4 md:grid md:grid-cols-3 md:items-start md:gap-5">
        <Card className="flex flex-col gap-4 p-5 md:order-2">
          <Campo rotulo="Nome">{(i) => <Input id={i} value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={200} />}</Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="De">{(i) => <Input id={i} type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />}</Campo>
            <Campo rotulo="Até">{(i) => <Input id={i} type="date" value={fim} onChange={(e) => setFim(e.target.value)} />}</Campo>
          </div>
          <Button variant="outline" onClick={montar}>
            <Sparkles strokeWidth={1.75} aria-hidden />
            Montar rascunho com os registros
          </Button>
          <p className="-mt-2 text-xs text-muted-foreground">Junta os dias, as supervisões, os testes e os documentos do período num texto que você edita.</p>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={copiar} disabled={!texto}>
              <Copy strokeWidth={1.75} aria-hidden />
              Copiar
            </Button>
            <Button variant="ghost" size="icon" aria-label="Excluir relatório" className="text-destructive hover:bg-red-50 hover:text-destructive" onClick={excluir}>
              <Trash2 className="size-4" strokeWidth={1.75} />
            </Button>
          </div>
        </Card>

        <Card className="flex flex-col gap-3 p-5 md:order-1 md:col-span-2">
          <label htmlFor="texto-relatorio" className="text-[13px] font-medium">
            Texto
          </label>
          <textarea
            id="texto-relatorio"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className={cn(classeTexto, 'min-h-[55dvh] leading-relaxed')}
            placeholder="Escreva aqui ou toque em “Montar rascunho com os registros”."
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">
              {texto.trim() ? `${texto.trim().split(/\s+/).length} palavras` : 'Vazio'}
              {mudou && ' · alterações não salvas'}
            </span>
            <Button onClick={salvar} disabled={salvando || !mudou}>
              {salvando ? 'Salvando…' : mudou ? 'Salvar' : 'Salvo'}
            </Button>
          </div>
        </Card>
      </div>
    </>
  )
}
