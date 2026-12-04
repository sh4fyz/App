import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useDados } from './dados'

export type Resumo = { despesas: number; contasPagas: number; entradas: number; ignoradas: number }
type Resposta = { token?: string; ok?: boolean; resumo?: Resumo; erro?: string; codigo?: string }

/** Chama a função `banco` do Supabase. Devolve null (e avisa) quando dá erro. */
export async function chamarBanco(corpo: { acao: 'token' | 'conectar' | 'sincronizar'; itemId?: string }, calado = false): Promise<Resposta | null> {
  if (!supabase) return null
  const { data, error } = await supabase.functions.invoke<Resposta>('banco', { body: corpo })
  if (error) {
    let msg = 'Não deu para falar com o banco agora.'
    try {
      const det = (await (error as { context?: Response }).context?.json()) as Resposta | undefined
      if (det?.erro) msg = det.erro
    } catch {
      /* resposta sem corpo */
    }
    if (!calado) toast(msg)
    return null
  }
  return data
}

export function textoResumo(r: Resumo) {
  const partes = [
    r.despesas && `${r.despesas} ${r.despesas === 1 ? 'gasto novo' : 'gastos novos'}`,
    r.contasPagas && `${r.contasPagas} ${r.contasPagas === 1 ? 'conta fixa paga' : 'contas fixas pagas'}`,
    r.entradas && `${r.entradas} ${r.entradas === 1 ? 'entrada' : 'entradas'}`,
  ].filter(Boolean)
  return partes.length ? `Banco: ${partes.join(', ')}` : 'Banco em dia, nada novo'
}

/** Abre a janela da Pluggy para conectar (ou reconectar) um banco */
export async function abrirPluggy(aoConectar: (itemId: string) => void, itemId?: string) {
  const r = await chamarBanco({ acao: 'token', itemId })
  if (!r?.token) return
  const { PluggyConnect } = await import('pluggy-connect-sdk')
  const janela = new PluggyConnect({
    connectToken: r.token,
    updateItem: itemId,
    language: 'pt',
    onSuccess: ({ item }) => aoConectar(item.id),
    onError: ({ message, code }) => {
      toast(
        code === 'CONNECT_EMBED_ORIGIN_NOT_ALLOWED'
          ? 'Falta liberar o endereço do app no painel da Pluggy.'
          : message ? `Pluggy: ${message}` : 'A conexão com o banco não deu certo.'
      )
    },
  })
  await janela.init()
}

const SEIS_HORAS = 6 * 3600_000

/** Sincroniza sozinho ao abrir o app quando a última vez foi há mais de 6 horas */
export function useSincronizarSozinho() {
  const { conexoesBanco, online, recarregar } = useDados()
  const feito = useRef(false)
  useEffect(() => {
    if (feito.current || !online || !conexoesBanco.length) return
    const ultima = Math.min(...conexoesBanco.map((c) => (c.ultima_sync ? Date.parse(c.ultima_sync) : 0)))
    if (Date.now() - ultima < SEIS_HORAS) return
    feito.current = true
    chamarBanco({ acao: 'sincronizar' }, true).then((r) => {
      if (!r?.resumo) return
      recarregar()
      if (r.resumo.despesas || r.resumo.contasPagas || r.resumo.entradas) toast(textoResumo(r.resumo))
    })
  }, [conexoesBanco, online, recarregar])
}

export function SincronizarSozinho() {
  useSincronizarSozinho()
  return null
}
