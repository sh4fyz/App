import { useState } from 'react'
import { toast } from 'sonner'
import { Landmark, Link2, RefreshCw, Trash2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { useDados } from '@/data/dados'
import { abrirPluggy, chamarBanco, textoResumo } from '@/data/banco'
import { TABELAS_BANCO, type ConexaoBanco } from '@/data/tipos'

const quando = (d: string | null) => {
  if (!d) return 'ainda não sincronizou'
  const min = Math.round((Date.now() - Date.parse(d)) / 60000)
  if (min < 1) return 'agora há pouco'
  if (min < 60) return `há ${min} min`
  if (min < 24 * 60) return `há ${Math.round(min / 60)} h`
  return new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

/** Bancos conectados pela Pluggy: conectar, sincronizar e opções */
export function CardBanco() {
  const dados = useDados()
  const { conexoesBanco: conexoes, faltando, online } = dados
  const [ocupado, setOcupado] = useState<'conectar' | 'sincronizar' | null>(null)
  const [codigo, setCodigo] = useState('')
  const [verCodigo, setVerCodigo] = useState(false)

  if (faltando.some((t) => TABELAS_BANCO.includes(t))) {
    return online ? (
      <Card className="p-5 text-[13px] text-muted-foreground">
        Para conectar o banco, rode o arquivo <code className="rounded bg-muted px-1">supabase/migrations/0006_banco.sql</code> no SQL Editor do Supabase.
      </Card>
    ) : null
  }

  async function conectar(itemId: string) {
    setOcupado('conectar')
    const r = await chamarBanco({ acao: 'conectar', itemId })
    setOcupado(null)
    if (!r?.ok) return
    setCodigo('')
    setVerCodigo(false)
    await dados.recarregar()
    toast(r.resumo ? `Banco conectado. ${textoResumo(r.resumo)}` : 'Banco conectado')
  }

  async function sincronizar() {
    setOcupado('sincronizar')
    const r = await chamarBanco({ acao: 'sincronizar' })
    setOcupado(null)
    if (!r?.resumo) return
    await dados.recarregar()
    toast(textoResumo(r.resumo))
  }

  async function abrir(itemId?: string) {
    setOcupado('conectar')
    try {
      await abrirPluggy(conectar, itemId)
    } catch {
      toast('Não deu para abrir a janela da Pluggy.')
    } finally {
      setOcupado((o) => (o === 'conectar' ? null : o))
    }
  }

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Banco</CardTitle>
          <CardDescription className="mt-1">
            {conexoes.length ? 'Seus gastos entram sozinhos, já pagos e com categoria.' : 'Conecte pelo Open Finance e os gastos entram sozinhos.'}
          </CardDescription>
        </div>
        {conexoes.length > 0 && (
          <Button variant="outline" size="sm" onClick={sincronizar} disabled={!!ocupado || !online}>
            <RefreshCw className={ocupado === 'sincronizar' ? 'animate-spin' : undefined} strokeWidth={1.75} aria-hidden />
            {ocupado === 'sincronizar' ? 'Buscando…' : 'Sincronizar'}
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {conexoes.length > 0 && (
          <ul className="flex flex-col gap-2">
            {conexoes.map((c) => (
              <LinhaConexao key={c.id} c={c} reconectar={() => abrir(c.item_id)} />
            ))}
          </ul>
        )}

        <div className="flex flex-wrap gap-2">
          <Button variant={conexoes.length ? 'ghost' : 'default'} size="sm" onClick={() => abrir()} disabled={!!ocupado || !online}>
            <Landmark strokeWidth={1.75} aria-hidden />
            {ocupado === 'conectar' ? 'Abrindo…' : conexoes.length ? 'Conectar outro banco' : 'Conectar banco'}
          </Button>
          <Button variant="ghost" size="sm" aria-expanded={verCodigo} onClick={() => setVerCodigo((v) => !v)}>
            <Link2 strokeWidth={1.75} aria-hidden />
            Tenho o código
          </Button>
        </div>

        {verCodigo && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (codigo.trim()) conectar(codigo.trim())
            }}
          >
            <Input aria-label="Código da conexão (Item ID da Pluggy)" placeholder="Item ID da Pluggy" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
            <Button type="submit" disabled={!codigo.trim() || !!ocupado}>
              Conectar
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}

function LinhaConexao({ c, reconectar }: { c: ConexaoBanco; reconectar: () => void }) {
  const { atualizar, remover } = useDados()
  const problema = !!c.erro || ['LOGIN_ERROR', 'OUTDATED', 'WAITING_USER_INPUT'].includes(c.status)

  async function desconectar() {
    if (!window.confirm(`Desconectar ${c.banco || 'este banco'}? O que já entrou continua no app.`)) return
    if (await remover('bank_connections', c.id)) toast('Banco desconectado')
  }

  return (
    <li className="rounded-xl border p-3">
      <div className="flex items-center gap-3">
        {c.logo ? (
          <img src={c.logo} alt="" className="size-8 shrink-0 rounded-lg object-contain" />
        ) : (
          <Landmark className="size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{c.banco || 'Banco'}</p>
          <p className={problema ? 'text-xs font-medium text-destructive' : 'text-xs text-muted-foreground'}>
            {problema ? 'Precisa reconectar' : `Atualizado ${quando(c.ultima_sync)}`}
          </p>
        </div>
        {problema && (
          <Button variant="outline" size="sm" onClick={reconectar}>
            Reconectar
          </Button>
        )}
        <Button variant="ghost" size="icon" aria-label={`Desconectar ${c.banco || 'banco'}`} className="text-muted-foreground hover:text-destructive" onClick={desconectar}>
          <Trash2 className="size-4" strokeWidth={1.75} />
        </Button>
      </div>
      <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-[13px]">
        <Checkbox checked={c.importar_entradas} onCheckedChange={(v) => atualizar('bank_connections', c.id, { importar_entradas: v === true })} />
        <span>
          Lançar entradas (Pix recebido) como renda extra
          <span className="block text-xs text-muted-foreground">O salário é sempre pulado.</span>
        </span>
      </label>
    </li>
  )
}
