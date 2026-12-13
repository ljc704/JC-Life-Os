import {
  Grid2x2,
  Lock,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react'
import React, { useMemo, useState } from 'react'
import { MOBILE_PRIMARY_IDS, NAV_ITEMS, type NavItem } from '../../config/navigation'
import { useLifeOS } from '../../context/LifeOSContext'
import { cn } from '../../lib/utils'
import type { ModuleId } from '../../types/lifeos'
import { LoFiPlayer } from './LoFiPlayer'

const GROUPS: NavItem['group'][] = ['核心日常', '學習與成長', '財經與量化', '生活與系統']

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
    toast,
  } = useLifeOS()

  const [drawerOpen, setDrawerOpen] = useState(false)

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
    setActiveModule(id)
    setDrawerOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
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

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 px-4 py-2.5 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] font-serif-editorial text-xs font-bold text-[var(--accent)]">
            JC
          </div>
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            {activeNav.label}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            id="btn-sync-mobile"
            onClick={() => void syncNow()}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            aria-label="同步資料"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')} />
          </button>
          <button
            type="button"
            id="btn-theme-toggle-mobile"
            onClick={toggleThemeMode}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            aria-label="切換深淺色主題"
          >
            {themeMode === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            id="btn-lock-mobile"
            onClick={onLock}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            aria-label="鎖定網站"
          >
            <Lock className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="min-h-dvh pb-36 lg:pl-[264px] lg:pb-12">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </div>
      </main>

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
            onClick={() => setDrawerOpen((o) => !o)}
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

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className={cn(
            'fixed top-4 right-4 z-50 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-lg transition-all',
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
