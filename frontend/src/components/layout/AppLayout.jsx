import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  BellOff,
  Bot,
  Brain,
  Circle,
  LayoutDashboard,
  Moon,
  Plane,
  Sun,
  Workflow,
} from 'lucide-react'
import { useAlertStream } from '../../context/AlertStreamContext'

const cx = (...classes) => classes.filter(Boolean).join(' ')

const navItems = [
  {
    label: 'Dashboard',
    path: '/',
    icon: LayoutDashboard,
  },
  {
    label: 'Alerts',
    path: '/alerts',
    icon: AlertTriangle,
  },
  {
    label: 'Analytics',
    path: '/analytics',
    icon: BarChart3,
  },
  {
    label: 'AI Forecast',
    path: '/ai-forecast',
    icon: Brain,
  },
  {
    label: 'AI Agent',
    path: '/ai-agent',
    icon: Bot,
  },
  {
    label: 'Recovery Simulation',
    path: '/recovery-simulation',
    icon: Workflow,
  },
]

const destinationSummary = [
  { code: 'NRT', value: 523 },
  { code: 'AMS', value: 512 },
  { code: 'ICN', value: 509 },
  { code: 'BKK', value: 507 },
  { code: 'JFK', value: 506 },
]

function SidebarWidget({ title, subtitle, children }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-[11px] font-black uppercase tracking-[0.28em] text-cyan-700">
        {title}
      </p>

      {subtitle && (
        <p className="mt-2 text-xs leading-5 text-slate-500">{subtitle}</p>
      )}

      <div className="mt-4">{children}</div>
    </div>
  )
}

function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === 'dark'
  const Icon = isDark ? Sun : Moon

  return (
    <button
      type="button"
      onClick={onToggle}
      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-700 shadow-sm transition hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700"
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <Icon className="h-4 w-4" />
      {isDark ? 'Light Mode' : 'Dark Mode'}
    </button>
  )
}

function AlertSoundToggle({ soundEnabled, onToggle }) {
  const Icon = soundEnabled ? Bell : BellOff

  return (
    <button
      type="button"
      onClick={onToggle}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-black shadow-sm transition ${
        soundEnabled
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
          : 'border-slate-200 bg-white text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700'
      }`}
      title={soundEnabled ? 'Turn alert sound off' : 'Turn alert sound on'}
    >
      <Icon className="h-4 w-4" />
      {soundEnabled ? 'Sound On' : 'Sound Off'}
    </button>
  )
}

function getCurrentModuleName(pathname) {
  if (pathname === '/ai-agent') return 'AI Agent Operations'
  if (pathname === '/ai-forecast') return 'AI Forecast'
  if (pathname === '/alerts') return 'Alerts Monitoring'
  if (pathname === '/analytics') return 'Analytics'
  if (pathname === '/recovery-simulation') return 'Recovery Simulation'
  return 'ULD Tracking'
}

function Sidebar({ liveAlertCount }) {
  const location = useLocation()
  const pathname = location.pathname

  const showDashboardWidgets = pathname === '/' || pathname === '/dashboard'

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-slate-200 bg-white lg:flex lg:flex-col">
      <div className="flex h-full flex-col px-4 py-6">
        <div className="flex items-center gap-3 px-1">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-200 bg-cyan-50 text-cyan-700">
            <Plane className="h-5 w-5" />
          </div>

          <div>
            <h1 className="text-lg font-black tracking-tight text-slate-950">
              ULD Radar
            </h1>
            <p className="text-xs text-slate-500">Hybrid IoT + AI Tracking</p>
          </div>
        </div>

        <nav className="mt-9 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon
            const isAlertsItem = item.path === '/alerts'

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) =>
                  cx(
                    'flex items-center justify-between rounded-xl px-3 py-3 text-sm font-bold transition',
                    isActive
                      ? 'border border-cyan-200 bg-cyan-50 text-slate-950'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950',
                  )
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>

                {isAlertsItem && (
                  <span className="flex min-w-8 items-center justify-center rounded-full bg-red-500 px-2.5 py-1 text-xs font-black leading-none text-white shadow-sm">
                    {liveAlertCount}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        {showDashboardWidgets && (
          <div className="mt-8 space-y-4">
            <SidebarWidget title="Map Legend">
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
                  <Circle className="h-3 w-3 fill-emerald-500 text-emerald-500" />
                  Normal ULD
                </div>

                <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
                  <Circle className="h-3 w-3 fill-orange-500 text-orange-500" />
                  Operational Warning
                </div>

                <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
                  <Circle className="h-3 w-3 fill-red-500 text-red-500" />
                  Critical Alert
                </div>

                <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
                  <Circle className="h-3 w-3 fill-slate-400 text-slate-400" />
                  Selected ULD marker
                </div>
              </div>
            </SidebarWidget>

            <SidebarWidget
              title="Destination Summary"
              subtitle="Top assigned destination airports."
            >
              <div className="space-y-2">
                {destinationSummary.map((item) => (
                  <div
                    key={item.code}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700"
                  >
                    <span>{item.code}</span>
                    <span className="text-cyan-700">{item.value}</span>
                  </div>
                ))}
              </div>
            </SidebarWidget>
          </div>
        )}

        {!showDashboardWidgets && (
          <div className="mt-auto rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-white p-2 text-cyan-700 shadow-sm">
                <Activity className="h-4 w-4" />
              </div>

              <div>
                <p className="text-xs font-black uppercase tracking-wide text-slate-500">
                  Current Module
                </p>
                <p className="mt-1 text-sm font-black text-slate-950">
                  {getCurrentModuleName(pathname)}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}

export default function AppLayout({ children }) {
  const location = useLocation()
  const pathname = location.pathname

  const { stats, soundEnabled, toggleAlertSound } = useAlertStream()

  const liveAlertCount = Math.max(0, Number(stats?.streamedCount || 0))
  const isAiAgentPage = pathname === '/ai-agent'

  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('uld-dashboard-theme') || 'light'
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    document.body.setAttribute('data-theme', theme)
    localStorage.setItem('uld-dashboard-theme', theme)
  }, [theme])

  function handleToggleTheme() {
    setTheme((currentTheme) => (currentTheme === 'dark' ? 'light' : 'dark'))
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <Sidebar liveAlertCount={liveAlertCount} />

      <main className="min-h-screen lg:pl-64">
        {!isAiAgentPage && (
          <header className="border-b border-slate-200 bg-white/95 px-6 py-4 shadow-sm backdrop-blur">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.35em] text-cyan-700">
                  Aviation Logistics Dashboard
                </p>
                <h2 className="mt-1 text-lg font-black text-slate-950">
                  Hybrid ULD Tracking System
                </h2>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <ThemeToggle theme={theme} onToggle={handleToggleTheme} />

                <AlertSoundToggle
                  soundEnabled={soundEnabled}
                  onToggle={toggleAlertSound}
                />

                <div className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-black text-red-600">
                  Live Alerts: {liveAlertCount}
                </div>
              </div>
            </div>
          </header>
        )}

        <div className={isAiAgentPage ? 'min-h-screen' : 'p-6'}>
          {children || <Outlet />}
        </div>
      </main>
    </div>
  )
}