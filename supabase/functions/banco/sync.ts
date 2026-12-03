// Conversa com a Pluggy e grava as transações no banco do app.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { categoriaApp, contaFixaQueBate, descricao, ehSalario, pular, sem, vencimentoNoMes, type ContaFixa, type Transacao } from './regras.ts'

const API = 'https://api.pluggy.ai'
export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

export class Erro extends Error {
  constructor(msg: string, public status = 400) {
    super(msg)
  }
}

// ---------- Pluggy ----------
export async function chavePluggy() {
  const clientId = Deno.env.get('PLUGGY_CLIENT_ID')?.trim()
  const clientSecret = Deno.env.get('PLUGGY_CLIENT_SECRET')?.trim()
  if (!clientId || !clientSecret) throw new Error('sem-chaves')
  const r = await fetch(`${API}/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId, clientSecret }),
  })
  if (!r.ok) {
    // motivo da Pluggy, sem nenhuma chave
    const det = await r.text().catch(() => '')
    console.error('pluggy auth', r.status, det.slice(0, 300), 'id:', clientId.length, 'secret:', clientSecret.length)
    throw new Erro(`A Pluggy recusou as chaves (${r.status}): ${det.slice(0, 160) || 'sem detalhe'}`)
  }
  return (await r.json()).apiKey as string
}

export async function pluggy<T>(chave: string, caminho: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${API}${caminho}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'X-API-KEY': chave, ...(init.headers ?? {}) },
  })
  if (!r.ok) throw new Error(`pluggy ${r.status} em ${caminho.split('?')[0]}`)
  return (await r.json()) as T
}

export type Item = { id: string; status: string; executionStatus?: string; error?: { message?: string } | null; connector?: { name?: string; imageUrl?: string } }
type Conta = { id: string; type: 'BANK' | 'CREDIT'; name?: string }

async function transacoes(chave: string, contaId: string, desde: string): Promise<Transacao[]> {
  const todas: Transacao[] = []
  let caminho: string | null = `/v2/transactions?accountId=${encodeURIComponent(contaId)}&dateFrom=${desde}`
  for (let i = 0; caminho && i < 20; i++) {
    const r: { results: Transacao[]; next: string | null } = await pluggy(chave, caminho)
    todas.push(...r.results)
    caminho = r.next ? (r.next.startsWith('/') ? r.next : r.next.startsWith('?') ? `/v2/transactions${r.next}` : `/v2/transactions?accountId=${encodeURIComponent(contaId)}&dateFrom=${desde}&after=${encodeURIComponent(r.next)}`) : null
  }
  return todas
}

// ---------- datas (fuso de São Paulo) ----------
const hojeSP = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)
const menosDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) - n * 86400_000).toISOString().slice(0, 10)

// ---------- sincronizar ----------
export async function sincronizar(db: SupabaseClient, uid: string, chave: string) {
  const [{ data: conexoes }, { data: categorias }, { data: fixas }, { data: perfil }] = await Promise.all([
    db.from('bank_connections').select('id,item_id,ultima_sync,importar_entradas'),
    db.from('finance_categories').select('id,nome'),
    db.from('fixed_bills').select('id,descricao,valor,dia_vencimento,ativa,categoria_id'),
    db.from('finance_profile').select('salario').maybeSingle(),
  ])
  const idCategoria = (nome: string | null) => (nome && categorias?.find((c) => sem(c.nome) === sem(nome))?.id) || null
  const salario = perfil?.salario ? Number(perfil.salario) : null
  const total = { despesas: 0, contasPagas: 0, entradas: 0, ignoradas: 0 }

  for (const c of conexoes ?? []) {
    try {
      const item = await pluggy<Item>(chave, `/items/${encodeURIComponent(c.item_id)}`)
      const desde = c.ultima_sync ? menosDias(c.ultima_sync.slice(0, 10), 15) : `${hojeSP().slice(0, 7)}-01`
      const contas = (await pluggy<{ results: Conta[] }>(chave, `/accounts?itemId=${encodeURIComponent(c.item_id)}`)).results

      const lista: { t: Transacao; tipoConta: Conta['type'] }[] = []
      for (const conta of contas) for (const t of await transacoes(chave, conta.id, desde)) lista.push({ t, tipoConta: conta.type })

      // o que já foi visto (inclusive o que você apagou) não volta
      const vistos = new Set<string>()
      for (let i = 0; i < lista.length; i += 200) {
        const ids = lista.slice(i, i + 200).map((x) => x.t.id)
        const { data } = await db.from('bank_seen').select('transacao_id').in('transacao_id', ids)
        data?.forEach((v) => vistos.add(v.transacao_id))
      }

      for (const { t, tipoConta } of lista) {
        if (vistos.has(t.id)) continue
        const motivo = pular(t, tipoConta)
        if (motivo === 'pendente') continue // volta quando for confirmada
        vistos.add(t.id)
        const valor = Math.round(Math.abs(t.amount) * 100) / 100
        const data = t.date.slice(0, 10)

        if (motivo || valor === 0) {
          total.ignoradas++
        } else if (t.type === 'DEBIT') {
          const fixa = contaFixaQueBate(t, (fixas ?? []) as ContaFixa[])
          if (fixa) {
            const venc = vencimentoNoMes(data, fixa.dia_vencimento)
            const { data: lancada } = await db.from('expenses').select('id,pago').eq('fixed_bill_id', fixa.id).eq('vencimento', venc).maybeSingle()
            if (lancada) {
              if (!lancada.pago) await db.from('expenses').update({ pago: true, pago_em: data }).eq('id', lancada.id)
            } else {
              await db.from('expenses').insert({
                descricao: fixa.descricao, valor, categoria_id: (fixa as { categoria_id?: string | null }).categoria_id ?? null, vencimento: venc, pago: true, pago_em: data,
                fixed_bill_id: fixa.id, origem: 'banco', transacao_id: t.id,
              })
            }
            total.contasPagas++
          } else {
            const { error } = await db.from('expenses').insert({
              descricao: descricao(t), valor, categoria_id: idCategoria(categoriaApp(t)), vencimento: data, pago: true, pago_em: data,
              origem: 'banco', transacao_id: t.id,
            })
            if (!error) total.despesas++
          }
        } else if (c.importar_entradas && tipoConta === 'BANK' && !ehSalario(t, salario)) {
          const { error } = await db.from('extra_income').insert({ descricao: descricao(t), valor, data, origem: 'banco', transacao_id: t.id })
          if (!error) total.entradas++
        } else {
          total.ignoradas++
        }
        await db.from('bank_seen').upsert({ user_id: uid, transacao_id: t.id })
      }

      await db.from('bank_connections').update({
        banco: item.connector?.name ?? '', logo: item.connector?.imageUrl ?? null, status: item.status ?? '',
        erro: item.error?.message?.slice(0, 500) ?? null, ultima_sync: new Date().toISOString(),
      }).eq('id', c.id)
    } catch (e) {
      await db.from('bank_connections').update({ erro: String((e as Error).message).slice(0, 500) }).eq('id', c.id)
    }
  }
  return total
}

