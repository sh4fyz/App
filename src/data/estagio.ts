import type { DocumentoEstagio, Evento, PerfilEstagio, RegistroEstagio, TesteAplicado } from './tipos'
import { agendaDoDia, hhmm, type Compromisso } from './agenda'
import { DIAS_LONGOS, MESES, deIso, hoje, iso, somarDias } from '@/lib/datas'

export const DOCUMENTOS_SUGERIDOS = ['Termo de compromisso assinado', 'Plano de estágio', 'TCLE assinado', 'Folha de frequência assinada', 'Relatório entregue']
export const TESTES_COMUNS = ['WAIS-III', 'WISC-IV', 'BDI-II', 'BAI', 'HTP', 'Palográfico', 'Bender', 'Raven', 'BFP', 'SRQ-20']

/** Horas de um registro (0 se não tem entrada e saída) */
export function horasDe(r: Pick<RegistroEstagio, 'entrada' | 'saida'>) {
  if (!r.entrada || !r.saida) return 0
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  return Math.max(min(r.saida) - min(r.entrada), 0) / 60
}

/** "4h", "3h30" */
export function textoHoras(h: number) {
  const total = Math.round(h * 60)
  const hh = Math.floor(total / 60)
  const mm = total % 60
  return mm ? `${hh}h${String(mm).padStart(2, '0')}` : `${hh}h`
}

/** Registros dentro do período do perfil (ou todos) */
export function noPeriodo<T extends { data: string }>(lista: T[], inicio: string | null, fim: string | null) {
  return lista.filter((r) => (!inicio || r.data >= inicio) && (!fim || r.data <= fim))
}

export function resumoHoras(registros: RegistroEstagio[], perfil: PerfilEstagio | null) {
  const validos = noPeriodo(registros, perfil?.inicio ?? null, perfil?.fim ?? null)
  const feitas = validos.reduce((s, r) => s + horasDe(r), 0)
  const dias = new Set(validos.filter((r) => horasDe(r) > 0).map((r) => r.data)).size
  const meta = perfil?.meta_horas ?? null
  return { feitas, dias, meta, faltam: meta ? Math.max(meta - feitas, 0) : null }
}

/** Compromissos do estágio nos próximos dias, agrupados por dia */
export function agendaEstagio(eventos: Evento[], dias = 7) {
  const doEstagio = eventos.filter((e) => e.area === 'estagio')
  const lista: { data: string; itens: Compromisso[] }[] = []
  for (let i = 0; i < dias; i++) {
    const d = somarDias(hoje(), i)
    const itens = agendaDoDia(doEstagio, iso(d), d.getDay())
    if (itens.length) lista.push({ data: iso(d), itens })
  }
  return lista
}

const dataLonga = (s: string) => {
  const d = deIso(s)
  return `${DIAS_LONGOS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`
}

/**
 * Rascunho do relatório a partir dos registros, supervisões e testes do período.
 * Fica como texto simples para ela editar à vontade.
 */
export function montarRascunho(p: {
  inicio: string | null
  fim: string | null
  registros: RegistroEstagio[]
  testes: TesteAplicado[]
  documentos: DocumentoEstagio[]
  perfil: PerfilEstagio | null
}) {
  const regs = noPeriodo(p.registros, p.inicio, p.fim).sort((a, b) => a.data.localeCompare(b.data))
  const testes = noPeriodo(p.testes, p.inicio, p.fim).sort((a, b) => a.data.localeCompare(b.data))
  const horas = regs.reduce((s, r) => s + horasDe(r), 0)
  const dias = new Set(regs.filter((r) => horasDe(r) > 0).map((r) => r.data)).size
  const periodo =
    p.inicio && p.fim ? `${deIso(p.inicio).toLocaleDateString('pt-BR')} a ${deIso(p.fim).toLocaleDateString('pt-BR')}` : p.inicio ? `a partir de ${deIso(p.inicio).toLocaleDateString('pt-BR')}` : 'todo o período'

  const partes: string[] = []
  partes.push('IDENTIFICAÇÃO')
  if (p.perfil?.local) partes.push(`Local: ${p.perfil.local}`)
  if (p.perfil?.supervisora) partes.push(`Supervisão: ${p.perfil.supervisora}`)
  partes.push(`Período: ${periodo}`)
  partes.push(`Carga horária no período: ${textoHoras(horas)} em ${dias} ${dias === 1 ? 'dia' : 'dias'}`)

  const atividades = regs.filter((r) => r.tipo === 'registro')
  partes.push('', 'ATIVIDADES REALIZADAS')
  if (atividades.length) {
    for (const r of atividades) {
      const h = horasDe(r) ? ` (${hhmm(r.entrada)}–${hhmm(r.saida)})` : ''
      partes.push(`${dataLonga(r.data)}${h}`, r.texto.trim() || '(sem anotação)', '')
    }
  } else partes.push('Nenhum registro no período.', '')

  if (testes.length) {
    partes.push('INSTRUMENTOS APLICADOS')
    for (const t of testes) partes.push(`- ${deIso(t.data).toLocaleDateString('pt-BR')}: ${t.teste}${t.codigo ? ` (${t.codigo})` : ''}${t.obs ? ` — ${t.obs.trim()}` : ''}`)
    partes.push('')
  }

  const sup = regs.filter((r) => r.tipo === 'supervisao')
  if (sup.length) {
    partes.push('SUPERVISÕES')
    for (const r of sup) partes.push(`${dataLonga(r.data)}`, r.texto.trim(), '')
  }

  const docs = p.documentos
  if (docs.length) {
    partes.push('DOCUMENTOS')
    for (const d of docs) partes.push(`- [${d.feito ? 'x' : ' '}] ${d.titulo}`)
    partes.push('')
  }

  partes.push('REFLEXÕES E APRENDIZADOS', '(escreva aqui)', '', 'CONSIDERAÇÕES FINAIS', '(escreva aqui)')
  return partes.join('\n')
}
