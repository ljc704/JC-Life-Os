import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createEmptyData, createOptionalDemoData } from '../data/mockData'
import {
  fetchFromAppsScript,
  isRemoteConfigured,
  pushAllDataToAppsScript,
  pushSheetsBatchToAppsScript,
} from '../lib/api'
import { getSitePasswordHash, setSitePasswordHash } from '../lib/auth'
import { hapticSuccess } from '../lib/haptics'
import { getNotificationPermission, sendLocalNotification } from '../lib/notifications'
import { getTodayISO, getTodayWeekday, makeId } from '../lib/utils'
import type {
  BookItem,
  CalendarEvent,
  CounterItem,
  DividendItem,
  GeminiZoneItem,
  GradResearchItem,
  GradeRow,
  HabitItem,
  HabitLogItem,
  LifeOSData,
  ModuleId,
  NetWorthRow,
  ProjectItem,
  QuantDevItem,
  QuoteItem,
  ScheduleBaseSlot,
  SportsLifeItem,
  StudyMatrixRow,
  SubtaskItem,
  SyncConfig,
  SystemConfigRow,
  TaskItem,
  TaskStatus,
  ThemeMode,
  ThemePreset,
  VocabItem,
  WatchlistItem,
} from '../types/lifeos'

const STORAGE_DATA_KEY = 'jc_life_os_data_v2'
const STORAGE_SYNC_KEY = 'jc_life_os_sync_config_v1'
const STORAGE_THEME_KEY = 'jc_life_os_theme_v1'
const STORAGE_DIRTY_KEY = 'jc_life_os_dirty_sheets_v1'

const AUTO_PULL_INTERVAL_MS = 60_000 // 每 60 秒背景自動拉取
const FOCUS_SYNC_COOLDOWN_MS = 10_000 // 切回分頁最短間隔 10 秒
const WRITE_DEBOUNCE_MS = 600 // 連續修改合併為單次原子寫入

export type AutoSyncState = 'unconfigured' | 'idle' | 'syncing' | 'pending' | 'error'

interface ToastMessage {
  id: string
  text: string
  tone?: 'default' | 'success' | 'warn'
}

interface LifeOSContextValue {
  activeModule: ModuleId
  setActiveModule: (m: ModuleId) => void
  themePreset: ThemePreset
  setThemePreset: (t: ThemePreset) => void
  themeMode: ThemeMode
  setThemeMode: (m: ThemeMode) => void
  toggleThemeMode: () => void
  data: LifeOSData
  syncConfig: SyncConfig
  updateSyncConfig: (patch: Partial<SyncConfig>) => void
  isSyncing: boolean
  syncState: AutoSyncState
  syncError: string | null
  pendingSheetCount: number
  syncNow: () => Promise<void>
  pushAllToSheets: () => Promise<void>
  adoptRemotePairing: (
    appsScriptUrl: string,
    passphrase: string,
    opts?: { themePreset?: ThemePreset; themeMode?: ThemeMode }
  ) => Promise<{ ok: boolean; message: string; cloudAuthHash?: string }>
  syncSitePasswordHash: (hash: string) => void
  syncGeminiZone: () => number
  addGeminiItem: (item: Omit<GeminiZoneItem, 'id' | 'status' | 'created_at'>) => void
  deleteGeminiItem: (id: string) => void
  clearAllData: () => void
  loadDemoData: () => void
  importBackupData: (raw: string) => boolean
  toast: ToastMessage | null
  showToast: (text: string, tone?: 'default' | 'success' | 'warn') => void

  // Calendar & Weekly Schedule
  addCalendarEvent: (ev: Omit<CalendarEvent, 'id'>) => void
  updateCalendarEvent: (id: string, patch: Partial<Omit<CalendarEvent, 'id'>>) => void
  deleteCalendarEvent: (id: string) => void
  addScheduleSlot: (slot: Omit<ScheduleBaseSlot, 'id'>) => void
  updateScheduleSlot: (id: string, patch: Partial<Omit<ScheduleBaseSlot, 'id'>>) => void
  deleteScheduleSlot: (id: string) => void

  // Tasks
  addTask: (title: string, status?: TaskStatus, due_date?: string, target?: string) => void
  updateTask: (id: string, patch: Partial<Omit<TaskItem, 'id'>>) => void
  updateTaskStatus: (id: string, status: TaskStatus) => void
  deleteTask: (id: string) => void

  // Projects & Subtasks
  addProject: (p: Omit<ProjectItem, 'id'>) => void
  updateProject: (id: string, patch: Partial<Omit<ProjectItem, 'id'>>) => void
  updateProjectStatus: (id: string, status: ProjectItem['status']) => void
  deleteProject: (id: string) => void
  toggleSubtask: (id: string) => void
  addSubtask: (projectId: string, title: string) => void
  updateSubtask: (id: string, title: string) => void
  deleteSubtask: (id: string) => void
  applySubtaskTemplate: (projectId: string, items: string[]) => void

  // Study & GPA
  toggleStudyMatrixCell: (id: string, field: 'read_1' | 'read_2' | 'past_exam' | 'mock_exam') => void
  addStudyMatrixRow: (row: Omit<StudyMatrixRow, 'id'>) => void
  updateStudyMatrixRow: (id: string, patch: Partial<Omit<StudyMatrixRow, 'id'>>) => void
  deleteStudyMatrixRow: (id: string) => void
  addGradeRow: (row: Omit<GradeRow, 'id'>) => void
  updateGradeRow: (id: string, patch: Partial<Omit<GradeRow, 'id'>>) => void
  deleteGradeRow: (id: string) => void

  // Research
  addGradResearch: (item: Omit<GradResearchItem, 'id'>) => void
  updateGradResearch: (id: string, patch: Partial<Omit<GradResearchItem, 'id'>>) => void
  deleteGradResearch: (id: string) => void
  cycleGradResearchStatus: (id: string) => void

  // Reading & Quotes
  addBook: (book: Omit<BookItem, 'id' | 'updated_at'>) => void
  updateBook: (id: string, patch: Partial<Omit<BookItem, 'id'>>) => void
  updateBookProgress: (id: string, current_page: number, status?: BookItem['status']) => void
  deleteBook: (id: string) => void
  addQuote: (q: Omit<QuoteItem, 'id'>) => void
  updateQuote: (id: string, patch: Partial<Omit<QuoteItem, 'id'>>) => void
  deleteQuote: (id: string) => void

  // Finance News & Vocab
  refreshRssNews: () => Promise<void>
  deleteFinanceNews: (id: string) => void
  addVocab: (v: Omit<VocabItem, 'id' | 'created_at'>) => void
  updateVocab: (id: string, patch: Partial<Omit<VocabItem, 'id'>>) => void
  deleteVocab: (id: string) => void

  // Net Worth, Watchlist, Dividends
  addNetWorthRow: (row: NetWorthRow) => void
  deleteNetWorthRow: (month: string) => void
  addWatchlistItem: (item: Omit<WatchlistItem, 'id'>) => void
  updateWatchlistItem: (id: string, patch: Partial<Omit<WatchlistItem, 'id'>>) => void
  deleteWatchlistItem: (id: string) => void
  addDividend: (item: Omit<DividendItem, 'id'>) => void
  deleteDividend: (id: string) => void

