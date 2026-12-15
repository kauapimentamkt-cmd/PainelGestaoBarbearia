import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './styles.css'
import { SessionProvider, useSession } from './lib/session'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import Login from './pages/Login'
import Onboarding from './pages/Onboarding'
import Inicio from './pages/Inicio'
import Agenda from './pages/Agenda'
import Clientes from './pages/Clientes'
import Servicos from './pages/Servicos'
import Equipe from './pages/Equipe'
import Ajustes from './pages/Ajustes'

function App() {
  const { session, shop, loading } = useSession()
  if (loading) return <Loading />
  if (!session) return <Login />
  if (!shop) return <Onboarding />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="agenda" element={<Agenda />} />
        <Route path="clientes" element={<Clientes />} />
        <Route path="servicos" element={<Servicos />} />
        <Route path="equipe" element={<Equipe />} />
        <Route path="ajustes" element={<Ajustes />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <SessionProvider>
        <App />
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
)
