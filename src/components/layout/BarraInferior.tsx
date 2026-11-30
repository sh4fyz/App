import { NavLink } from 'react-router'
import { modulos, moduloMais } from '@/config/modulos'
import { cn } from '@/lib/utils'

/** Celular: barra inferior com os módulos principais + Mais */
export function BarraInferior() {
  const itens = [...modulos.filter((m) => m.inferior), moduloMais]
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+10px)] z-30 md:hidden"
    >
      <ul className="vidro mx-auto grid max-w-lg grid-cols-6 rounded-[26px] px-1">
        {itens.map((m) => {
          const Icone = m.icone
          return (
            <li key={m.id}>
              <NavLink
                to={m.caminho}
                end={m.caminho === '/'}
                className={({ isActive }) =>
                  cn(
                    'relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-[22px] text-[11px] font-medium text-zinc-600 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/40',
                    isActive && 'text-primary'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {/* brilho roxo atrás da aba ativa */}
                    {isActive && (
                      <span aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 h-12 w-14 -translate-1/2 rounded-full bg-violet-500/45 blur-lg" />
                    )}
                    <Icone className="relative size-5" strokeWidth={1.75} aria-hidden />
                    <span className="relative">{m.tituloCurto ?? m.titulo}</span>
                  </>
                )}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