  // Quant Dev
  addQuantDevItem: (item: Omit<QuantDevItem, 'id' | 'updated_at'>) => void
  updateQuantDevItem: (id: string, patch: Partial<Omit<QuantDevItem, 'id'>>) => void
  deleteQuantDevItem: (id: string) => void

  // Counters
  addCounter: (item: Omit<CounterItem, 'id'>) => void
  updateCounter: (id: string, patch: Partial<Omit<CounterItem, 'id'>>) => void
  deleteCounter: (id: string) => void
  toggleCounterPin: (id: string) => void
  resetCounterDate: (id: string) => void

  // Sports & Life
  addSportsLifeItem: (item: Omit<SportsLifeItem, 'id'>) => void
  updateSportsLifeItem: (id: string, patch: Partial<Omit<SportsLifeItem, 'id'>>) => void
  deleteSportsLifeItem: (id: string) => void
  toggleSportsLifeDone: (id: string) => void
  resetPackingList: (bucket: 'out' | 'home') => void

  // System Config, Morning Briefing & Push Notifications
  upsertSystemConfig: (row: SystemConfigRow) => void
  upsertSystemConfigBatch: (rows: SystemConfigRow[], toastText?: string) => void
  deleteSystemConfig: (key: string) => void
  sendMorningBriefingNow: () => Promise<void>
  testPushNotification: () => Promise<void>

  // Daily Habits & Heatmap
  addHabit: (title: string, category?: string) => void
  updateHabit: (id: string, patch: Partial<Omit<HabitItem, 'id'>>) => void
  deleteHabit: (id: string) => void
  toggleHabitLog: (habitId: string, dateISO?: string) => void
}

const LifeOSContext = createContext<LifeOSContextValue | null>(null)

function loadDirtySet(): Set<keyof LifeOSData> {
  try {
    const raw = localStorage.getItem(STORAGE_DIRTY_KEY)
    if (raw) {
      const arr = JSON.parse(raw) as (keyof LifeOSData)[]
      if (Array.isArray(arr)) return new Set(arr)
    }
  } catch {
    // ignore
  }
  return new Set()
}

function saveDirtySet(set: Set<keyof LifeOSData>) {
  try {
    localStorage.setItem(STORAGE_DIRTY_KEY, JSON.stringify(Array.from(set)))
  } catch {
    // ignore
  }
}

