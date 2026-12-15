import { NavLink, Outlet } from 'react-router-dom'
import { useShop } from '../lib/session'
import { Icon } from './ui'
import { initials } from '../lib/format'

const TABS = [
  ['/', 'Início', 'inicio'],
  ['/agenda', 'Agenda', 'agenda'],
  ['/clientes', 'Clientes', 'clientes'],
  ['/servicos', 'Serviços', 'servicos'],
  ['/equipe', 'Equipe', 'equipe'],
  ['/ajustes', 'Ajustes', 'ajustes'],
] as const

export default function Layout() {
  const shop = useShop()
  return (
    <>
      <header className="bar">
        <div>
          <div className="brand">
            <i>{initials(shop.name)}</i>
            {shop.name}
          </div>
          <nav className="tnav" aria-label="Seções">
            {TABS.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'}>
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="wrap">
        <Outlet />
      </main>
      <nav className="tab" aria-label="Seções">
        {TABS.map(([to, label, icon]) => (
          <NavLink key={to} to={to} end={to === '/'}>
            <Icon name={icon} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  )
}
