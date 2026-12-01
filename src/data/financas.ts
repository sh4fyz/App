import { useSyncExternalStore } from 'react'
import type { CategoriaFin, ContaFixa, Despesa, PerfilFin, RendaExtra } from './tipos'
import { reais } from './trabalho'
import { hoje, iso, somarDias } from '@/lib/datas'

export const CATEGORIAS_SUGERIDAS = ['Moradia', 'Mercado', 'Transporte', 'Faculdade', 'Saúde', 'Lazer', 'Assinaturas', 'Outros']

/** 'AAAA-MM' de uma data */
export const mesDe = (d: Date) => iso(d).slice(0, 7)
export const noMes = (dataIso: string | null | undefined, mes: string) => !!dataIso && dataIso.startsWith(mes)

/** Soma meses a um 'AAAA-MM' */
export function somarMeses(mes: string, n: number) {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(a, m - 1 + n, 1)
  return mesDe(d)
}

/** Data do vencimento num mês, sem passar do último dia (dia 31 em fevereiro vira 28/29) */
export function diaNoMes(mes: string, dia: number) {
  const [a, m] = mes.split('-').map(Number)
  const ultimo = new Date(a, m, 0).getDate()
  return `${mes}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`
}

/** "152,30" ou "1.200" → número; vazio → null; inválido → NaN */
export function lerValor(texto: string) {
  const bruto = texto.trim().replace(/[R$\s]/g, '').replace(/\./g, '').replace(',', '.')
  if (!bruto) return null
  const n = Number(bruto)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN
}
export const valorNoCampo = (v: number | null | undefined) => (v == null ? '' : v.toFixed(2).replace('.', ','))

/** Divide um total em parcelas; a última ajusta os centavos */
export function dividirParcelas(total: number, n: number) {
  const base = Math.floor((total / n) * 100) / 100
  const lista = Array.from({ length: n }, () => base)
  lista[n - 1] = Math.round((total - base * (n - 1)) * 100) / 100
  return lista
}

export function resumoDoMes(mes: string, d: { despesas: Despesa[]; rendas: RendaExtra[]; perfilFin: PerfilFin | null }) {
  const doMes = d.despesas.filter((x) => noMes(x.vencimento, mes))
  const pago = doMes.filter((x) => x.pago).reduce((s, x) => s + x.valor, 0)
  const aPagar = doMes.filter((x) => !x.pago).reduce((s, x) => s + x.valor, 0)
  const extra = d.rendas.filter((r) => noMes(r.data, mes)).reduce((s, r) => s + r.valor, 0)
  const salario = d.perfilFin?.salario ?? 0
  const entrou = salario + extra
  return { entrou, salario, extra, pago, aPagar, sobra: entrou - pago - aPagar, despesas: doMes }
}

/** Gasto por categoria no mês (pagas + a pagar), maior primeiro */
export function gastosPorCategoria(despesas: Despesa[], categorias: CategoriaFin[]) {
  const soma = new Map<string | null, number>()
  for (const x of despesas) soma.set(x.categoria_id, (soma.get(x.categoria_id) ?? 0) + x.valor)
  return [...soma.entries()]
    .map(([id, total]) => ({ id, nome: categorias.find((c) => c.id === id)?.nome ?? 'Sem categoria', total }))
    .sort((a, b) => b.total - a.total)
}

/** Contas fixas ativas que ainda não viraram despesa neste mês */
export function fixasParaLancar(mes: string, contas: ContaFixa[], despesas: Despesa[]) {
  return contas.filter((c) => c.ativa && !despesas.some((x) => x.fixed_bill_id === c.id && noMes(x.vencimento, mes)))
}

/** Despesas em aberto vencidas ou que vencem nos próximos `dias` dias (aparecem na Início) */
export function vencendo(despesas: Despesa[], dias = 3) {
  const limite = iso(somarDias(hoje(), dias))
  return despesas.filter((x) => !x.pago && x.vencimento && x.vencimento <= limite)
}

export const nomeDespesa = (x: Despesa) => (x.parcela_total ? `${x.descricao} (${x.parcela_num}/${x.parcela_total})` : x.descricao)

// ---------- ocultar valores (preferência deste aparelho) ----------
const CHAVE = 'minha-agenda:ocultar-valores'
const EVENTO = 'minha-agenda:ocultar'

function lerOculto() {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}

export function useOcultarValores() {
  const oculto = useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENTO, cb)
      window.addEventListener('storage', cb)
      return () => {
        window.removeEventListener(EVENTO, cb)
        window.removeEventListener('storage', cb)
      }
    },
    lerOculto,
    () => false
  )
  const alternar = () => {
    try {
      localStorage.setItem(CHAVE, oculto ? '0' : '1')
    } catch {
      /* bloqueado: só não lembra */
    }
    window.dispatchEvent(new Event(EVENTO))
  }
  return { oculto, alternar }
}

/** Valor em reais, ou bolinhas quando os valores estão ocultos */
export function useFormatarValor() {
  const { oculto } = useOcultarValores()
  return (v: number) => (oculto ? 'R$ •••' : reais(v))
}
