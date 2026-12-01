import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useDados } from '@/data/dados'
import { dividirParcelas, lerValor, nomeDespesa, somarMeses, diaNoMes, valorNoCampo } from '@/data/financas'
import { reais } from '@/data/trabalho'
import type { CategoriaFin, ContaFixa, Despesa, Meta, RendaExtra } from '@/data/tipos'
import { hoje, iso } from '@/lib/datas'
import { Campo, Escolha, Rodape, classeSelect } from './partes'

type Base<T> = { item?: T; aoTerminar: () => void; aoVoltar?: () => void }

const confirmar = (nome: string) => window.confirm(`Excluir "${nome}"?`)

function CampoValor({ rotulo = 'Valor', nome = 'valor', valor, dica = 'Ex: 152,30' }: { rotulo?: string; nome?: string; valor?: number | null; dica?: string }) {
  return (
    <Campo rotulo={rotulo}>
      {(id) => <Input id={id} name={nome} inputMode="decimal" autoComplete="off" required defaultValue={valorNoCampo(valor)} placeholder={dica} />}
    </Campo>
  )
}

function CampoCategoria({ valor }: { valor?: string | null }) {
  const { categoriasFin } = useDados()
  return (
    <Campo rotulo="Categoria">
      {(id) => (
        <select id={id} name="categoria" defaultValue={valor ?? ''} className={classeSelect}>
          <option value="">Sem categoria</option>
          {categoriasFin.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      )}
    </Campo>
  )
}

/** Lê o valor do formulário; avisa e devolve null se estiver inválido */
function valorDoForm(fd: FormData, campo = 'valor', obrigatorio = true) {
  const v = lerValor(String(fd.get(campo) ?? ''))
  if (Number.isNaN(v) || (obrigatorio && (v === null || v === 0))) {
    toast('Valor inválido. Use só números, ex: 152,30')
    return null
  }
  return v
}

// ---------- despesa (à vista ou parcelada) ----------
export function FormDespesa({ item, aoTerminar, aoVoltar, data }: Base<Despesa> & { data?: string }) {
  const { criar, criarVarios, atualizar, remover, despesas } = useDados()
  const [salvando, setSalvando] = useState(false)
  const [situacao, setSituacao] = useState<'aberto' | 'pago'>(item?.pago ? 'pago' : 'aberto')
  const [forma, setForma] = useState<'vista' | 'parcelado'>('vista')
  const grupo = item?.parcela_grupo ? despesas.filter((x) => x.parcela_grupo === item.parcela_grupo) : []

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const descricao = String(fd.get('descricao')).trim()
    const valor = valorDoForm(fd)
    const vencimento = String(fd.get('vencimento'))
    if (!descricao || valor === null || !vencimento) return
    const pago = situacao === 'pago'
    const comum = { descricao, categoria_id: String(fd.get('categoria') || '') || null, pago, pago_em: pago ? (item?.pago_em ?? iso(hoje())) : null }
    setSalvando(true)
    let ok: boolean
    if (item) {
      ok = await atualizar('expenses', item.id, { ...comum, valor, vencimento })
    } else if (forma === 'parcelado') {
      const n = Number(fd.get('parcelas'))
      if (!Number.isInteger(n) || n < 2 || n > 120) {
        setSalvando(false)
        return toast('Escolha de 2 a 120 parcelas.')
      }
      const grupoId = crypto.randomUUID()
      const dia = Number(vencimento.slice(8, 10))
      const valores = dividirParcelas(valor, n)
      ok = !!(await criarVarios(
        'expenses',
        valores.map((v, i) => ({
          ...comum,
          // só a primeira pode já estar paga
          pago: pago && i === 0,
          pago_em: pago && i === 0 ? iso(hoje()) : null,
          valor: v,
          vencimento: diaNoMes(somarMeses(vencimento.slice(0, 7), i), dia),
          parcela_grupo: grupoId,
          parcela_num: i + 1,
          parcela_total: n,
        }))
      ))
    } else {
      ok = !!(await criar('expenses', { ...comum, valor, vencimento }))
    }
    setSalvando(false)
    if (ok) {
      toast(item ? 'Despesa salva' : forma === 'parcelado' ? 'Parcelas criadas' : 'Despesa adicionada')
      aoTerminar()
    }
  }

  async function excluirTodas() {
    if (!window.confirm(`Excluir as ${grupo.length} parcelas de "${item!.descricao}"?`)) return
    for (const x of grupo) await remover('expenses', x.id)
    toast('Parcelas excluídas')
    aoTerminar()
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo rotulo="Despesa">
        {(id) => <Input id={id} name="descricao" required autoFocus={!item} autoComplete="off" defaultValue={item?.descricao} placeholder="Ex: conta de luz, mercado" />}
      </Campo>
      {!item && (
        <Escolha
          rotulo="Forma"
          opcoes={[
            { valor: 'vista', titulo: 'À vista' },
            { valor: 'parcelado', titulo: 'Parcelado' },
          ]}
          valor={forma}
          aoMudar={setForma}
        />
      )}
      <div className="grid grid-cols-2 gap-3">
        <CampoValor rotulo={forma === 'parcelado' ? 'Valor total' : 'Valor'} valor={item?.valor} />
        {forma === 'parcelado' ? (
          <Campo rotulo="Parcelas">{(id) => <Input id={id} name="parcelas" type="number" inputMode="numeric" min={2} max={120} required defaultValue={2} />}</Campo>
        ) : (
          <Campo rotulo="Vence em">{(id) => <Input id={id} name="vencimento" type="date" required defaultValue={item?.vencimento ?? data ?? iso(hoje())} />}</Campo>
        )}
      </div>
      {forma === 'parcelado' && (
        <>
          <Campo rotulo="1ª parcela vence em">{(id) => <Input id={id} name="vencimento" type="date" required defaultValue={data ?? iso(hoje())} />}</Campo>
          <p className="-mt-2 text-xs text-muted-foreground">As outras vencem no mesmo dia dos meses seguintes.</p>
        </>
      )}
      {item?.parcela_total && <p className="-mt-1 text-xs text-muted-foreground">Parcela {item.parcela_num} de {item.parcela_total}. A mudança vale só para esta parcela.</p>}
      <CampoCategoria valor={item?.categoria_id} />
      <Escolha
        rotulo="Situação"
        opcoes={[
          { valor: 'aberto', titulo: 'Em aberto' },
          { valor: 'pago', titulo: forma === 'parcelado' ? '1ª já paga' : 'Pago' },
        ]}
        valor={situacao}
        aoMudar={setSituacao}
      />
      {grupo.length > 1 && (
        <Button type="button" variant="ghost" className="self-start text-destructive hover:bg-red-50 hover:text-destructive" onClick={excluirTodas}>
          Excluir as {grupo.length} parcelas
        </Button>
      )}
      <Rodape
        salvando={salvando}
        aoVoltar={aoVoltar}
        aoExcluir={item ? async () => confirmar(nomeDespesa(item)) && (await remover('expenses', item.id)) && (toast('Despesa excluída'), aoTerminar()) : undefined}
      />
    </form>
  )
}

