import Landing from './pages/Landing.jsx'
import Dashboard from './pages/Dashboard.jsx'

export default function App() {
  const isDashboard = window.location.pathname.startsWith('/dashboard')
  return isDashboard ? <Dashboard /> : <Landing />
}
