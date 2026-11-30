import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { FileText } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { useAuth } from '@/auth/AuthProvider'
import { useDados } from '@/data/dados'
import { CATEGORIAS, LIMITE_ARQUIVO, apagarArquivo, enviarArquivo, sugerirDestino, tamanhoLegivel, tipoPorNome } from '@/data/estudos'
import type { Avaliacao, CategoriaMaterial, ItemRevisao, Materia, Material } from '@/data/tipos'
import { diasAte } from '@/lib/datas'
import { Campo, Escolha, Rodape, classeSelect } from './partes'

type Base<T> = { item?: T; aoTerminar: () => void; aoVoltar?: () => void }

const confirmar = (nome: string) => window.confirm(`Excluir "${nome}"?`)
const lerNumero = (v: FormDataEntryValue | null) => {
  const s = String(v ?? '').trim().replace(',', '.')
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

function SeletorMateria({ valor, rotulo = 'Matéria', opcional = true }: { valor?: string | null; rotulo?: string; opcional?: boolean }) {
  const { materias } = useDados()
  return (
    <Campo rotulo={rotulo}>
      {(id) => (
        <select id={id} name="materia" defaultValue={valor ?? ''} required={!opcional} className={classeSelect}>
          {opcional && <option value="">Nenhuma</option>}
          {materias.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
      )}
    </Campo>
  )
}

// ---------- matéria ----------
export function FormMateria({ item, aoTerminar, aoVoltar }: Base<Materia>) {
  const { criar, atualizar, remover } = useDados()
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const valores = { nome: String(fd.get('nome')).trim(), semestre: String(fd.get('semestre') ?? '').trim() || null, media_minima: lerNumero(fd.get('media')) ?? 7 }
    if (!valores.nome) return
    setSalvando(true)
    const ok = item ? await atualizar('subjects', item.id, valores) : !!(await criar('subjects', valores))
    setSalvando(false)
    if (ok) {
      toast(item ? 'Matéria salva' : 'Matéria criada')
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo rotulo="Nome">{(id) => <Input id={id} name="nome" required autoFocus={!item} autoComplete="off" defaultValue={item?.nome} placeholder="Ex: Psicologia Social II" />}</Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Semestre">{(id) => <Input id={id} name="semestre" autoComplete="off" defaultValue={item?.semestre ?? '3º'} placeholder="3º" />}</Campo>
        <Campo rotulo="Média pra passar">{(id) => <Input id={id} name="media" inputMode="decimal" defaultValue={String(item?.media_minima ?? 7).replace('.', ',')} />}</Campo>
      </div>
      <Rodape
        salvando={salvando}
        aoVoltar={aoVoltar}
        aoExcluir={item ? async () => confirmar(item.nome) && (await remover('subjects', item.id)) && (toast('Matéria excluída'), aoTerminar()) : undefined}
      />
      {item && <p className="-mt-2 text-xs text-muted-foreground">Ao excluir, somem junto as notas, a revisão, as anotações e o material dela.</p>}
    </form>
  )
}

// ---------- aula pra revisar ----------
export function FormRevisao({ item, aoTerminar, aoVoltar, materiaId, provaId }: Base<ItemRevisao> & { materiaId?: string; provaId?: string }) {
  const { criar, atualizar, remover, prazos } = useDados()
  const [salvando, setSalvando] = useState(false)
  const materia = item?.subject_id ?? materiaId ?? null
  const provas = prazos.filter((p) => p.tipo === 'prova' && diasAte(p.data) >= 0 && (!materia || p.subject_id === materia))

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const examId = String(fd.get('prova') || '') || null
    const subjectId = String(fd.get('materia') ?? materia ?? '') || prazos.find((p) => p.id === examId)?.subject_id || null
    const valores = { titulo: String(fd.get('titulo')).trim(), exam_id: examId, subject_id: subjectId }
    if (!valores.titulo) return
    setSalvando(true)
    const ok = item ? await atualizar('review_items', item.id, valores) : !!(await criar('review_items', { ...valores, feito: false }))
    setSalvando(false)
    if (ok) {
      toast(item ? 'Revisão salva' : 'Aula adicionada à revisão')
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo rotulo="Aula ou assunto">{(id) => <Input id={id} name="titulo" required autoFocus={!item} autoComplete="off" defaultValue={item?.titulo} placeholder="Ex: Aula 5, teorias da atitude" />}</Campo>
      {!materiaId && <SeletorMateria valor={materia} />}
      {provas.length > 0 && (
        <Campo rotulo="Pra qual prova (opcional)">
          {(id) => (
            <select id={id} name="prova" defaultValue={item?.exam_id ?? provaId ?? ''} className={classeSelect}>
              <option value="">Nenhuma</option>
              {provas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.titulo}
                </option>
              ))}
            </select>
          )}
        </Campo>
      )}
      <Rodape
        salvando={salvando}
        aoVoltar={aoVoltar}
        aoExcluir={item ? async () => confirmar(item.titulo) && (await remover('review_items', item.id)) && (toast('Excluído da revisão'), aoTerminar()) : undefined}
      />
    </form>
  )
}