// ---------- conta fixa / assinatura ----------
export function FormContaFixa({ item, aoTerminar, aoVoltar }: Base<ContaFixa>) {
  const { criar, atualizar, remover } = useDados()
  const [salvando, setSalvando] = useState(false)
  const [ativa, setAtiva] = useState<'sim' | 'nao'>(item?.ativa === false ? 'nao' : 'sim')

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const descricao = String(fd.get('descricao')).trim()
    const valor = valorDoForm(fd)
    const dia = Number(fd.get('dia'))
    if (!descricao || valor === null) return
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) return toast('O dia do vencimento vai de 1 a 31.')
    const valores = { descricao, valor, dia_vencimento: dia, categoria_id: String(fd.get('categoria') || '') || null, ativa: ativa === 'sim' }
    setSalvando(true)
    const ok = item ? await atualizar('fixed_bills', item.id, valores) : !!(await criar('fixed_bills', valores))
    setSalvando(false)
    if (ok) {
      toast(item ? 'Conta fixa salva' : 'Conta fixa adicionada')
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo rotulo="Conta ou assinatura">
        {(id) => <Input id={id} name="descricao" required autoFocus={!item} autoComplete="off" defaultValue={item?.descricao} placeholder="Ex: internet, Spotify, aluguel" />}
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <CampoValor valor={item?.valor} />
        <Campo rotulo="Dia do vencimento">{(id) => <Input id={id} name="dia" type="number" inputMode="numeric" min={1} max={31} required defaultValue={item?.dia_vencimento ?? 10} />}</Campo>
      </div>
      <CampoCategoria valor={item?.categoria_id} />
      {item && (
        <Escolha
          rotulo="Situação"
          opcoes={[
            { valor: 'sim', titulo: 'Ativa' },
            { valor: 'nao', titulo: 'Cancelada' },
          ]}
          valor={ativa}
          aoMudar={setAtiva}
        />
      )}
      <p className="-mt-1 text-xs text-muted-foreground">Todo mês, o botão "Lançar contas fixas" cria a despesa do mês com esse valor.</p>
      <Rodape
        salvando={salvando}
        aoVoltar={aoVoltar}
        aoExcluir={item ? async () => confirmar(item.descricao) && (await remover('fixed_bills', item.id)) && (toast('Conta fixa excluída'), aoTerminar()) : undefined}
      />
    </form>
  )
}

