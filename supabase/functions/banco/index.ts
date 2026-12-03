// Minha Agenda: conexão com o banco pela Pluggy (Open Finance).
// Segredos (Supabase → Edge Functions → Secrets): PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET.
// Tudo roda com o login de quem chamou, então as regras de acesso (RLS) valem aqui também.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { CORS, Erro, chavePluggy, pluggy, resposta, sincronizar, type Item } from './sync.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return resposta({ erro: 'Use POST' }, 405)
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
      auth: { persistSession: false },
    })
    const { data: u } = await db.auth.getUser()
    if (!u?.user) throw new Erro('Entre na sua conta de novo.', 401)
    const corpo = await req.json().catch(() => ({}))
    const chave = await chavePluggy()

    switch (corpo.acao) {
      case 'token': {
        const r = await pluggy<{ accessToken: string }>(chave, '/connect_token', {
          method: 'POST',
          body: JSON.stringify({ itemId: corpo.itemId || undefined, options: { clientUserId: u.user.id, avoidDuplicates: true } }),
        })
        return resposta({ token: r.accessToken })
      }
      case 'conectar': {
        const itemId = String(corpo.itemId ?? '').trim()
        if (!/^[0-9a-f-]{36}$/i.test(itemId)) throw new Erro('Esse código de conexão não parece certo.')
        const item = await pluggy<Item>(chave, `/items/${itemId}`).catch(() => null)
        if (!item) throw new Erro('Não achei essa conexão na Pluggy.')
        const { error } = await db.from('bank_connections').upsert(
          { item_id: itemId, banco: item.connector?.name ?? '', logo: item.connector?.imageUrl ?? null, status: item.status ?? '' },
          { onConflict: 'user_id,item_id' }
        )
        if (error) throw new Erro('Não deu para salvar a conexão.')
        return resposta({ ok: true, resumo: await sincronizar(db, u.user.id, chave) })
      }
      case 'sincronizar':
        return resposta({ ok: true, resumo: await sincronizar(db, u.user.id, chave) })
      default:
        throw new Erro('Ação desconhecida.')
    }
  } catch (e) {
    const msg = (e as Error).message
    if (msg === 'sem-chaves') return resposta({ erro: 'Falta colocar as chaves da Pluggy no Supabase.', codigo: 'sem-chaves' }, 400)
    if (msg === 'chaves-invalidas') return resposta({ erro: 'As chaves da Pluggy não funcionaram. Confira no Supabase.', codigo: 'chaves-invalidas' }, 400)
    if (e instanceof Erro) return resposta({ erro: msg }, e.status)
    console.error(e)
    return resposta({ erro: 'Algo deu errado ao falar com o banco. Tente de novo.' }, 500)
  }
})
