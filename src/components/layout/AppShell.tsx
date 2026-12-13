import {
  Bell,
  CalendarPlus,
  CheckSquare,
  Download,
  Grid2x2,
  Lock,
  Moon,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react'
import React, { useEffect, useMemo, useState } from 'react'
import { MOBILE_PRIMARY_IDS, NAV_ITEMS, type NavItem } from '../../config/navigation'
import { useLifeOS } from '../../context/LifeOSContext'
import { hapticTap } from '../../lib/haptics'
import { getNotificationPermission } from '../../lib/notifications'
import { cn, getTodayISO } from '../../lib/utils'
import type { ModuleId, TaskStatus } from '../../types/lifeos'
import { Button, CustomSelect, Input } from '../ui/Primitives'
import { AiAssistantDrawer } from './AiAssistantDrawer'
import { LoFiPlayer } from './LoFiPlayer'

const GROUPS: NavItem['group'][] = ['核心日常', '學習與成長', '財經與量化', '生活與系統']

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const QUICK_TASK_STATUS = [
  { value: 'inbox', label: '收件匣' },
  { value: 'q1', label: 'Q1 緊急重要' },
  { value: 'q2', label: 'Q2 重要不急' },
  { value: 'two_min', label: '兩分鐘快辦' },
]

export function AppShell({
  onLock,
  children,
}: {
  onLock: () => void
  children: React.ReactNode
}) {
  const {
    activeModule,
    setActiveModule,
    themeMode,
    toggleThemeMode,
    data,
    syncConfig,
    isSyncing,
    syncState,
    syncError,
    pendingSheetCount,
    syncNow,
    addTask,
    addCalendarEvent,
    toast,
  } = useLifeOS()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        setAiOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // S25+ Mobile One-Handed Quick-Capture Sheet
  const [quickOpen, setQuickOpen] = useState(false)
  const [quickMode, setQuickMode] = useState<'task' | 'event'>('task')
  const [qtTitle, setQtTitle] = useState('')
  const [qtStatus, setQtStatus] = useState<TaskStatus>('inbox')
  const [qeTitle, setQeTitle] = useState('')
  const [qeStart, setQeStart] = useState('09:00')
  const [qeEnd, setQeEnd] = useState('10:00')

  // Chrome Android PWA Install Banner
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installDismissed, setInstallDismissed] = useState(() => {
    try {
      return localStorage.getItem('jc_life_os_install_dismissed') === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstallPwa = async () => {
    if (!installPrompt) return
    hapticTap()
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null)
    }
  }

  const dismissInstallBanner = () => {
    setInstallDismissed(true)
    try {
      localStorage.setItem('jc_life_os_install_dismissed', '1')
    } catch {
      // ignore
    }
  }

  const notifGranted = getNotificationPermission() === 'granted'

  const badges = useMemo<Partial<Record<ModuleId, number>>>(() => {
    const openTasks = data.tasks.filter((t) => t.status !== 'done').length
    const pendingGemini = data.geminiZone.filter((g) => g.status === 'pending').length
    const activeProjects = data.projects.filter((p) => p.status === 'doing').length
    const readingBooks = data.books.filter((b) => b.status === 'reading').length
    return {
      calendar: pendingGemini > 0 ? pendingGemini : undefined,
      tasks: openTasks > 0 ? openTasks : undefined,
      projects: activeProjects > 0 ? activeProjects : undefined,
      reading: readingBooks > 0 ? readingBooks : undefined,
    }
  }, [data.tasks, data.geminiZone, data.projects, data.books])

  const activeNav = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0]
  const isConnected = Boolean(syncConfig.appsScriptUrl && syncConfig.passphrase)

  const handleSelectModule = (id: ModuleId) => {
    hapticTap()
    setActiveModule(id)
    setDrawerOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (quickMode === 'task') {
      if (!qtTitle.trim()) return
      addTask(qtTitle.trim(), qtStatus)
      setQtTitle('')
    } else {
      if (!qeTitle.trim()) return
      addCalendarEvent({
        title: qeTitle.trim(),
        date: getTodayISO(),
        start_time: qeStart,
        end_time: qeEnd,
        category: '一般',
        is_recurring: false,
        notes: '',
      })
      setQeTitle('')
    }
    hapticTap()
    setQuickOpen(false)
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Fixed Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] lg:flex">
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3.5">
          <button
            type="button"
            onClick={() => handleSelectModule('today')}
            className="flex cursor-pointer items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] font-serif-editorial text-sm font-bold text-[var(--accent)]">
              JC
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                Life OS
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                個人生活管理系統
              </div>
            </div>
          </button>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              id="btn-sync-desktop"
              onClick={() => void syncNow()}
              title={isConnected ? '同步 Google Sheets' : '同步設定'}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')} />
            </button>
            <button
              type="button"
              id="btn-theme-toggle-desktop"
              onClick={toggleThemeMode}
              title={themeMode === 'light' ? '切換至深色護眼模式' : '切換至暖米白紙感模式'}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            >
              {themeMode === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              id="btn-lock-desktop"
              onClick={onLock}
              title="鎖定網站"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--rust)]"
            >
              <Lock className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Navigation List */}
        <nav className="flex-1 overflow-y-auto px-3 py-2" aria-label="主導覽選單">
          {GROUPS.map((group) => (
            <div key={group} className="mb-2.5 last:mb-1">
              <div className="mb-1 px-2.5 text-[10px] font-medium tracking-wider text-[var(--text-muted)]">
                {group}
              </div>
              <div className="space-y-0.5">
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const Icon = item.icon
                  const active = item.id === activeModule
                  const badgeCount = badges[item.id]
                  return (
                    <button
                      key={item.id}
                      id={`nav-desktop-${item.id}`}
                      type="button"
                      onClick={() => handleSelectModule(item.id)}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-1.5 text-[13px] transition-colors',
                        active
                          ? 'bg-[var(--bg-surface)] font-semibold text-[var(--accent)] shadow-2xs ring-1 ring-[var(--border-subtle)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--text-primary)]'
                      )}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badgeCount !== undefined && (
                        <span
                          className={cn(
                            'font-mono-num rounded-full px-1.5 py-0.5 text-[11px] leading-none',
                            item.id === 'calendar'
                              ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                              : active
                                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                : 'bg-[var(--bg-surface-2)] text-[var(--text-muted)]'
                          )}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Live Auto-Sync Status Strip + Persistent Lo-Fi Player */}
        <div className="space-y-2 border-t border-[var(--border-subtle)] p-3">
          <button
            type="button"
            onClick={() => handleSelectModule('system')}
            title={syncError || '全程自動雙向同步中，無需手動點擊'}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
          >
            <span className="flex items-center gap-1.5 truncate">
              <ShieldCheck
                className={cn(
                  'h-3.5 w-3.5 shrink-0',
                  syncState === 'idle'
                    ? 'text-[var(--sage)]'
                    : syncState === 'syncing'
                      ? 'animate-pulse text-[var(--accent)]'
                      : syncState === 'error'
                        ? 'text-[var(--rust)]'
                        : 'text-[var(--amber)]'
                )}
              />
              <span className="truncate">
                {syncState === 'unconfigured'
                  ? '尚未綁定試算表'
                  : syncState === 'syncing'
                    ? '自動雙向同步中…'
                    : syncState === 'pending'
                      ? `待自動上傳（${pendingSheetCount}）`
                      : syncState === 'error'
                        ? '同步異常（點此檢查）'
                        : '自動雙向同步中'}
              </span>
            </span>
            <span className="font-mono-num shrink-0 text-[11px] text-[var(--text-muted)]">
              {syncConfig.lastSyncedAt ?? (isConnected ? '就緒' : '設定')}
            </span>
          </button>

          <LoFiPlayer />
        </div>
      </aside>

      {/* Mobile Top Bar (S25+ Safe Area Punch-hole Aware) */}
      <header className="pt-safe sticky top-0 z-20 flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 px-4 pb-2.5 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] font-serif-editorial text-xs font-bold text-[var(--accent)]">
            JC
          </div>
          <div>
            <span className="block text-sm font-semibold leading-tight text-[var(--text-primary)]">
              {activeNav.label}
            </span>
            <span className="block text-[10px] leading-tight text-[var(--text-muted)]">
              {syncState === 'syncing'
                ? '自動同步中…'
                : syncState === 'idle'
                  ? `已同步 ${syncConfig.lastSyncedAt || ''}`
                  : syncState === 'error'
                    ? '同步異常'
                    : 'S25+ PWA'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            id="btn-ai-mobile"
            onClick={() => {
              hapticTap()
              setAiOpen(true)
            }}
            className="flex h-8 items-center gap-1 cursor-pointer rounded-lg border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-2 text-xs font-semibold text-[var(--accent)]"
            aria-label="開啟 AI 秘書"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI</span>
          </button>
          <button
            type="button"
            id="btn-notif-mobile"
            onClick={() => handleSelectModule('system')}
            className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            aria-label="手機通知設定"
          >
            <Bell className="h-3.5 w-3.5" />
            {notifGranted && (
              <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--sage)]" />
            )}
          </button>
          <button
            type="button"
            id="btn-theme-toggle-mobile"
            onClick={() => {
              hapticTap()
              toggleThemeMode()
            }}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            aria-label="切換深淺色主題"
          >
            {themeMode === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            id="btn-lock-mobile"
            onClick={() => {
              hapticTap()
              onLock()
            }}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            aria-label="鎖定網站"
          >
            <Lock className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Chrome Android S25+ One-Tap Install Banner */}
      {installPrompt && !installDismissed && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs lg:hidden">
          <div className="min-w-0">
            <div className="font-semibold text-[var(--text-primary)]">安裝到 S25+ 主畫面</div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              全螢幕原生手感＋離線秒開＋系統通知
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button size="sm" variant="primary" onClick={() => void handleInstallPwa()}>
              <Download className="h-3 w-3" /> 安裝
            </Button>
            <button
              type="button"
              onClick={dismissInstallBanner}
              className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)]"
              aria-label="略過安裝提示"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="min-h-dvh pb-40 lg:pl-[264px] lg:pb-12">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </div>
      </main>

      {/* S25+ One-Handed Quick-Capture Floating Action Button (Mobile Only) */}
      <button
        type="button"
        id="btn-mobile-quick-fab"
        onClick={() => {
          hapticTap()
          setQuickOpen(true)
        }}
        className="fixed right-4 bottom-[122px] z-25 flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--accent-fg)] shadow-lg transition-transform active:scale-95 lg:hidden"
        aria-label="單手快速記一筆"
      >
        <Plus className="h-5 w-5" />
      </button>

      {/* Mobile Bottom Dock: Compact Lo-Fi Strip + 4+1 Primary Navigation */}
      <nav
        aria-label="手機底部導覽列"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/96 backdrop-blur-md lg:hidden"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)]/70 px-3 py-1.5">
          <span className="text-[11px] font-medium text-[var(--text-muted)]">Lo-Fi 專注電台</span>
          <LoFiPlayer compact />
        </div>
        <div className="grid grid-cols-5 px-1 pt-1.5 pb-1">
          {MOBILE_PRIMARY_IDS.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!
            const Icon = item.icon
            const active = activeModule === id && !drawerOpen
            const badgeCount = badges[id]
            return (
              <button
                key={id}
                id={`nav-mobile-${id}`}
                type="button"
                onClick={() => handleSelectModule(id)}
                className={cn(
                  'relative flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition-colors',
                  active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                )}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {badgeCount !== undefined && (
                    <span className="font-mono-num absolute -top-1.5 -right-2.5 rounded-full bg-[var(--accent)] px-1 text-[9px] leading-tight text-[var(--accent-fg)]">
                      {badgeCount}
                    </span>
                  )}
                </span>
                <span>{item.shortLabel}</span>
              </button>
            )
          })}

          <button
            id="nav-mobile-all"
            type="button"
            onClick={() => {
              hapticTap()
              setDrawerOpen((o) => !o)
            }}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition-colors',
              drawerOpen || !MOBILE_PRIMARY_IDS.includes(activeModule)
                ? 'text-[var(--accent)]'
                : 'text-[var(--text-muted)]'
            )}
          >
            <Grid2x2 className="h-5 w-5" />
            <span>全部分類</span>
          </button>
        </div>
      </nav>

      {/* Mobile One-Handed Quick-Capture Bottom Sheet */}
      {quickOpen && (
        <div className="fixed inset-0 z-45 flex items-end bg-black/40 backdrop-blur-[2px] lg:hidden">
          <div
            className="absolute inset-0"
            onClick={() => setQuickOpen(false)}
            aria-hidden="true"
          />
          <div className="pb-safe relative z-10 w-full rounded-t-3xl border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 pt-4 pb-6 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex gap-1.5 rounded-xl bg-[var(--bg-surface-2)] p-1">
                <button
                  type="button"
                  onClick={() => setQuickMode('task')}
                  className={cn(
                    'flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium',
                    quickMode === 'task'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)]'
                  )}
                >
                  <CheckSquare className="h-3.5 w-3.5" /> 快速記待辦
                </button>
                <button
                  type="button"
                  onClick={() => setQuickMode('event')}
                  className={cn(
                    'flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium',
                    quickMode === 'event'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)]'
                  )}
                >
                  <CalendarPlus className="h-3.5 w-3.5" /> 今日新行程
                </button>
              </div>
              <button
                type="button"
                onClick={() => setQuickOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-surface-2)] text-[var(--text-secondary)]"
                aria-label="關閉快速輸入"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleQuickSubmit} className="space-y-3">
              {quickMode === 'task' ? (
                <>
                  <Input
                    autoFocus
                    placeholder="輸入待辦事項…"
                    value={qtTitle}
                    onChange={(e) => setQtTitle(e.target.value)}
                    required
                  />
                  <CustomSelect
                    value={qtStatus}
                    onChange={(v) => setQtStatus(v as TaskStatus)}
                    options={QUICK_TASK_STATUS}
                  />
                </>
              ) : (
                <>
                  <Input
                    autoFocus
                    placeholder="輸入今天的新行程…"
                    value={qeTitle}
                    onChange={(e) => setQeTitle(e.target.value)}
                    required
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <Input type="time" value={qeStart} onChange={(e) => setQeStart(e.target.value)} />
                    <Input type="time" value={qeEnd} onChange={(e) => setQeEnd(e.target.value)} />
                  </div>
                </>
              )}
              <Button type="submit" variant="primary" className="w-full py-2.5">
                {quickMode === 'task' ? '加入待辦並自動同步' : '加入今日日曆並同步'}
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* Mobile "全部分類" Drawer Sheet */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/40 backdrop-blur-[2px] lg:hidden">
          <div
            className="absolute inset-0"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="pb-safe relative z-10 max-h-[82dvh] w-full overflow-y-auto rounded-t-3xl border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 pt-4 pb-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">全部分類（14 大模組）</h2>
                <p className="text-xs text-[var(--text-muted)]">點選任意模組快速切換</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-surface-2)] text-[var(--text-secondary)]"
                aria-label="關閉分類選單"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {GROUPS.map((group) => (
              <div key={group} className="mb-4">
                <div className="mb-2 text-xs font-medium text-[var(--text-muted)]">{group}</div>
                <div className="grid grid-cols-2 gap-2">
                  {NAV_ITEMS.filter((n) => n.group === group).map((item) => {
                    const Icon = item.icon
                    const active = activeModule === item.id
                    const badgeCount = badges[item.id]
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectModule(item.id)}
                        className={cn(
                          'flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm transition-colors',
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                        )}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {badgeCount !== undefined && (
                          <span className="font-mono-num rounded-full bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)]">
                            {badgeCount}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Desktop Floating AI Assistant Pill */}
      <button
        type="button"
        id="btn-ai-desktop"
        onClick={() => setAiOpen(true)}
        title="開啟 Life OS AI 秘書（Ctrl+J）"
        className="fixed right-6 bottom-6 z-30 hidden cursor-pointer items-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] shadow-lg transition-transform hover:scale-[1.02] active:scale-95 lg:flex"
      >
        <Sparkles className="h-4 w-4" />
        <span>AI 秘書</span>
      </button>

      {/* AI Assistant Drawer (Desktop Slide-over + Mobile Bottom Sheet) */}
      <AiAssistantDrawer open={aiOpen} onClose={() => setAiOpen(false)} />

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className={cn(
            'fixed inset-x-4 top-[calc(env(safe-area-inset-top,0px)+64px)] z-50 rounded-xl border px-4 py-2.5 text-center text-sm font-medium shadow-lg transition-all lg:inset-x-auto lg:top-4 lg:right-4 lg:text-left',
            toast.tone === 'success'
              ? 'border-[var(--sage)]/30 bg-[var(--bg-elevated)] text-[var(--sage)]'
              : toast.tone === 'warn'
                ? 'border-[var(--amber)]/30 bg-[var(--bg-elevated)] text-[var(--amber)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
          )}
        >
          {toast.text}
        </div>
      )}
    </div>
  )
}