// ---------- renda extra ----------
export function FormRenda({ item, aoTerminar, aoVoltar }: Base<RendaExtra>) {
  const { criar, atualizar, remover } = useDados()
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const descricao = String(fd.get('descricao')).trim()
    const valor = valorDoForm(fd)
    const data = String(fd.get('data'))
    if (!descricao || valor === null || !data) return
    setSalvando(true)
    const ok = item ? await atualizar('extra_income', item.id, { descricao, valor, data }) : !!(await criar('extra_income', { descricao, valor, data }))
    setSalvando(false)
    if (ok) {
      toast(item ? 'Entrada salva' : 'Entrada registrada')
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo rotulo="O que foi">
        {(id) => <Input id={id} name="descricao" required autoFocus={!item} autoComplete="off" defaultValue={item?.descricao} placeholder="Ex: 20 docinhos, freela de arte" />}
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <CampoValor valor={item?.valor} />
        <Campo rotulo="Dia">{(id) => <Input id={id} name="data" type="date" required defaultValue={item?.data ?? iso(hoje())} />}</Campo>
      </div>
      <Rodape
        salvando={salvando}
        aoVoltar={aoVoltar}
        aoExcluir={item ? async () => confirmar(item.descricao) && (await remover('extra_income', item.id)) && (toast('Entrada excluída'), aoTerminar()) : undefined}
      />
    </form>
  )
}

// ---------- meta (caixinha) ----------
export function FormMeta({ item, aoTerminar, aoVoltar }: Base<Meta>) {
  const { criar, atualizar, remover } = useDados()
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const nome = String(fd.get('nome')).trim()
    const alvo = valorDoForm(fd, 'alvo')
    const guardado = valorDoForm(fd, 'guardado', false)
    if (!nome || alvo === null || guardado === null && String(fd.get('guardado') ?? '').trim()) return
    const valores = { nome, alvo, guardado: guardado ?? 0, prazo: String(fd.get('prazo') || '') || null }
    setSalvando(true)
    const ok = item ? await atualizar('goals', item.id, valores) : !!(await criar('goals', valores))
    setSalvando(false)
    if (ok) {
      toast(item ? 'Meta salva' : 'Meta criada')
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo rotulo="Meta">{(id) => <Input id={id} name="nome" required autoFocus={!item} autoComplete="off" defaultValue={item?.nome} placeholder="Ex: viagem, reserva de emergência" />}</Campo>
      <div className="grid grid-cols-2 gap-3">
        <CampoValor rotulo="Quanto quer juntar" nome="alvo" valor={item?.alvo} dica="Ex: 3.000" />
        <Campo rotulo="Já guardado">
          {(id) => <Input id={id} name="guardado" inputMode="decimal" autoComplete="off" defaultValue={item ? valorNoCampo(item.guardado) : ''} placeholder="0,00" />}
        </Campo>
      </div>
      <Campo rotulo="Até quando (opcional)">{(id) => <Input id={id} name="prazo" type="date" defaultValue={item?.prazo ?? ''} />}</Campo>
      <Rodape
        salvando={salvando}
        aoVoltar={aoVoltar}
        aoExcluir={item ? async () => confirmar(item.nome) && (await remover('goals', item.id)) && (toast('Meta excluída'), aoTerminar()) : undefined}
      />
    </form>
  )
}