// ---------- avaliação (nota e peso) ----------
export function FormAvaliacao({ item, aoTerminar, aoVoltar, materiaId }: Base<Avaliacao> & { materiaId: string }) {
  const { criar, atualizar, remover } = useDados()
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const valores = {
      titulo: String(fd.get('titulo')).trim(),
      peso: lerNumero(fd.get('peso')) ?? 1,
      nota: lerNumero(fd.get('nota')),
      nota_max: lerNumero(fd.get('max')) ?? 10,
    }
    if (!valores.titulo) return
    if (valores.peso <= 0 || valores.nota_max <= 0 || (valores.nota != null && (valores.nota < 0 || valores.nota > valores.nota_max))) {
      toast('Confere os números: a nota vai de 0 até a nota máxima, e o peso tem que ser maior que 0.')
      return
    }
    setSalvando(true)
    const ok = item ? await atualizar('grades', item.id, valores) : !!(await criar('grades', { ...valores, subject_id: materiaId }))
    setSalvando(false)
    if (ok) {
      toast(item ? 'Nota salva' : 'Avaliação adicionada')
      aoTerminar()
    }
  }

  const num = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo rotulo="Avaliação">{(id) => <Input id={id} name="titulo" required autoFocus={!item} autoComplete="off" defaultValue={item?.titulo} placeholder="Ex: P1, seminário, trabalho final" />}</Campo>
      <div className="grid grid-cols-3 gap-3">
        <Campo rotulo="Nota">{(id) => <Input id={id} name="nota" inputMode="decimal" defaultValue={num(item?.nota)} placeholder="—" />}</Campo>
        <Campo rotulo="Vale">{(id) => <Input id={id} name="max" inputMode="decimal" defaultValue={num(item?.nota_max ?? 10)} />}</Campo>
        <Campo rotulo="Peso">{(id) => <Input id={id} name="peso" inputMode="decimal" defaultValue={num(item?.peso ?? 1)} />}</Campo>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">Deixe a nota vazia se ainda não saiu. O app calcula quanto você precisa tirar.</p>
      <Rodape
        salvando={salvando}
        aoVoltar={aoVoltar}
        aoExcluir={item ? async () => confirmar(item.titulo) && (await remover('grades', item.id)) && (toast('Avaliação excluída'), aoTerminar()) : undefined}
      />
    </form>
  )
}

// ---------- material didático ----------
/**
 * Arquivo novo: mostra a sugestão de onde ele vai (matéria, aula/trabalho/livro) para confirmar.
 * Link: nome + endereço. Item existente: muda destino, Drive e nome.
 */
