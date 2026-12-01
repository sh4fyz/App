import { useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { useDados } from '@/data/dados'
import { hhmm } from '@/data/agenda'
import { TESTES_COMUNS, horasDe, textoHoras } from '@/data/estagio'
import type { DocumentoEstagio, RegistroEstagio, TesteAplicado } from '@/data/tipos'
import { hoje, iso } from '@/lib/datas'
import { Campo, Escolha, Rodape, classeSelect, classeTexto } from './partes'

type Base<T> = { item?: T; aoTerminar: () => void; aoVoltar?: () => void }

const confirmar = (nome: string) => window.confirm(`Excluir "${nome}"?`)
const AVISO_SIGILO = 'Sigilo: nunca escreva o nome do paciente. Use só iniciais ou um código.'

// ---------- registro do dia ou supervisão ----------
export function FormRegistroEstagio({ item, tipo: tipoInicial, aoTerminar, aoVoltar }: Base<RegistroEstagio> & { tipo?: RegistroEstagio['tipo'] }) {
  const { criar, criarVarios, atualizar, remover } = useDados()
  const [salvando, setSalvando] = useState(false)
  const [tipo, setTipo] = useState<RegistroEstagio['tipo']>(item?.tipo ?? tipoInicial ?? 'registro')
  const [contarHoras, setContarHoras] = useState<'sim' | 'nao'>(item ? (item.entrada ? 'sim' : 'nao') : 'sim')
  const [horas, setHoras] = useState({ entrada: hhmm(item?.entrada ?? null) || '08:00', saida: hhmm(item?.saida ?? null) || '12:00' })
  const duracao = horasDe({ entrada: horas.entrada, saida: horas.saida })

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const data = String(fd.get('data'))
    const texto = String(fd.get('texto') ?? '').trim()
    const comHoras = tipo === 'registro' && contarHoras === 'sim'
    if (!data) return
    if (tipo === 'supervisao' && !texto) return toast('Escreva o que foi conversado na supervisão.')
    if (comHoras && !(duracao > 0)) return toast('A saída precisa ser depois da entrada.')
    const valores = { data, texto, tipo, entrada: comHoras ? horas.entrada : null, saida: comHoras ? horas.saida : null }
    setSalvando(true)
    const ok = item ? await atualizar('internship_logs', item.id, valores) : !!(await criar('internship_logs', valores))
    // pendências da supervisão viram tarefas do estágio (uma por linha)
    const pendencias = String(fd.get('pendencias') ?? '')
      .split('\n')
      .map((l) => l.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean)
    if (ok && pendencias.length) await criarVarios('tasks', pendencias.map((titulo) => ({ titulo, area: 'estagio', data: null, concluida: false })))
    setSalvando(false)
    if (ok) {
      toast(item ? 'Registro salvo' : tipo === 'supervisao' ? 'Supervisão registrada' : 'Dia registrado')
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      {!item && (
        <Escolha
          rotulo="O que é"
          opcoes={[
            { valor: 'registro', titulo: 'Dia de estágio' },
            { valor: 'supervisao', titulo: 'Supervisão' },
          ]}
          valor={tipo}
          aoMudar={setTipo}
        />
      )}
      <Campo rotulo="Dia">{(id) => <Input id={id} name="data" type="date" required defaultValue={item?.data ?? iso(hoje())} />}</Campo>
      {tipo === 'registro' && (
        <>
          <Escolha
            rotulo="Contar horas?"
            opcoes={[
              { valor: 'sim', titulo: 'Sim' },
              { valor: 'nao', titulo: 'Não' },
            ]}
            valor={contarHoras}
            aoMudar={setContarHoras}
          />
          {contarHoras === 'sim' && (
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="Entrada">{(id) => <Input id={id} type="time" required value={horas.entrada} onChange={(e) => setHoras((h) => ({ ...h, entrada: e.target.value }))} />}</Campo>
              <Campo rotulo="Saída">{(id) => <Input id={id} type="time" required value={horas.saida} onChange={(e) => setHoras((h) => ({ ...h, saida: e.target.value }))} />}</Campo>
              <p className="col-span-2 -mt-1 text-xs text-muted-foreground">{duracao > 0 ? `${textoHoras(duracao)} neste dia` : 'A saída precisa ser depois da entrada.'}</p>
            </div>
          )}
        </>
      )}
      <Campo rotulo={tipo === 'supervisao' ? 'O que foi conversado' : 'O que você fez (opcional)'}>
        {(id) => (
          <textarea
            id={id}
            name="texto"
            defaultValue={item?.texto}
            className={`${classeTexto} min-h-32`}
            placeholder={tipo === 'supervisao' ? 'Orientações, discussão de casos, leituras indicadas…' : 'Atividades, observações, o que aprendeu…'}
          />
        )}
      </Campo>
      {tipo === 'supervisao' && !item && (
        <Campo rotulo="Pendências pra próxima (opcional)">
          {(id) => <textarea id={id} name="pendencias" className={classeTexto} placeholder={'Uma por linha, ex:\nCorrigir o BDI do caso A.B.\nLer capítulo 3 do Cunha'} />}
        </Campo>
      )}
      <p className="-mt-2 text-xs text-muted-foreground">{AVISO_SIGILO}</p>
      <Rodape
        salvando={salvando}
        aoVoltar={aoVoltar}
        aoExcluir={item ? async () => confirmar(item.tipo === 'supervisao' ? 'supervisão' : 'registro do dia') && (await remover('internship_logs', item.id)) && (toast('Registro excluído'), aoTerminar()) : undefined}
      />
    </form>
  )
}

// ---------- dados do estágio (meta de horas) ----------
export function FormPerfilEstagio({ aoTerminar }: { aoTerminar: () => void }) {
  const { perfilEstagio, criar, atualizar } = useDados()
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const metaTexto = String(fd.get('meta') ?? '').trim().replace(',', '.')
    const meta = metaTexto ? Number(metaTexto) : null
    if (meta !== null && !(meta > 0)) return toast('A meta de horas precisa ser um número maior que zero.')
    const inicio = String(fd.get('inicio') || '') || null
    const fim = String(fd.get('fim') || '') || null
    if (inicio && fim && fim < inicio) return toast('O fim do período precisa ser depois do início.')
    const valores = { local: String(fd.get('local') ?? '').trim(), supervisora: String(fd.get('supervisora') ?? '').trim(), meta_horas: meta, inicio, fim }
    setSalvando(true)
    const ok = perfilEstagio ? await atualizar('internship_profile', perfilEstagio.id, valores) : !!(await criar('internship_profile', valores))
    setSalvando(false)
    if (ok) {
      toast('Dados do estágio salvos')
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo rotulo="Local">{(id) => <Input id={id} name="local" autoComplete="off" defaultValue={perfilEstagio?.local} placeholder="Ex: Serviço-escola de Psicologia" />}</Campo>
      <Campo rotulo="Supervisora">{(id) => <Input id={id} name="supervisora" autoComplete="off" defaultValue={perfilEstagio?.supervisora} />}</Campo>
      <Campo rotulo="Meta de horas">
        {(id) => <Input id={id} name="meta" inputMode="decimal" autoComplete="off" defaultValue={perfilEstagio?.meta_horas ?? ''} placeholder="Ex: 60" />}
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Conta a partir de">{(id) => <Input id={id} name="inicio" type="date" defaultValue={perfilEstagio?.inicio ?? ''} />}</Campo>
        <Campo rotulo="Até">{(id) => <Input id={id} name="fim" type="date" defaultValue={perfilEstagio?.fim ?? ''} />}</Campo>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">Só os dias dentro do período contam para a meta. Deixe vazio para contar tudo.</p>
      <Rodape salvando={salvando} />
    </form>
  )
}

// ---------- documento ----------
export function FormDocumentoEstagio({ item, aoTerminar, aoVoltar }: Base<DocumentoEstagio>) {
  const { criar, atualizar, remover } = useDados()
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const titulo = String(fd.get('titulo')).trim()
    if (!titulo) return
    const valores = { titulo, prazo: String(fd.get('prazo') || '') || null }
    setSalvando(true)
    const ok = item ? await atualizar('internship_docs', item.id, valores) : !!(await criar('internship_docs', { ...valores, feito: false }))
    setSalvando(false)
    if (ok) {
      toast(item ? 'Documento salvo' : 'Documento adicionado')
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo rotulo="Documento">{(id) => <Input id={id} name="titulo" required autoFocus={!item} autoComplete="off" defaultValue={item?.titulo} placeholder="Ex: Folha de frequência de dezembro" />}</Campo>
      <Campo rotulo="Entregar até (opcional)">{(id) => <Input id={id} name="prazo" type="date" defaultValue={item?.prazo ?? ''} />}</Campo>
      <Rodape
        salvando={salvando}
        aoVoltar={aoVoltar}
        aoExcluir={item ? async () => confirmar(item.titulo) && (await remover('internship_docs', item.id)) && (toast('Documento excluído'), aoTerminar()) : undefined}
      />
    </form>
  )
}

// ---------- teste aplicado ----------
export function FormTesteAplicado({ item, aoTerminar, aoVoltar }: Base<TesteAplicado>) {
  const { criar, atualizar, remover, materias } = useDados()
  const [salvando, setSalvando] = useState(false)
  const idLista = useId()
  const avaliacao = materias.find((m) => /avalia[cç][aã]o psicol/i.test(m.nome))

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const teste = String(fd.get('teste')).trim()
    if (!teste) return
    const valores = {
      teste,
      data: String(fd.get('data')),
      codigo: String(fd.get('codigo') ?? '').trim(),
      obs: String(fd.get('obs') ?? '').trim(),
      subject_id: String(fd.get('materia') || '') || null,
    }
    setSalvando(true)
    const ok = item ? await atualizar('internship_tests', item.id, valores) : !!(await criar('internship_tests', valores))
    setSalvando(false)
    if (ok) {
      toast(item ? 'Teste salvo' : 'Teste registrado')
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Teste">
          {(id) => <Input id={id} name="teste" required autoFocus={!item} autoComplete="off" list={idLista} defaultValue={item?.teste} placeholder="Ex: BDI-II" />}
        </Campo>
        <Campo rotulo="Dia">{(id) => <Input id={id} name="data" type="date" required defaultValue={item?.data ?? iso(hoje())} />}</Campo>
      </div>
      <datalist id={idLista}>
        {TESTES_COMUNS.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <Campo rotulo="Paciente (só iniciais ou código)">
        {(id) => <Input id={id} name="codigo" autoComplete="off" maxLength={20} defaultValue={item?.codigo} placeholder="Ex: M.S. ou P03" />}
      </Campo>
      {materias.length > 0 && (
        <Campo rotulo="Matéria">
          {(id) => (
            <select id={id} name="materia" defaultValue={item ? (item.subject_id ?? '') : (avaliacao?.id ?? '')} className={classeSelect}>
              <option value="">Nenhuma</option>
              {materias.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
          )}
        </Campo>
      )}
      <Campo rotulo="Observações (opcional)">{(id) => <textarea id={id} name="obs" defaultValue={item?.obs} className={classeTexto} placeholder="Como foi a aplicação, correção pendente…" />}</Campo>
      <p className="-mt-2 text-xs text-muted-foreground">{AVISO_SIGILO}</p>
      <Rodape
        salvando={salvando}
        aoVoltar={aoVoltar}
        aoExcluir={item ? async () => confirmar(item.teste) && (await remover('internship_tests', item.id)) && (toast('Teste excluído'), aoTerminar()) : undefined}
      />
    </form>
  )
}

// ---------- novo relatório (abre a página dele) ----------
export function FormRelatorio({ aoTerminar }: { aoTerminar: () => void }) {
  const { criar, perfilEstagio } = useDados()
  const navegar = useNavigate()
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const titulo = String(fd.get('titulo')).trim()
    const inicio = String(fd.get('inicio') || '') || null
    const fim = String(fd.get('fim') || '') || null
    if (!titulo) return
    if (inicio && fim && fim < inicio) return toast('O fim do período precisa ser depois do início.')
    setSalvando(true)
    const novo = await criar('internship_reports', { titulo, inicio, fim, texto: '', atualizado_em: new Date().toISOString() })
    setSalvando(false)
    if (novo) {
      aoTerminar()
      navegar(`/estagio/relatorio/${novo.id}`)
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo rotulo="Nome">{(id) => <Input id={id} name="titulo" required autoFocus autoComplete="off" placeholder="Ex: Relatório parcial do 3º semestre" />}</Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="De">{(id) => <Input id={id} name="inicio" type="date" defaultValue={perfilEstagio?.inicio ?? ''} />}</Campo>
        <Campo rotulo="Até">{(id) => <Input id={id} name="fim" type="date" defaultValue={perfilEstagio?.fim ?? iso(hoje())} />}</Campo>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">Na próxima tela, um botão monta o rascunho com os registros desse período.</p>
      <Rodape salvando={salvando} textoSalvar="Criar e abrir" />
    </form>
  )
}
