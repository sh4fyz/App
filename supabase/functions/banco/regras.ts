// Regras puras da sincronização: o que pular, que categoria usar e qual conta fixa bate.
// Sem dependência de Deno, para poder testar no Node.

export type Transacao = {
  id: string
  description: string
  descriptionRaw?: string | null
  amount: number
  date: string
  type: 'DEBIT' | 'CREDIT'
  status?: 'PENDING' | 'POSTED'
  category?: string | null
  creditCardMetadata?: { installmentNumber?: number | null; totalInstallments?: number | null } | null
}

export type ContaFixa = { id: string; descricao: string; valor: number; dia_vencimento: number; ativa: boolean }

export const sem = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** Movimentos que não são gasto nem renda de verdade */
export function pular(t: Transacao, tipoConta: 'BANK' | 'CREDIT'): string | null {
  if (t.status === 'PENDING') return 'pendente'
  const cat = sem(t.category ?? '')
  const desc = sem(`${t.description} ${t.descriptionRaw ?? ''}`)
  if (cat.includes('credit card payment') || /pag(amento|to)?\.? ?(de )?fatura|fatura (do )?cart/.test(desc)) return 'fatura'
  // no cartão, entrada = pagamento da fatura ou estorno
  if (tipoConta === 'CREDIT' && t.type === 'CREDIT') return 'fatura'
  if (cat.startsWith('same person transfer')) return 'mesma pessoa'
  if (cat.startsWith('investments') || /aplicacao|resgate|rdb|cdb|poupanca/.test(desc)) return 'investimento'
  return null
}

/** Salário: categoria da Pluggy ou valor perto do salário cadastrado */
export function ehSalario(t: Transacao, salario: number | null) {
  const cat = sem(t.category ?? '')
  if (cat.startsWith('salary')) return true
  if (/salario|folha|proventos/.test(sem(t.description))) return true
  return !!salario && Math.abs(Math.abs(t.amount) - salario) <= salario * 0.05
}

// categoria da Pluggy (em inglês) ou palavras da descrição → categoria do app
const MAPA: { app: string; cat?: RegExp; desc?: RegExp }[] = [
  { app: 'Mercado', cat: /^groceries/, desc: /mercado|supermerc|atacad|hortifruti|padaria|carrefour|assai|pao de acucar/ },
  { app: 'Transporte', cat: /^transportation/, desc: /uber|99 ?(pop|app|taxi)|cabify|metro|sptrans|bilhete unico|posto|combust|estacion/ },
  { app: 'Assinaturas', cat: /digital services|streaming/, desc: /netflix|spotify|disney|hbo|max\.com|prime video|amazon prime|youtube|deezer|globoplay|icloud|google one|apple\.com/ },
  { app: 'Saúde', cat: /^healthcare/, desc: /farmacia|drogaria|droga ?raia|drogasil|pague menos|laborat|clinica|hospital|consulta/ },
  { app: 'Faculdade', cat: /education/, desc: /faculdade|fcmscsp|santa casa|mensalidade|livraria|xerox|copiadora/ },
  { app: 'Moradia', cat: /^housing/, desc: /aluguel|condominio|enel|sabesp|comgas|luz|energia|agua|internet|vivo|claro/ },
  { app: 'Lazer', cat: /^(leisure|food and drinks|travel)/, desc: /ifood|rappi|restaurante|lanchon|bar |cinema|ingresso|show/ },
]

/** Nome da categoria do app para a transação (ou null) */
export function categoriaApp(t: Transacao): string | null {
  const cat = sem(t.category ?? '')
  const desc = sem(` ${t.description} `)
  for (const m of MAPA) if (m.cat && cat && m.cat.test(cat)) return m.app
  for (const m of MAPA) if (m.desc && m.desc.test(desc)) return m.app
  return cat ? 'Outros' : null
}

/** "Compra X (2/10)" quando é parcela do cartão */
export function descricao(t: Transacao) {
  const base = t.description.trim().slice(0, 180) || 'Gasto no banco'
  const p = t.creditCardMetadata
  return p?.installmentNumber && p.totalInstallments && p.totalInstallments > 1 ? `${base} (${p.installmentNumber}/${p.totalInstallments})` : base
}

/** Conta fixa ativa com valor parecido (±10%) e alguma palavra do nome na descrição */
export function contaFixaQueBate(t: Transacao, fixas: ContaFixa[]): ContaFixa | null {
  const valor = Math.abs(t.amount)
  const desc = sem(`${t.description} ${t.descriptionRaw ?? ''}`)
  return (
    fixas.find((f) => {
      if (!f.ativa || Math.abs(f.valor - valor) > f.valor * 0.1) return false
      const palavras = sem(f.descricao).split(/[^a-z0-9]+/).filter((w) => w.length >= 4)
      return palavras.some((w) => desc.includes(w))
    }) ?? null
  )
}

/** Data de vencimento da conta fixa no mês da transação (dia 31 em fevereiro vira 28/29) */
export function vencimentoNoMes(data: string, dia: number) {
  const [a, m] = data.slice(0, 7).split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate()
  return `${data.slice(0, 7)}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`
}