export function FormMaterial({ item, arquivo, aoTerminar, aoVoltar, materiaId }: Base<Material> & { arquivo?: File; materiaId?: string }) {
  const { criar, atualizar, remover, materias } = useDados()
  const { sessao } = useAuth()
  const [salvando, setSalvando] = useState(false)
  const sugestao = arquivo ? sugerirDestino(arquivo, materias) : null
  const [categoria, setCategoria] = useState<CategoriaMaterial>(item?.categoria ?? sugestao?.categoria ?? 'materia')
  const [paraDrive, setParaDrive] = useState(item?.para_drive ?? false)
  const ehLink = !arquivo && !item?.caminho
  const materiaSugerida = item ? item.subject_id : (materiaId ?? sugestao?.subjectId ?? null)
  const adivinhou = !!sugestao && !materiaId && !!sugestao.subjectId

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const titulo = String(fd.get('titulo')).trim()
    const subject_id = String(fd.get('materia') || '') || null
    const url = ehLink ? String(fd.get('url') ?? '').trim() : null
    const drive_url = String(fd.get('drive') ?? '').trim() || null
    if (!titulo) return
    if (arquivo && arquivo.size > LIMITE_ARQUIVO) return toast('Arquivo grande demais (limite de 50 MB).')
    if (url !== null && !/^https?:\/\//i.test(url)) return toast('O link precisa começar com http:// ou https://')
    if (drive_url && !/^https?:\/\//i.test(drive_url)) return toast('O link do Drive precisa começar com https://')

    setSalvando(true)
    const valores = { titulo, subject_id, categoria, para_drive: paraDrive, drive_url }
    let ok = false
    if (item) {
      ok = await atualizar('materials', item.id, ehLink ? { ...valores, url } : valores)
    } else if (arquivo) {
      if (!navigator.onLine || !sessao) {
        setSalvando(false)
        return toast('Sem internet. Pra guardar arquivo precisa de conexão.')
      }
      const caminho = await enviarArquivo(sessao.user.id, arquivo)
      if (!caminho) {
        setSalvando(false)
        return toast('Não deu pra enviar o arquivo. Confira a internet e tente de novo.')
      }
      ok = !!(await criar('materials', { ...valores, caminho, nome_arquivo: arquivo.name, tamanho: arquivo.size, tipo: tipoPorNome(arquivo.name, arquivo.type), url: null }))
      if (!ok) await apagarArquivo(caminho)
    } else {
      ok = !!(await criar('materials', { ...valores, url, tipo: /drive\.google\.com\/drive\/folders/.test(url!) ? 'pasta' : tipoPorNome(url!) === 'outro' ? 'link' : tipoPorNome(url!) }))
    }
    setSalvando(false)
    if (ok) {
      const onde = materias.find((m) => m.id === subject_id)?.nome
      toast(item ? 'Material salvo' : 'Material guardado', !item && onde ? { description: `Em ${onde}` } : undefined)
      aoTerminar()
    }
  }

  async function excluir() {
    if (!item || !confirmar(item.titulo)) return
    if (await remover('materials', item.id)) {
      if (item.caminho) await apagarArquivo(item.caminho)
      toast('Material excluído')
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      {arquivo && (
        <div className="flex items-center gap-3 rounded-xl border px-4 py-3">
          <FileText className="size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{arquivo.name}</span>
            <span className="text-xs text-muted-foreground">{tamanhoLegivel(arquivo.size)}</span>
          </span>
        </div>
      )}
      {sugestao && (
        <p className="-mt-1 text-xs text-muted-foreground">
          {materiaId
            ? 'Vai pra esta matéria. Confere se é aula, trabalho ou livro.'
            : adivinhou
              ? 'Já deixei separado pelo nome do arquivo. Confere e troca se precisar.'
              : 'Não reconheci a matéria pelo nome. Escolhe aí embaixo.'}
        </p>
      )}
      <Campo rotulo="Nome">{(id) => <Input id={id} name="titulo" required autoComplete="off" defaultValue={item?.titulo ?? sugestao?.titulo} placeholder="Ex: Slides da aula 3" />}</Campo>
      {ehLink && <Campo rotulo="Link">{(id) => <Input id={id} name="url" type="url" required autoFocus={!item} defaultValue={item?.url ?? ''} placeholder="https://drive.google.com/…" />}</Campo>}
      <Escolha rotulo="O que é" opcoes={CATEGORIAS} valor={categoria} aoMudar={setCategoria} />
      <SeletorMateria valor={materiaSugerida} rotulo={categoria === 'livro' ? 'Matéria (opcional)' : 'Matéria'} />
      {!ehLink && (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-lilac px-4 py-3">
          <Checkbox className="mt-0.5" checked={paraDrive} onCheckedChange={(v) => setParaDrive(v === true)} />
          <span className="text-sm leading-snug">
            Quero no Drive também
            <span className="mt-0.5 block text-xs text-muted-foreground">Fica na lista "Pra subir no Drive" até você colar o link de lá</span>
          </span>
        </label>
      )}
      {item && paraDrive && <Campo rotulo="Link no Drive (opcional)">{(id) => <Input id={id} name="drive" type="url" defaultValue={item.drive_url ?? ''} placeholder="Cole aqui depois de subir" />}</Campo>}
      {arquivo && arquivo.size > LIMITE_ARQUIVO && <p className="text-sm text-destructive">Esse arquivo passa de 50 MB, que é o limite. Sobe direto no Drive e salva o link.</p>}
      <Rodape salvando={salvando} aoVoltar={aoVoltar} aoExcluir={item ? excluir : undefined} textoSalvar={arquivo ? 'Guardar' : 'Salvar'} />
    </form>
  )
}
