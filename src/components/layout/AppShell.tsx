import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  Database,
  FlaskConical,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  ScanLine,
  ShieldCheck,
  Upload,
  WalletCards,
  X,
} from 'lucide-react'
import { useAnalysis } from '../../context/AnalysisContext'
import { Button } from '../ui/Button'

const navigation = [
  { to: '/', label: 'Обзор', icon: LayoutDashboard, end: true },
  { to: '/transactions', label: 'Транзакции', icon: ArrowLeftRight },
  { to: '/accounts', label: 'Счета', icon: WalletCards },
  { to: '/graph', label: 'Граф связей', icon: Network },
  { to: '/about', label: 'О проекте', icon: Info },
]

function pageTitle(pathname: string): string {
  if (pathname.startsWith('/transactions/')) return 'Детали операции'
  if (pathname.startsWith('/transactions')) return 'Транзакции'
  if (pathname.startsWith('/accounts/')) return 'Детали счёта'
  if (pathname.startsWith('/accounts')) return 'Счета'
  if (pathname.startsWith('/graph')) return 'Граф связей'
  if (pathname.startsWith('/about')) return 'О проекте'
  return 'Обзор'
}

function connectionLabel(state: string): string {
  if (state === 'connecting') return 'API: отправка…'
  if (state === 'connected') return 'API подключён'
  if (state === 'error') return 'API: ошибка связи'
  return 'API не подключён'
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { connection } = useAnalysis()
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-accent">
          <ScanLine size={21} strokeWidth={1.8} aria-hidden="true" />
        </div>
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-bold tracking-tight text-primary">TRACE</span>
            <span className="text-lg font-medium text-accent">Lite</span>
          </div>
          <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-muted">
            Рабочее пространство
          </p>
        </div>
      </div>

      <div className="px-3">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
          Рабочее пространство
        </p>
        <nav className="space-y-1" aria-label="Основная навигация">
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-accent/10 text-accent'
                      : 'text-secondary hover:bg-raised hover:text-primary'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute left-0 h-5 w-0.5 rounded-full bg-accent" />}
                    <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>
      </div>

      <div className="mt-auto p-4">
        <div className="mb-4 rounded-lg border border-line bg-canvas/50 p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-secondary">
            <ShieldCheck size={15} className="text-accent" aria-hidden="true" />
            Человек принимает решение
          </div>
          <p className="mt-2 text-[11px] leading-5 text-muted">
            TRACE Lite помогает выбрать операции для проверки. Оценка не является доказательством мошенничества.
          </p>
        </div>
        <div className="flex items-center gap-2 px-1 text-[11px] text-muted" title="Базовый URL API настраивается через VITE_API_BASE_URL">
          <span
            className={`h-2 w-2 rounded-full ${
              connection === 'connected'
                ? 'bg-risk-low'
                : connection === 'error'
                  ? 'bg-risk-high'
                  : connection === 'connecting'
                    ? 'bg-risk-medium'
                    : 'bg-muted'
            }`}
          />
          {connectionLabel(connection)}
        </div>
      </div>
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const { mode, connection, busy, uploadCsv, exitDemo } = useAnalysis()

  useEffect(() => setMenuOpen(false), [location.pathname])

  const chooseFile = (file?: File) => {
    if (!file) return
    navigate('/')
    void uploadCsv(file)
  }

  const leaveDemo = () => {
    exitDemo()
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-canvas text-primary">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-[#082B27]">
        Перейти к содержимому
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] border-r border-line bg-sidebar lg:block">
        <SidebarContent />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/60"
            aria-label="Закрыть меню"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative h-full w-[280px] max-w-[85vw] border-r border-line bg-sidebar shadow-2xl">
            <button
              type="button"
              className="absolute right-3 top-4 rounded-md p-2 text-muted hover:bg-raised hover:text-primary"
              aria-label="Закрыть меню"
              onClick={() => setMenuOpen(false)}
            >
              <X size={19} />
            </button>
            <SidebarContent onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="min-h-screen lg:pl-[248px]">
        <header className="sticky top-0 z-30 border-b border-line bg-sidebar/95 backdrop-blur-sm">
          <div className="flex min-h-[73px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                className="rounded-lg border border-line p-2 text-secondary hover:bg-raised hover:text-primary lg:hidden"
                aria-label="Открыть меню"
                onClick={() => setMenuOpen(true)}
              >
                <Menu size={20} />
              </button>
              <div className="min-w-0">
                <div className="hidden items-center gap-2 text-[11px] text-muted sm:flex">
                  <span>TRACE Lite</span>
                  <span>/</span>
                  <span>Аналитика</span>
                </div>
                <h1 className="mt-0.5 truncate text-lg font-semibold tracking-tight text-primary sm:text-xl">
                  {pageTitle(location.pathname)}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <div
                className="hidden items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[11px] text-muted md:flex"
                title="Статус меняется после обращения к API"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    connection === 'connected'
                      ? 'bg-risk-low'
                      : connection === 'error'
                        ? 'bg-risk-high'
                        : connection === 'connecting'
                          ? 'bg-risk-medium'
                          : 'bg-muted'
                  }`}
                />
                {connectionLabel(connection)}
              </div>
              <input
                ref={inputRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                aria-label="Загрузить CSV через верхнюю панель"
                onChange={(event) => {
                  chooseFile(event.target.files?.[0])
                  event.target.value = ''
                }}
              />
              <Button
                variant="primary"
                size="sm"
                className="sm:min-h-10 sm:px-4 sm:text-sm"
                disabled={busy || mode === 'demo'}
                title={mode === 'demo' ? 'Выйдите из демо, чтобы загрузить CSV' : 'Загрузить CSV через API'}
                onClick={() => inputRef.current?.click()}
              >
                <Upload size={16} aria-hidden="true" />
                <span className="hidden sm:inline">{busy ? 'Отправка…' : 'Загрузить CSV'}</span>
                <span className="sm:hidden">CSV</span>
              </Button>
            </div>
          </div>
        </header>

        {mode === 'demo' && (
          <div className="sticky top-[73px] z-20 border-b border-risk-medium/25 bg-[#292519]">
            <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6 lg:px-8">
              <FlaskConical size={16} className="shrink-0 text-risk-medium" aria-hidden="true" />
              <strong className="text-xs font-bold uppercase tracking-wide text-risk-medium">
                ДЕМО — вымышленные данные
              </strong>
              <span className="hidden text-xs text-secondary sm:inline">
                Оценки заданы вручную для проверки интерфейса
              </span>
              <button
                type="button"
                className="ml-auto inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-secondary hover:bg-white/5 hover:text-primary"
                onClick={leaveDemo}
              >
                <LogOut size={14} aria-hidden="true" />
                Выйти из демо
              </button>
            </div>
          </div>
        )}

        <main id="main-content" className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
        <footer className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-4 pb-6 pt-2 text-[11px] text-muted sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5"><Database size={13} /> TRACE Lite · фронтенд-прототип</span>
          <span>Используйте только вымышленные данные</span>
        </footer>
      </div>
    </div>
  )
}
