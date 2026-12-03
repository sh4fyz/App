import { BrowserRouter, Route, Routes } from 'react-router'
import { Layout } from '@/components/layout/Layout'
import { Toaster } from '@/components/ui/sonner'
import { AuthProvider, useAuth } from '@/auth/AuthProvider'
import { DadosProvider } from '@/data/dados'
import { SincronizarSozinho } from '@/data/banco'
import { supabase } from '@/lib/supabase'
import Inicio from '@/pages/Inicio'
import Mais from '@/pages/Mais'
import Financas from '@/pages/financas/Financas'
import Estagio from '@/pages/estagio/Estagio'
import Relatorio from '@/pages/estagio/Relatorio'
import EmBreve from '@/pages/EmBreve'
import Configuracoes from '@/pages/Configuracoes'
import Trabalho from '@/pages/trabalho/Trabalho'
import Rotina from '@/pages/trabalho/Rotina'
import Estudos from '@/pages/estudos/Estudos'
import Materia from '@/pages/estudos/Materia'
import Entrar from '@/pages/conta/Entrar'
import NovaSenha from '@/pages/conta/NovaSenha'
import SemConfiguracao from '@/pages/conta/SemConfiguracao'

function Rotas() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Inicio />} />
          <Route path="trabalho" element={<Trabalho />} />
          <Route path="trabalho/rotina" element={<Rotina />} />
          <Route path="estudos" element={<Estudos />} />
          <Route path="estudos/:id" element={<Materia />} />
          <Route path="financeiro" element={<Financas />} />
          <Route path="estagio" element={<Estagio />} />
          <Route path="estagio/relatorio/:id" element={<Relatorio />} />
          <Route path="arquivos" element={<EmBreve id="arquivos" etapa={5} voltarPara="/mais" />} />
          <Route path="habitos" element={<EmBreve id="habitos" etapa={5} voltarPara="/mais" />} />
          <Route path="ideias" element={<EmBreve id="ideias" etapa={5} voltarPara="/mais" />} />
          <Route path="configuracoes" element={<Configuracoes />} />
          <Route path="mais" element={<Mais />} />
          <Route path="*" element={<Inicio />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

function Portao() {
  const { sessao, carregando, recuperandoSenha } = useAuth()
  if (!supabase) return <SemConfiguracao />
  if (carregando) return <div className="min-h-dvh" aria-busy="true" />
  if (recuperandoSenha) return <NovaSenha />
  if (!sessao) return <Entrar />
  return (
    <DadosProvider>
      <SincronizarSozinho />
      <Rotas />
    </DadosProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Portao />
      <Toaster />
    </AuthProvider>
  )
}