export function LifeOSProvider({ children }: { children: React.ReactNode }) {
  const [activeModule, setActiveModule] = useState<ModuleId>('today')

  const [themePreset, setThemePreset] = useState<ThemePreset>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_THEME_KEY) || '{}')
      return saved.preset === 'mono' ? 'mono' : 'paper'
    } catch {
      return 'paper'
    }
  })

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_THEME_KEY) || '{}')
      return saved.mode === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })

  const [data, setData] = useState<LifeOSData>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_DATA_KEY)
      if (raw) return { ...createEmptyData(), ...(JSON.parse(raw) as Partial<LifeOSData>) }
    } catch {
      // fall through
    }
    return createEmptyData()
  })

  const [syncConfig, setSyncConfig] = useState<SyncConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SYNC_KEY)
      if (raw) return JSON.parse(raw) as SyncConfig
    } catch {
      // fall through
    }
    return {
      appsScriptUrl: '',
      passphrase: '',
      lastSyncedAt: null,
      autoSyncOnLoad: true,
    }
  })

  const dataRef = useRef(data)
  dataRef.current = data

  const syncConfigRef = useRef(syncConfig)
  syncConfigRef.current = syncConfig

  const dirtySheetsRef = useRef<Set<keyof LifeOSData>>(loadDirtySet())
  const writeVersionRef = useRef<Record<string, number>>({})
  const writeDebounceRef = useRef<number | null>(null)
  const isFlushingRef = useRef(false)
  const isPullingRef = useRef(false)
  const lastPullTimestampRef = useRef(0)

  const [pendingSheetCount, setPendingSheetCount] = useState(() => dirtySheetsRef.current.size)
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const showToast = useCallback((text: string, tone: 'default' | 'success' | 'warn' = 'default') => {
    const id = makeId('toast')
    setToast({ id, text, tone })
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev))
    }, 3200)
  }, [])

  const updateSyncConfig = useCallback((patch: Partial<SyncConfig>) => {
    setSyncConfig((prev) => ({ ...prev, ...patch }))
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themePreset)
    document.documentElement.setAttribute('data-mode', themeMode)
    document.documentElement.style.colorScheme = themeMode
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      const color =
        themeMode === 'dark'
          ? themePreset === 'paper'
            ? '#1A1916'
            : '#121212'
          : themePreset === 'paper'
            ? '#F4EFE6'
            : '#F5F5F5'
      metaTheme.setAttribute('content', color)
    }
    localStorage.setItem(STORAGE_THEME_KEY, JSON.stringify({ preset: themePreset, mode: themeMode }))
  }, [themePreset, themeMode])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(data))
    } catch {
      // ignore quota error
    }
  }, [data])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SYNC_KEY, JSON.stringify(syncConfig))
    } catch {
      // ignore
    }
  }, [syncConfig])

  const toggleThemeMode = useCallback(() => {
    setThemeMode((prev) => (prev === 'light' ? 'dark' : 'light'))
  }, [])

  /**
   * Flush all pending dirty sheets to Google Apps Script in ONE atomic batch POST.
   * Preserves any keys modified again while the request is in flight.
   */
  const flushDirtySheets = useCallback(async (): Promise<boolean> => {
    const cfg = syncConfigRef.current
    if (!isRemoteConfigured(cfg)) return true
    if (dirtySheetsRef.current.size === 0) return true
    if (isFlushingRef.current) return false

    isFlushingRef.current = true
    setIsSyncing(true)

    try {
      const keysToFlush = Array.from(dirtySheetsRef.current)
      const snapshotVersions: Record<string, number> = {}
      const payload: Partial<LifeOSData> = {}

      keysToFlush.forEach((key) => {
        snapshotVersions[key] = writeVersionRef.current[key] || 0
        ;(payload as Record<string, unknown>)[key] = dataRef.current[key]
      })

      const res = await pushSheetsBatchToAppsScript(cfg, payload)
      if (res.ok) {
        keysToFlush.forEach((key) => {
          // Only clear dirty flag if user didn't edit this sheet again during flight
          if ((writeVersionRef.current[key] || 0) === snapshotVersions[key]) {
            dirtySheetsRef.current.delete(key)
          }
        })
        saveDirtySet(dirtySheetsRef.current)
        setPendingSheetCount(dirtySheetsRef.current.size)
        setSyncError(null)
        updateSyncConfig({
          lastSyncedAt:
            res.syncedAt?.slice(-5) ||
            new Date().toLocaleTimeString('zh-TW', {
              hour12: false,
              hour: '2-digit',
              minute: '2-digit',
            }),
        })
        // If user edited again during flight, schedule another flush automatically
        if (dirtySheetsRef.current.size > 0) {
          if (writeDebounceRef.current !== null) window.clearTimeout(writeDebounceRef.current)
          writeDebounceRef.current = window.setTimeout(() => {
            void flushDirtySheets()
          }, WRITE_DEBOUNCE_MS)
        }
        return true
      } else {
        setSyncError(res.message)
        return false
      }
    } finally {
      isFlushingRef.current = false
      setIsSyncing(isPullingRef.current)
    }
  }, [updateSyncConfig])

  /**
   * Schedule debounced automatic push after any local edit.
   */
  const scheduleAutoPush = useCallback(
    (keys: (keyof LifeOSData)[]) => {
      keys.forEach((k) => {
        dirtySheetsRef.current.add(k)
        writeVersionRef.current[k] = (writeVersionRef.current[k] || 0) + 1
      })
      saveDirtySet(dirtySheetsRef.current)
      setPendingSheetCount(dirtySheetsRef.current.size)

      if (!isRemoteConfigured(syncConfigRef.current)) return
      if (writeDebounceRef.current !== null) {
        window.clearTimeout(writeDebounceRef.current)
      }
      writeDebounceRef.current = window.setTimeout(() => {
        writeDebounceRef.current = null
        void flushDirtySheets()
      }, WRITE_DEBOUNCE_MS)
    },
    [flushDirtySheets]
  )

  /**
   * Pull latest state from Google Sheets (auto-flushing any pending local edits first
   * so user changes are never overwritten).
   */
  const pullFromCloud = useCallback(
    async ({ silent = true, force = false } = {}) => {
      const cfg = syncConfigRef.current
      if (!isRemoteConfigured(cfg)) {
        if (!silent) {
          showToast('尚未綁定 Apps Script 網址與通關密語，請至「覆盤與系統」設定一次即可全自動同步')
        }
        return
      }
      if (isPullingRef.current) return
      if (!force && Date.now() - lastPullTimestampRef.current < FOCUS_SYNC_COOLDOWN_MS) return

      // Flush local dirty changes BEFORE pulling cloud snapshot
      if (dirtySheetsRef.current.size > 0) {
        const flushed = await flushDirtySheets()
        if (!flushed || dirtySheetsRef.current.size > 0) {
          return
        }
      }

      isPullingRef.current = true
      setIsSyncing(true)
      lastPullTimestampRef.current = Date.now()

      try {
        const res = await fetchFromAppsScript(cfg, 'read_all')
        if (res.ok && res.data) {
          const cloudData = res.data
          let needsConfigBootstrap = false

          setData((prev) => {
            const merged = { ...prev }
            ;(Object.keys(cloudData) as (keyof LifeOSData)[]).forEach((k) => {
              // Never overwrite a sheet that became dirty while GET was in flight
              if (dirtySheetsRef.current.has(k)) return
              const incoming = cloudData[k]
              if (!Array.isArray(incoming)) return

              // Preserve local verified RSS list if cloud 18_System_Config is empty
              if (k === 'systemConfig' && incoming.length === 0 && prev.systemConfig.length > 0) {
                needsConfigBootstrap = true
                return
              }
              ;(merged as Record<string, unknown>)[k] = incoming
            })

            // Sync cross-device login password hash (SHA-256 only, never plaintext)
            if (!dirtySheetsRef.current.has('systemConfig')) {
              const cloudHashRow = merged.systemConfig.find((r) => r.key === 'site_auth_hash')
              const cloudHash = cloudHashRow?.value?.trim() || ''
              const localHash = getSitePasswordHash() || ''
              if (cloudHash) {
                if (cloudHash !== localHash) {
                  setSitePasswordHash(cloudHash)
                }
              } else if (localHash) {
                merged.systemConfig = [
                  ...merged.systemConfig,
                  {
                    key: 'site_auth_hash',
                    value: localHash,
                    description: '跨裝置同步的進站登入密碼雜湊（SHA-256，不含明文）',
                  },
                ]
                needsConfigBootstrap = true
              }
            }

            return merged
          })

          if (needsConfigBootstrap) {
            scheduleAutoPush(['systemConfig'])
          }

          setSyncError(null)
          updateSyncConfig({
            lastSyncedAt:
              res.syncedAt?.slice(-5) ||
              new Date().toLocaleTimeString('zh-TW', {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
              }),
          })

          if ((res.geminiSyncedCount || 0) > 0) {
            showToast(`已自動從 Gemini 專區歸類 ${res.geminiSyncedCount} 筆新資料`, 'success')
          } else if (!silent) {
            showToast(res.message || '雙向同步完成', 'success')
          }
        } else {
          setSyncError(res.message)
          if (!silent) showToast(res.message, 'warn')
        }
      } finally {
        isPullingRef.current = false
        setIsSyncing(isFlushingRef.current)
      }
    },
    [flushDirtySheets, scheduleAutoPush, showToast, updateSyncConfig]
  )

  const syncNow = useCallback(async () => {
    await pullFromCloud({ silent: false, force: true })
  }, [pullFromCloud])

  const pushAllToSheets = useCallback(async () => {
    setIsSyncing(true)
    try {
      const res = await pushAllDataToAppsScript(syncConfigRef.current, dataRef.current)
      if (res.ok) {
        dirtySheetsRef.current.clear()
        saveDirtySet(dirtySheetsRef.current)
        setPendingSheetCount(0)
        setSyncError(null)
        updateSyncConfig({
          lastSyncedAt:
            res.syncedAt?.slice(-5) ||
            new Date().toLocaleTimeString('zh-TW', {
              hour12: false,
              hour: '2-digit',
              minute: '2-digit',
            }),
        })
        showToast(res.message || '已全量上傳至 Google Sheets', 'success')
      } else {
        setSyncError(res.message)
        showToast(res.message, 'warn')
      }
    } finally {
      setIsSyncing(false)
    }
  }, [showToast, updateSyncConfig])

  /**
   * Pair a new device (e.g. Samsung S25+) with an existing PC's Google Sheets backend.
   * Clears any local dirty queue first so empty phone state never overwrites PC data,
   * validates credentials live against Apps Script, and hydrates all 20 sheets cleanly.
   */
  const adoptRemotePairing = useCallback(
    async (
      appsScriptUrl: string,
      passphrase: string,
      opts?: { themePreset?: ThemePreset; themeMode?: ThemeMode }
    ): Promise<{ ok: boolean; message: string; cloudAuthHash?: string }> => {
      const candidate: SyncConfig = {
        appsScriptUrl: appsScriptUrl.trim(),
        passphrase: passphrase.trim(),
        lastSyncedAt: null,
        autoSyncOnLoad: true,
      }
      setIsSyncing(true)
      try {
        const res = await fetchFromAppsScript(candidate, 'read_all')
        if (!res.ok || !res.data) {
          setSyncError(res.message)
          return { ok: false, message: res.message || '無法連線至 Apps Script，請確認網址與密碼' }
        }

        // Discard any unpushed local dummy edits on this new device before hydrating cloud snapshot
        dirtySheetsRef.current.clear()
        saveDirtySet(dirtySheetsRef.current)
        setPendingSheetCount(0)
        lastPullTimestampRef.current = Date.now()

        const cloudData = res.data
        const cloudAuthHash =
          cloudData.systemConfig?.find((r) => r.key === 'site_auth_hash')?.value?.trim() || undefined
        if (cloudAuthHash) {
          setSitePasswordHash(cloudAuthHash)
        }

        setData((prev) => {
          const merged = { ...prev }
          ;(Object.keys(cloudData) as (keyof LifeOSData)[]).forEach((k) => {
            const incoming = cloudData[k]
            if (!Array.isArray(incoming)) return
            if (k === 'systemConfig' && incoming.length === 0 && prev.systemConfig.length > 0) {
              return
            }
            ;(merged as Record<string, unknown>)[k] = incoming
          })
          return merged
        })

        if (opts?.themePreset) setThemePreset(opts.themePreset)
        if (opts?.themeMode) setThemeMode(opts.themeMode)

        const syncedAt =
          res.syncedAt?.slice(-5) ||
          new Date().toLocaleTimeString('zh-TW', {
            hour12: false,
            hour: '2-digit',
            minute: '2-digit',
          })
        updateSyncConfig({
          appsScriptUrl: candidate.appsScriptUrl,
          passphrase: candidate.passphrase,
          lastSyncedAt: syncedAt,
          autoSyncOnLoad: true,
        })
        setSyncError(null)
        showToast('已與電腦同步完成！電腦與手機全自動雙向同步已開啟', 'success')
        return { ok: true, message: res.message || '同步完成', cloudAuthHash }
      } finally {
        setIsSyncing(false)
      }
    },
    [showToast, updateSyncConfig]
  )

  const syncSitePasswordHash = useCallback(
    (hash: string) => {
      if (!hash) return
      setData((prev) => {
        const exists = prev.systemConfig.some((c) => c.key === 'site_auth_hash')
        const row: SystemConfigRow = {
          key: 'site_auth_hash',
          value: hash,
          description: '跨裝置同步的進站登入密碼雜湊（SHA-256，不含明文）',
        }
        return {
          ...prev,
          systemConfig: exists
            ? prev.systemConfig.map((c) => (c.key === 'site_auth_hash' ? row : c))
            : [...prev.systemConfig, row],
        }
      })
      scheduleAutoPush(['systemConfig'])
    },
    [scheduleAutoPush]
  )

  // Hands-free Auto-Sync Lifecycle:
  // 1) Immediately sync whenever remote credentials become configured
  // 2) Background poll every 60s when visible & online
  // 3) Auto-sync on tab visibility return, window focus, and network reconnect
  const remoteReady = isRemoteConfigured(syncConfig)

  useEffect(() => {
    if (!remoteReady) return

    // Initial automatic sync right after credentials are available
    void pullFromCloud({ silent: true, force: true })

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void pullFromCloud({ silent: true, force: false })
      }
    }, AUTO_PULL_INTERVAL_MS)

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void pullFromCloud({ silent: true, force: false })
      } else if (document.visibilityState === 'hidden' && dirtySheetsRef.current.size > 0) {
        void flushDirtySheets()
      }
    }

    const onFocus = () => {
      if (navigator.onLine) {
        void pullFromCloud({ silent: true, force: false })
      }
    }

    const onOnline = () => {
      void pullFromCloud({ silent: true, force: true })
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', onFocus)
    window.addEventListener('online', onOnline)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('online', onOnline)
    }
  }, [remoteReady, syncConfig.appsScriptUrl, syncConfig.passphrase, pullFromCloud, flushDirtySheets])

  const commitAndSync = useCallback(
    (updater: (prev: LifeOSData) => LifeOSData, changedKeys: (keyof LifeOSData)[]) => {
      setData((prev) => {
        const next = updater(prev)
        dataRef.current = next
        return next
      })
      scheduleAutoPush(changedKeys)
    },
    [scheduleAutoPush]
  )

  const syncGeminiZone = (): number => {
    const pending = data.geminiZone.filter((g) => g.status === 'pending')
    if (pending.length === 0) {
      showToast('Gemini 專區目前沒有待同步的新項目')
      return 0
    }

    const today = getTodayISO()
    const newEvents: CalendarEvent[] = []
    const newTasks: TaskItem[] = []
    const newSubtasks: SubtaskItem[] = []
    const newBooks: BookItem[] = []
    const newQuotes: QuoteItem[] = []

    pending.forEach((entry) => {
      try {
        const parsed = JSON.parse(entry.content)
        if (entry.target_module === 'calendar' || entry.payload_type === 'event') {
          newEvents.push({
            id: makeId('cal'),
            title: parsed.title || 'Gemini 匯入行程',
            date: parsed.date || today,
            start_time: parsed.start_time || '09:00',
            end_time: parsed.end_time || '10:00',
            category: parsed.category || '一般',
            is_recurring: Boolean(parsed.is_recurring),
            notes: parsed.notes || '來自 00_Gemini_Zone',
          })
        } else if (entry.target_module === 'tasks' || entry.payload_type === 'task') {
          newTasks.push({
            id: makeId('t'),
            title: parsed.title || 'Gemini 匯入任務',
            status: parsed.status || 'inbox',
            due_date: parsed.due_date || '',
            target: parsed.target || 'Gemini',
            created_at: today,
            completed_at: '',
          })
        } else if (entry.target_module === 'subtasks' || entry.payload_type === 'subtask_list') {
          const matchedProject = data.projects.find((p) =>
            p.title.includes(parsed.project_title || '')
          )
          const projectId = matchedProject?.id || data.projects[0]?.id || ''
          const items: string[] = Array.isArray(parsed.items) ? parsed.items : []
          if (projectId) {
            items.forEach((title, idx) => {
              newSubtasks.push({
                id: makeId('sub'),
                project_id: projectId,
                title,
                is_done: false,
                sort_order: 100 + idx,
              })
            })
          }
        } else if (entry.target_module === 'books' || entry.payload_type === 'book') {
          newBooks.push({
            id: makeId('b'),
            title: parsed.title || '未命名書籍',
            status: parsed.status || 'want',
            current_page: Number(parsed.current_page || 0),
            total_pages: Number(parsed.total_pages || 300),
            updated_at: today,
          })
        } else if (entry.target_module === 'quotes' || entry.payload_type === 'quote') {
          newQuotes.push({
            id: makeId('q'),
            quote: parsed.quote || entry.content,
            source: parsed.source || 'Gemini 摘錄',
            tag: parsed.tag || '摘錄',
          })
        }
      } catch {
        newTasks.push({
          id: makeId('t'),
          title: entry.content,
          status: 'inbox',
          due_date: '',
          target: 'Gemini',
          created_at: today,
          completed_at: '',
        })
      }
    })

    commitAndSync(
      (prev) => {
        const mergedSubtasks = [...prev.subtasks, ...newSubtasks]
        const updatedProjects = prev.projects.map((p) => {
          const list = mergedSubtasks.filter((s) => s.project_id === p.id)
          if (list.length === 0) return p
          const doneCount = list.filter((s) => s.is_done).length
          return { ...p, progress: Math.round((doneCount / list.length) * 100) }
        })

        return {
          ...prev,
          geminiZone: prev.geminiZone.map((g) =>
            g.status === 'pending' ? { ...g, status: 'synced' } : g
          ),
          calendar: [...newEvents, ...prev.calendar],
          tasks: [...newTasks, ...prev.tasks],
          subtasks: mergedSubtasks,
          projects: updatedProjects,
          books: [...newBooks, ...prev.books],
          quotes: [...newQuotes, ...prev.quotes],
        }
      },
      ['geminiZone', 'calendar', 'tasks', 'subtasks', 'projects', 'books', 'quotes']
    )

    showToast(`已從 00_Gemini_Zone 自動抓取並歸類 ${pending.length} 筆資料`, 'success')
    return pending.length
  }

  const addGeminiItem = (item: Omit<GeminiZoneItem, 'id' | 'status' | 'created_at'>) => {
    const entry: GeminiZoneItem = {
      ...item,
      id: makeId('gm'),
      status: 'pending',
      created_at: `${getTodayISO()} ${new Date().toLocaleTimeString('zh-TW', { hour12: false, hour: '2-digit', minute: '2-digit' })}`,
    }
    commitAndSync((prev) => ({ ...prev, geminiZone: [entry, ...prev.geminiZone] }), ['geminiZone'])
    showToast('已寫入 00_Gemini_Zone（狀態：pending）', 'success')
  }

  const deleteGeminiItem = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, geminiZone: prev.geminiZone.filter((g) => g.id !== id) }),
      ['geminiZone']
    )
  }

  const isProtectedConfigKey = (key: string) => key === 'site_auth_hash' || key.startsWith('rss_')

  const clearAllData = () => {
    const empty = createEmptyData()
    const preserved = dataRef.current.systemConfig.filter((c) => isProtectedConfigKey(c.key))
    const next: LifeOSData = { ...empty, systemConfig: preserved.length ? preserved : empty.systemConfig }
    setData(next)
    dataRef.current = next
    scheduleAutoPush(Object.keys(next) as (keyof LifeOSData)[])
    showToast('已清空紀錄（保留登入密碼與 RSS 設定）並自動同步')
  }

  const loadDemoData = () => {
    const demo = createOptionalDemoData()
    const preserved = dataRef.current.systemConfig.filter((c) => isProtectedConfigKey(c.key))
    const keep = new Set(preserved.map((c) => c.key))
    const next: LifeOSData = {
      ...demo,
      systemConfig: [...demo.systemConfig.filter((c) => !keep.has(c.key)), ...preserved],
    }
    setData(next)
    dataRef.current = next
    scheduleAutoPush(Object.keys(next) as (keyof LifeOSData)[])
    showToast('已載入精簡範例資料', 'success')
  }

  const importBackupData = (raw: string): boolean => {
    try {
      const parsed = JSON.parse(raw) as Partial<LifeOSData>
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('格式錯誤')
      const empty = createEmptyData()
      const validKeys = (Object.keys(empty) as (keyof LifeOSData)[]).filter((k) => {
        const v = (parsed as Record<string, unknown>)[k]
        return v !== undefined && (Array.isArray(empty[k]) ? Array.isArray(v) : typeof v === typeof empty[k])
      })
      if (validKeys.length === 0) throw new Error('找不到任何可匯入的資料表')
      const next = { ...empty } as LifeOSData
      ;(Object.keys(empty) as (keyof LifeOSData)[]).forEach((k) => {
        ;(next as unknown as Record<string, unknown>)[k] = validKeys.includes(k)
          ? (parsed as Record<string, unknown>)[k]
          : dataRef.current[k]
      })
      setData(next)
      dataRef.current = next
      scheduleAutoPush(validKeys)
      showToast(`已匯入備份（${validKeys.length} 個資料表）並自動同步`, 'success')
      return true
    } catch (err) {
      showToast(`匯入失敗：${err instanceof Error ? err.message : '無法解析 JSON'}`, 'warn')
      return false
    }
  }

  // Calendar & Weekly Schedule
  const addCalendarEvent = (ev: Omit<CalendarEvent, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, calendar: [{ ...ev, id: makeId('cal') }, ...prev.calendar] }),
      ['calendar']
    )
    showToast('已新增行程', 'success')
  }

  const updateCalendarEvent = (id: string, patch: Partial<Omit<CalendarEvent, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        calendar: prev.calendar.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }),
      ['calendar']
    )
    showToast('已更新行程', 'success')
  }

  const deleteCalendarEvent = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, calendar: prev.calendar.filter((c) => c.id !== id) }),
      ['calendar']
    )
  }

  const addScheduleSlot = (slot: Omit<ScheduleBaseSlot, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, scheduleBase: [...prev.scheduleBase, { ...slot, id: makeId('sb') }] }),
      ['scheduleBase']
    )
    showToast('已新增固定課表時段', 'success')
  }

  const updateScheduleSlot = (id: string, patch: Partial<Omit<ScheduleBaseSlot, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        scheduleBase: prev.scheduleBase.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }),
      ['scheduleBase']
    )
    showToast('已更新課表時段', 'success')
  }

  const deleteScheduleSlot = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, scheduleBase: prev.scheduleBase.filter((s) => s.id !== id) }),
      ['scheduleBase']
    )
  }

  // Tasks
  const addTask = (title: string, status: TaskStatus = 'inbox', due_date = '', target = '') => {
    const clean = title.trim()
    if (!clean) return
    const item: TaskItem = {
      id: makeId('t'),
      title: clean,
      status,
      due_date,
      target,
      created_at: getTodayISO(),
      completed_at: '',
    }
    commitAndSync((prev) => ({ ...prev, tasks: [item, ...prev.tasks] }), ['tasks'])
    showToast('已新增任務', 'success')
  }

  const updateTask = (id: string, patch: Partial<Omit<TaskItem, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== id) return t
          const next = { ...t, ...patch }
          if (patch.status) {
            next.completed_at = patch.status === 'done' ? getTodayISO() : ''
          }
          return next
        }),
      }),
      ['tasks']
    )
    showToast('已儲存任務修改', 'success')
  }

  const updateTaskStatus = (id: string, status: TaskStatus) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? { ...t, status, completed_at: status === 'done' ? getTodayISO() : '' }
            : t
        ),
      }),
      ['tasks']
    )
  }

  const deleteTask = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }),
      ['tasks']
    )
  }

  // Projects & Subtasks
  const recalcProjectProgress = (projects: ProjectItem[], subtasks: SubtaskItem[]) =>
    projects.map((p) => {
      const list = subtasks.filter((s) => s.project_id === p.id)
      if (list.length === 0) return p
      const done = list.filter((s) => s.is_done).length
      return { ...p, progress: Math.round((done / list.length) * 100) }
    })

  const addProject = (p: Omit<ProjectItem, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, projects: [{ ...p, id: makeId('prj') }, ...prev.projects] }),
      ['projects']
    )
    showToast('已建立新專案', 'success')
  }

  const updateProject = (id: string, patch: Partial<Omit<ProjectItem, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      }),
      ['projects']
    )
    showToast('已更新專案', 'success')
  }

  const updateProjectStatus = (id: string, status: ProjectItem['status']) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === id ? { ...p, status, progress: status === 'done' ? 100 : p.progress } : p
        ),
      }),
      ['projects']
    )
  }

  const deleteProject = (id: string) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== id),
        subtasks: prev.subtasks.filter((s) => s.project_id !== id),
      }),
      ['projects', 'subtasks']
    )
  }

  const toggleSubtask = (id: string) => {
    commitAndSync(
      (prev) => {
        const subtasks = prev.subtasks.map((s) =>
          s.id === id ? { ...s, is_done: !s.is_done } : s
        )
        return { ...prev, subtasks, projects: recalcProjectProgress(prev.projects, subtasks) }
      },
      ['subtasks', 'projects']
    )
  }

  const addSubtask = (projectId: string, title: string) => {
    if (!title.trim()) return
    commitAndSync(
      (prev) => {
        const subtasks = [
          ...prev.subtasks,
          {
            id: makeId('sub'),
            project_id: projectId,
            title: title.trim(),
            is_done: false,
            sort_order: prev.subtasks.length + 1,
          },
        ]
        return { ...prev, subtasks, projects: recalcProjectProgress(prev.projects, subtasks) }
      },
      ['subtasks', 'projects']
    )
  }

  const updateSubtask = (id: string, title: string) => {
    if (!title.trim()) return
    commitAndSync(
      (prev) => ({
        ...prev,
        subtasks: prev.subtasks.map((s) => (s.id === id ? { ...s, title: title.trim() } : s)),
      }),
      ['subtasks']
    )
  }

  const deleteSubtask = (id: string) => {
    commitAndSync(
      (prev) => {
        const subtasks = prev.subtasks.filter((s) => s.id !== id)
        return { ...prev, subtasks, projects: recalcProjectProgress(prev.projects, subtasks) }
      },
      ['subtasks', 'projects']
    )
  }

  const applySubtaskTemplate = (projectId: string, items: string[]) => {
    commitAndSync(
      (prev) => {
        const added = items.map((title, idx) => ({
          id: makeId('sub'),
          project_id: projectId,
          title,
          is_done: false,
          sort_order: prev.subtasks.length + idx + 1,
        }))
        const subtasks = [...prev.subtasks, ...added]
        return { ...prev, subtasks, projects: recalcProjectProgress(prev.projects, subtasks) }
      },
      ['subtasks', 'projects']
    )
    showToast(`已套用模板並新增 ${items.length} 個子任務`, 'success')
  }

  // Study & GPA
  const toggleStudyMatrixCell = (
    id: string,
    field: 'read_1' | 'read_2' | 'past_exam' | 'mock_exam'
  ) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        studyMatrix: prev.studyMatrix.map((row) =>
          row.id === id ? { ...row, [field]: !row[field] } : row
        ),
      }),
      ['studyMatrix']
    )
  }

  const addStudyMatrixRow = (row: Omit<StudyMatrixRow, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, studyMatrix: [...prev.studyMatrix, { ...row, id: makeId('sm') }] }),
      ['studyMatrix']
    )
    showToast('已新增章節至複習矩陣', 'success')
  }

  const updateStudyMatrixRow = (id: string, patch: Partial<Omit<StudyMatrixRow, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        studyMatrix: prev.studyMatrix.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      }),
      ['studyMatrix']
    )
    showToast('已更新複習章節', 'success')
  }

  const deleteStudyMatrixRow = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, studyMatrix: prev.studyMatrix.filter((r) => r.id !== id) }),
      ['studyMatrix']
    )
  }

  const addGradeRow = (row: Omit<GradeRow, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, grades: [{ ...row, id: makeId('g') }, ...prev.grades] }),
      ['grades']
    )
    showToast('已新增課程成績', 'success')
  }

  const updateGradeRow = (id: string, patch: Partial<Omit<GradeRow, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        grades: prev.grades.map((g) => (g.id === id ? { ...g, ...patch } : g)),
      }),
      ['grades']
    )
    showToast('已更新成績', 'success')
  }

  const deleteGradeRow = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, grades: prev.grades.filter((g) => g.id !== id) }),
      ['grades']
    )
  }

  // Research
  const addGradResearch = (item: Omit<GradResearchItem, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, gradResearch: [{ ...item, id: makeId('gr') }, ...prev.gradResearch] }),
      ['gradResearch']
    )
    showToast('已新增里程碑', 'success')
  }

  const updateGradResearch = (id: string, patch: Partial<Omit<GradResearchItem, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        gradResearch: prev.gradResearch.map((g) => (g.id === id ? { ...g, ...patch } : g)),
      }),
      ['gradResearch']
    )
    showToast('已更新里程碑', 'success')
  }

  const deleteGradResearch = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, gradResearch: prev.gradResearch.filter((g) => g.id !== id) }),
      ['gradResearch']
    )
  }

  const cycleGradResearchStatus = (id: string) => {
    const nextMap: Record<GradResearchItem['status'], GradResearchItem['status']> = {
      todo: 'doing',
      doing: 'done',
      done: 'todo',
    }
    commitAndSync(
      (prev) => ({
        ...prev,
        gradResearch: prev.gradResearch.map((g) =>
          g.id === id ? { ...g, status: nextMap[g.status] } : g
        ),
      }),
      ['gradResearch']
    )
  }

  // Reading & Quotes
  const addBook = (book: Omit<BookItem, 'id' | 'updated_at'>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        books: [{ ...book, id: makeId('b'), updated_at: getTodayISO() }, ...prev.books],
      }),
      ['books']
    )
    showToast('已加入書單', 'success')
  }

  const updateBook = (id: string, patch: Partial<Omit<BookItem, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        books: prev.books.map((b) =>
          b.id === id ? { ...b, ...patch, updated_at: getTodayISO() } : b
        ),
      }),
      ['books']
    )
    showToast('已更新書籍資訊', 'success')
  }

  const updateBookProgress = (id: string, current_page: number, status?: BookItem['status']) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        books: prev.books.map((b) => {
          if (b.id !== id) return b
          const clamped = Math.max(0, Math.min(current_page, b.total_pages))
          const nextStatus =
            status ??
            (clamped >= b.total_pages ? 'done' : b.status === 'want' && clamped > 0 ? 'reading' : b.status)
          return { ...b, current_page: clamped, status: nextStatus, updated_at: getTodayISO() }
        }),
      }),
      ['books']
    )
  }

  const deleteBook = (id: string) => {
    commitAndSync((prev) => ({ ...prev, books: prev.books.filter((b) => b.id !== id) }), ['books'])
  }

  const addQuote = (q: Omit<QuoteItem, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, quotes: [{ ...q, id: makeId('q') }, ...prev.quotes] }),
      ['quotes']
    )
    showToast('已收藏佳句，首頁將同步輪播', 'success')
  }

  const updateQuote = (id: string, patch: Partial<Omit<QuoteItem, 'id'>>) => {
    commitAndSync(
      (prev) => ({ ...prev, quotes: prev.quotes.map((q) => (q.id === id ? { ...q, ...patch } : q)) }),
      ['quotes']
    )
    showToast('已更新佳句', 'success')
  }

  const deleteQuote = (id: string) => {
    commitAndSync((prev) => ({ ...prev, quotes: prev.quotes.filter((q) => q.id !== id) }), ['quotes'])
  }

  // Finance News & Vocab
  const refreshRssNews = async () => {
    const cfg = syncConfigRef.current
    if (!isRemoteConfigured(cfg)) {
      showToast('請先至「覆盤與系統」綁定 Apps Script 網址與密語，即可自動抓取中英文 RSS', 'warn')
      return
    }
    setIsSyncing(true)
    try {
      const res = await fetchFromAppsScript(cfg, 'fetch_rss')
      if (res.ok && res.data?.financeNews) {
        setData((prev) => ({ ...prev, financeNews: res.data!.financeNews! }))
        showToast(res.message, 'success')
      } else {
        showToast(res.message, 'warn')
      }
    } finally {
      setIsSyncing(false)
    }
  }

  const deleteFinanceNews = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, financeNews: prev.financeNews.filter((n) => n.id !== id) }),
      ['financeNews']
    )
  }

  const addVocab = (v: Omit<VocabItem, 'id' | 'created_at'>) => {
    commitAndSync(
      (prev) => ({ ...prev, vocab: [{ ...v, id: makeId('v'), created_at: getTodayISO() }, ...prev.vocab] }),
      ['vocab']
    )
    showToast('已收入財經英文生字本', 'success')
  }

  const updateVocab = (id: string, patch: Partial<Omit<VocabItem, 'id'>>) => {
    commitAndSync(
      (prev) => ({ ...prev, vocab: prev.vocab.map((v) => (v.id === id ? { ...v, ...patch } : v)) }),
      ['vocab']
    )
    showToast('已更新生字', 'success')
  }

  const deleteVocab = (id: string) => {
    commitAndSync((prev) => ({ ...prev, vocab: prev.vocab.filter((v) => v.id !== id) }), ['vocab'])
  }

  // Net Worth, Watchlist, Dividends
  const addNetWorthRow = (row: NetWorthRow) => {
    commitAndSync(
      (prev) => {
        const exists = prev.netWorth.some((n) => n.month === row.month)
        const list = exists
          ? prev.netWorth.map((n) => (n.month === row.month ? row : n))
          : [...prev.netWorth, row].sort((a, b) => a.month.localeCompare(b.month))
        return { ...prev, netWorth: list }
      },
      ['netWorth']
    )
    showToast(`已儲存 ${row.month} 淨值紀錄`, 'success')
  }

  const deleteNetWorthRow = (month: string) => {
    commitAndSync(
      (prev) => ({ ...prev, netWorth: prev.netWorth.filter((n) => n.month !== month) }),
      ['netWorth']
    )
  }

  const addWatchlistItem = (item: Omit<WatchlistItem, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, watchlist: [{ ...item, id: makeId('w') }, ...prev.watchlist] }),
      ['watchlist']
    )
    showToast('已加入觀察清單', 'success')
  }

  const updateWatchlistItem = (id: string, patch: Partial<Omit<WatchlistItem, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        watchlist: prev.watchlist.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      }),
      ['watchlist']
    )
    showToast('已更新觀察標的', 'success')
  }

  const deleteWatchlistItem = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, watchlist: prev.watchlist.filter((w) => w.id !== id) }),
      ['watchlist']
    )
  }

  const addDividend = (item: Omit<DividendItem, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, dividends: [{ ...item, id: makeId('div') }, ...prev.dividends] }),
      ['dividends']
    )
    showToast('已新增股息紀錄', 'success')
  }

  const deleteDividend = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, dividends: prev.dividends.filter((d) => d.id !== id) }),
      ['dividends']
    )
  }

  // Quant Dev
  const addQuantDevItem = (item: Omit<QuantDevItem, 'id' | 'updated_at'>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        quantDev: [{ ...item, id: makeId('qd'), updated_at: getTodayISO() }, ...prev.quantDev],
      }),
      ['quantDev']
    )
    showToast('已新增量化開發紀錄', 'success')
  }

  const updateQuantDevItem = (id: string, patch: Partial<Omit<QuantDevItem, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        quantDev: prev.quantDev.map((q) =>
          q.id === id ? { ...q, ...patch, updated_at: getTodayISO() } : q
        ),
      }),
      ['quantDev']
    )
    showToast('已更新紀錄', 'success')
  }

  const deleteQuantDevItem = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, quantDev: prev.quantDev.filter((q) => q.id !== id) }),
      ['quantDev']
    )
  }

  // Counters
  const addCounter = (item: Omit<CounterItem, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, counters: [{ ...item, id: makeId('cnt') }, ...prev.counters] }),
      ['counters']
    )
    showToast('已建立計數器', 'success')
  }

  const updateCounter = (id: string, patch: Partial<Omit<CounterItem, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        counters: prev.counters.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }),
      ['counters']
    )
    showToast('已更新計數器', 'success')
  }

  const deleteCounter = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, counters: prev.counters.filter((c) => c.id !== id) }),
      ['counters']
    )
  }

  const toggleCounterPin = (id: string) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        counters: prev.counters.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)),
      }),
      ['counters']
    )
  }

  const resetCounterDate = (id: string) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        counters: prev.counters.map((c) =>
          c.id === id ? { ...c, target_date: getTodayISO() } : c
        ),
      }),
      ['counters']
    )
    showToast('已重設計時起始日為今天')
  }

  // Sports & Life
  const addSportsLifeItem = (item: Omit<SportsLifeItem, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, sportsLife: [{ ...item, id: makeId('sl') }, ...prev.sportsLife] }),
      ['sportsLife']
    )
    showToast('已新增紀錄', 'success')
  }

  const updateSportsLifeItem = (id: string, patch: Partial<Omit<SportsLifeItem, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        sportsLife: prev.sportsLife.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }),
      ['sportsLife']
    )
    showToast('已更新紀錄', 'success')
  }

  const deleteSportsLifeItem = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, sportsLife: prev.sportsLife.filter((s) => s.id !== id) }),
      ['sportsLife']
    )
  }

  const toggleSportsLifeDone = (id: string) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        sportsLife: prev.sportsLife.map((s) =>
          s.id === id ? { ...s, status: s.status === 'done' ? 'todo' : 'done' } : s
        ),
      }),
      ['sportsLife']
    )
  }

  const resetPackingList = (bucket: 'out' | 'home') => {
    commitAndSync(
      (prev) => ({
        ...prev,
        sportsLife: prev.sportsLife.map((s) =>
          s.domain === '打包清單' && s.value_or_date === bucket ? { ...s, status: 'todo' } : s
        ),
      }),
      ['sportsLife']
    )
    showToast('已重置打包清單勾選狀態')
  }

  // System Config
  const upsertSystemConfig = (row: SystemConfigRow) => {
    commitAndSync(
      (prev) => {
        const exists = prev.systemConfig.some((c) => c.key === row.key)
        const list = exists
          ? prev.systemConfig.map((c) => (c.key === row.key ? row : c))
          : [...prev.systemConfig, row]
        return { ...prev, systemConfig: list }
      },
      ['systemConfig']
    )
    showToast('已儲存系統設定', 'success')
  }

  const upsertSystemConfigBatch = (rows: SystemConfigRow[], toastText = '已儲存系統設定') => {
    if (rows.length === 0) return
    commitAndSync(
      (prev) => {
        const map = new Map(prev.systemConfig.map((c) => [c.key, c] as const))
        rows.forEach((r) => map.set(r.key, r))
        return { ...prev, systemConfig: Array.from(map.values()) }
      },
      ['systemConfig']
    )
    showToast(toastText, 'success')
  }

  const deleteSystemConfig = (key: string) => {
    commitAndSync(
      (prev) => ({ ...prev, systemConfig: prev.systemConfig.filter((c) => c.key !== key) }),
      ['systemConfig']
    )
  }

  const sendMorningBriefingNow = async () => {
    const cfg = syncConfigRef.current
    if (!isRemoteConfigured(cfg)) {
      showToast('請先綁定 Apps Script 網址與通關密語，即可發送 Gmail／Telegram 晨間簡報', 'warn')
      return
    }
    // Ensure latest briefing settings in 18_System_Config are synced before triggering send
    if (dirtySheetsRef.current.size > 0) {
      await flushDirtySheets()
    }
    setIsSyncing(true)
    try {
      const res = await fetchFromAppsScript(cfg, 'send_briefing_now')
      if (res.ok) {
        showToast(res.message || '晨間簡報已發送，請檢查信箱或 Telegram！', 'success')
      } else {
        showToast(res.message, 'warn')
      }
    } finally {
      setIsSyncing(false)
    }
  }

  const testPushNotification = async () => {
    const cfg = syncConfigRef.current
    if (!isRemoteConfigured(cfg)) {
      showToast('請先綁定 Apps Script 網址與通關密語', 'warn')
      return
    }
    if (dirtySheetsRef.current.size > 0) {
      await flushDirtySheets()
    }
    setIsSyncing(true)
    try {
      const res = await fetchFromAppsScript(cfg, 'test_push_notification')
      if (res.ok) {
        showToast(res.message || '測試背景推播已送出，請查看 S25+ 通知列！', 'success')
      } else {
        showToast(res.message, 'warn')
      }
    } finally {
      setIsSyncing(false)
    }
  }

  // Foreground PWA 15-minute upcoming event/class reminder checker
  useEffect(() => {
    const checkLocalReminders = () => {
      if (getNotificationPermission() !== 'granted') return
      const now = new Date()
      const todayISO = getTodayISO()
      const weekday = getTodayWeekday()
      const nowMin = now.getHours() * 60 + now.getMinutes()
      const notifiedKey = `jc_life_os_notified_${todayISO}`
      let notifiedIds: string[] = []
      try {
        notifiedIds = JSON.parse(localStorage.getItem(notifiedKey) || '[]') as string[]
      } catch {
        notifiedIds = []
      }
      const seen = new Set(notifiedIds)
      let changed = false

      const items = [
        ...dataRef.current.calendar
          .filter((c) => c.date === todayISO && c.start_time)
          .map((c) => ({ id: c.id, title: c.title, start: c.start_time, sub: c.notes || c.category })),
        ...dataRef.current.scheduleBase
          .filter((s) => s.day_of_week === weekday && s.start_time)
          .map((s) => ({ id: `sb_${s.id}`, title: s.course_name, start: s.start_time, sub: s.room || '固定課表' })),
      ]

      items.forEach((ev) => {
        if (seen.has(ev.id)) return
        const [hh, mm] = ev.start.split(':').map(Number)
        if (isNaN(hh) || isNaN(mm)) return
        const diff = hh * 60 + mm - nowMin
        if (diff > 0 && diff <= 15) {
          seen.add(ev.id)
          changed = true
          void sendLocalNotification(
            `⏰ ${diff} 分鐘後開始：${ev.title}`,
            `${ev.start} · ${ev.sub}`,
            `ev_${ev.id}_${todayISO}`
          )
        }
      })

      if (changed) {
        try {
          localStorage.setItem(notifiedKey, JSON.stringify(Array.from(seen)))
        } catch {
          // ignore
        }
      }
    }

    checkLocalReminders()
    const id = window.setInterval(checkLocalReminders, 60_000)
    return () => window.clearInterval(id)
  }, [])

  // Daily Habits & Heatmap (19_Habits & 20_Habit_Logs)
  const addHabit = (title: string, category = '日常') => {
    const clean = title.trim()
    if (!clean) return
    const item: HabitItem = {
      id: makeId('hb'),
      title: clean,
      category: category.trim() || '日常',
      active: true,
      created_at: getTodayISO(),
    }
    commitAndSync((prev) => ({ ...prev, habits: [...prev.habits, item] }), ['habits'])
    showToast('已新增每日微習慣', 'success')
  }

  const updateHabit = (id: string, patch: Partial<Omit<HabitItem, 'id'>>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
      }),
      ['habits']
    )
    showToast('已更新習慣設定', 'success')
  }

  const deleteHabit = (id: string) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== id),
        habitLogs: prev.habitLogs.filter((l) => l.habit_id !== id),
      }),
      ['habits', 'habitLogs']
    )
  }

  const toggleHabitLog = (habitId: string, dateISO = getTodayISO()) => {
    hapticSuccess()
    commitAndSync(
      (prev) => {
        const existing = prev.habitLogs.find(
          (l) => l.habit_id === habitId && l.date === dateISO
        )
        let habitLogs: HabitLogItem[]
        if (existing) {
          if (existing.done) {
            habitLogs = prev.habitLogs.filter((l) => l.id !== existing.id)
          } else {
            habitLogs = prev.habitLogs.map((l) =>
              l.id === existing.id ? { ...l, done: true } : l
            )
          }
        } else {
          habitLogs = [
            ...prev.habitLogs,
            { id: makeId('hl'), habit_id: habitId, date: dateISO, done: true },
          ]
        }
        return { ...prev, habitLogs }
      },
      ['habitLogs']
    )
  }

  const syncState: AutoSyncState = !remoteReady
    ? 'unconfigured'
    : isSyncing
      ? 'syncing'
      : syncError
        ? 'error'
        : pendingSheetCount > 0
          ? 'pending'
          : 'idle'

  const value = useMemo<LifeOSContextValue>(
    () => ({
      activeModule,
      setActiveModule,
      themePreset,
      setThemePreset,
      themeMode,
      setThemeMode,
      toggleThemeMode,
      data,
      syncConfig,
      updateSyncConfig,
      isSyncing,
      syncState,
      syncError,
      pendingSheetCount,
      syncNow,
      pushAllToSheets,
      adoptRemotePairing,
      syncSitePasswordHash,
      syncGeminiZone,
      addGeminiItem,
      deleteGeminiItem,
      clearAllData,
      loadDemoData,
      importBackupData,
      toast,
      showToast,
      addCalendarEvent,
      updateCalendarEvent,
      deleteCalendarEvent,
      addScheduleSlot,
      updateScheduleSlot,
      deleteScheduleSlot,
      addTask,
      updateTask,
      updateTaskStatus,
      deleteTask,
      addProject,
      updateProject,
      updateProjectStatus,
      deleteProject,
      toggleSubtask,
      addSubtask,
      updateSubtask,
      deleteSubtask,
      applySubtaskTemplate,
      toggleStudyMatrixCell,
      addStudyMatrixRow,
      updateStudyMatrixRow,
      deleteStudyMatrixRow,
      addGradeRow,
      updateGradeRow,
      deleteGradeRow,
      addGradResearch,
      updateGradResearch,
      deleteGradResearch,
      cycleGradResearchStatus,
      addBook,
      updateBook,
      updateBookProgress,
      deleteBook,
      addQuote,
      updateQuote,
      deleteQuote,
      refreshRssNews,
      deleteFinanceNews,
      addVocab,
      updateVocab,
      deleteVocab,
      addNetWorthRow,
      deleteNetWorthRow,
      addWatchlistItem,
      updateWatchlistItem,
      deleteWatchlistItem,
      addDividend,
      deleteDividend,
      addQuantDevItem,
      updateQuantDevItem,
      deleteQuantDevItem,
      addCounter,
      updateCounter,
      deleteCounter,
      toggleCounterPin,
      resetCounterDate,
      addSportsLifeItem,
      updateSportsLifeItem,
      deleteSportsLifeItem,
      toggleSportsLifeDone,
      resetPackingList,
      upsertSystemConfig,
      upsertSystemConfigBatch,
      deleteSystemConfig,
      sendMorningBriefingNow,
      testPushNotification,
      addHabit,
      updateHabit,
      deleteHabit,
      toggleHabitLog,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeModule, themePreset, themeMode, data, syncConfig, isSyncing, syncState, syncError, pendingSheetCount, toast]
  )

  return <LifeOSContext.Provider value={value}>{children}</LifeOSContext.Provider>
}

export function useLifeOS() {
  const ctx = useContext(LifeOSContext)
  if (!ctx) throw new Error('useLifeOS must be used within LifeOSProvider')
  return ctx
}