/** Guardar ou tirar dinheiro de uma caixinha */
export function FormGuardar({ item, aoTerminar }: { item: Meta; aoTerminar: () => void }) {
  const { atualizar } = useDados()
  const [salvando, setSalvando] = useState(false)
  const [mov, setMov] = useState<'guardar' | 'tirar'>('guardar')

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const valor = valorDoForm(new FormData(e.currentTarget))
    if (valor === null) return
    const novo = Math.round((item.guardado + (mov === 'guardar' ? valor : -valor)) * 100) / 100
    if (novo < 0) return toast(`Só tem ${reais(item.guardado)} nessa caixinha.`)
    setSalvando(true)
    const ok = await atualizar('goals', item.id, { guardado: novo })
    setSalvando(false)
    if (ok) {
      toast(mov === 'guardar' ? `Guardado em ${item.nome}` : `Retirado de ${item.nome}`)
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Escolha
        rotulo="Movimento"
        opcoes={[
          { valor: 'guardar', titulo: 'Guardar' },
          { valor: 'tirar', titulo: 'Tirar' },
        ]}
        valor={mov}
        aoMudar={setMov}
      />
      <CampoValor />
      <p className="-mt-2 text-xs text-muted-foreground">Agora: {reais(item.guardado)} de {reais(item.alvo)}.</p>
      <Rodape salvando={salvando} textoSalvar={mov === 'guardar' ? 'Guardar' : 'Tirar'} />
    </form>
  )
}

// ---------- categoria ----------
export function FormCategoriaFin({ item, aoTerminar, aoVoltar }: Base<CategoriaFin>) {
  const { criar, atualizar, remover } = useDados()
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const nome = String(fd.get('nome')).trim()
    const orcamento = lerValor(String(fd.get('orcamento') ?? ''))
    if (!nome) return
    if (Number.isNaN(orcamento)) return toast('Limite inválido. Use só números, ex: 600')
    setSalvando(true)
    const ok = item ? await atualizar('finance_categories', item.id, { nome, orcamento }) : !!(await criar('finance_categories', { nome, orcamento }))
    setSalvando(false)
    if (ok) {
      toast(item ? 'Categoria salva' : 'Categoria criada')
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <Campo rotulo="Categoria">{(id) => <Input id={id} name="nome" required autoFocus={!item} autoComplete="off" maxLength={60} defaultValue={item?.nome} placeholder="Ex: Mercado" />}</Campo>
      <Campo rotulo="Limite por mês (opcional)">
        {(id) => <Input id={id} name="orcamento" inputMode="decimal" autoComplete="off" defaultValue={valorNoCampo(item?.orcamento)} placeholder="Ex: 600" />}
      </Campo>
      <p className="-mt-2 text-xs text-muted-foreground">O limite aparece no Planejamento, com a barra de quanto já foi gasto.</p>
      <Rodape
        salvando={salvando}
        aoVoltar={aoVoltar}
        aoExcluir={
          item
            ? async () =>
                window.confirm(`Excluir a categoria "${item.nome}"? As despesas dela ficam sem categoria.`) &&
                (await remover('finance_categories', item.id)) &&
                (toast('Categoria excluída'), aoTerminar())
            : undefined
        }
      />
    </form>
  )
}

// ---------- salário ----------
export function FormSalario({ aoTerminar }: { aoTerminar: () => void }) {
  const { perfilFin, criar, atualizar } = useDados()
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const salario = lerValor(String(fd.get('salario') ?? ''))
    const diaTexto = String(fd.get('dia') ?? '').trim()
    const dia = diaTexto ? Number(diaTexto) : null
    if (Number.isNaN(salario)) return toast('Valor inválido. Use só números, ex: 2.100')
    if (dia !== null && (!Number.isInteger(dia) || dia < 1 || dia > 31)) return toast('O dia vai de 1 a 31.')
    setSalvando(true)
    const valores = { salario, dia_salario: dia }
    const ok = perfilFin ? await atualizar('finance_profile', perfilFin.id, valores) : !!(await criar('finance_profile', valores))
    setSalvando(false)
    if (ok) {
      toast('Salário salvo')
      aoTerminar()
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Salário por mês">
          {(id) => <Input id={id} name="salario" inputMode="decimal" autoComplete="off" autoFocus defaultValue={valorNoCampo(perfilFin?.salario)} placeholder="Ex: 2.100" />}
        </Campo>
        <Campo rotulo="Cai no dia (opcional)">
          {(id) => <Input id={id} name="dia" type="number" inputMode="numeric" min={1} max={31} defaultValue={perfilFin?.dia_salario ?? ''} />}
        </Campo>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">Entra sozinho no "Entrou" de todo mês. Deixe vazio se não tiver salário fixo.</p>
      <Rodape salvando={salvando} />
    </form>
  )
}
