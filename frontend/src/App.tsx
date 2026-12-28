import { Link, NavLink, useRoutes } from 'react-router'
import { navigation, routes } from './registry'

export function App() {
  const page = useRoutes([...routes, { path: '*', element: <NotFound /> }])
  return (
    <div className="layout">
      <aside className="sidebar">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span>
            Accountable
            <strong>Support</strong>
          </span>
        </Link>
        <nav aria-label="Main">
          {navigation.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'}>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main>{page}</main>
    </div>
  )
}

function NotFound() {
  return (
    <>
      <h1>Page not found</h1>
      <p>
        <Link to="/">Go to the tickets</Link>
      </p>
    </>
  )
}
