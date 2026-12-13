import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createEmptyData, createOptionalDemoData } from '../data/mockData'
import {
  fetchFromAppsScript,
  isRemoteConfigured,
  pushAllDataToAppsScript,
  pushSheetToAppsScript,
} from '../lib/api'
import { getTodayISO, makeId } from '../lib/utils'
import type {
  BookItem,
  CalendarEvent,
  CounterItem,
  DividendItem,
  GeminiZoneItem,
  GradResearchItem,
  GradeRow,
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
  syncNow: () => Promise<void>
  pushAllToSheets: () => Promise<void>
  syncGeminiZone: () => number
  addGeminiItem: (item: Omit<GeminiZoneItem, 'id' | 'status' | 'created_at'>) => void
  deleteGeminiItem: (id: string) => void
  clearAllData: () => void
  loadDemoData: () => void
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

  // System Config (RSS sources, etc.)
  upsertSystemConfig: (row: SystemConfigRow) => void
  deleteSystemConfig: (key: string) => void
}

const LifeOSContext = createContext<LifeOSContextValue | null>(null)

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

  const syncConfigRef = useRef(syncConfig)
  syncConfigRef.current = syncConfig

  const [isSyncing, setIsSyncing] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const showToast = (text: string, tone: 'default' | 'success' | 'warn' = 'default') => {
    const id = makeId('toast')
    setToast({ id, text, tone })
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev))
    }, 3200)
  }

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

  const updateSyncConfig = (patch: Partial<SyncConfig>) => {
    setSyncConfig((prev) => ({ ...prev, ...patch }))
  }

  const toggleThemeMode = () => {
    setThemeMode((prev) => (prev === 'light' ? 'dark' : 'light'))
  }

  const commitAndSync = (
    updater: (prev: LifeOSData) => LifeOSData,
    changedKeys: (keyof LifeOSData)[]
  ) => {
    setData((prev) => {
      const next = updater(prev)
      const cfg = syncConfigRef.current
      if (isRemoteConfigured(cfg)) {
        changedKeys.forEach((key) => {
          void pushSheetToAppsScript(cfg, key, next[key]).then((res) => {
            if (res.ok && res.syncedAt) {
              updateSyncConfig({ lastSyncedAt: res.syncedAt.slice(-5) })
            } else if (!res.ok) {
              showToast(res.message, 'warn')
            }
          })
        })
      }
      return next
    })
  }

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

  const syncNow = async () => {
    setIsSyncing(true)
    try {
      const cfg = syncConfigRef.current
      if (isRemoteConfigured(cfg)) {
        const res = await fetchFromAppsScript(cfg, 'read_all')
        if (res.ok && res.data) {
          setData((prev) => {
            const merged = { ...prev }
            ;(Object.keys(res.data!) as (keyof LifeOSData)[]).forEach((k) => {
              const incoming = res.data![k]
              if (Array.isArray(incoming)) {
                ;(merged as Record<string, unknown>)[k] = incoming
              }
            })
            return merged
          })
          updateSyncConfig({
            lastSyncedAt:
              res.syncedAt?.slice(-5) ||
              new Date().toLocaleTimeString('zh-TW', { hour12: false, hour: '2-digit', minute: '2-digit' }),
          })
          showToast(res.message || '已完成與 Google Sheets 雙向同步', 'success')
        } else {
          showToast(res.message, 'warn')
        }
      } else {
        const count = syncGeminiZone()
        updateSyncConfig({
          lastSyncedAt: new Date().toLocaleTimeString('zh-TW', {
            hour12: false,
            hour: '2-digit',
            minute: '2-digit',
          }),
        })
        if (count === 0) {
          showToast('尚未綁定 Apps Script 網址，請至「覆盤與系統」設定')
        }
      }
    } finally {
      setIsSyncing(false)
    }
  }

  const pushAllToSheets = async () => {
    setIsSyncing(true)
    try {
      const res = await pushAllDataToAppsScript(syncConfigRef.current, data)
      if (res.ok) {
        updateSyncConfig({
          lastSyncedAt:
            res.syncedAt?.slice(-5) ||
            new Date().toLocaleTimeString('zh-TW', { hour12: false, hour: '2-digit', minute: '2-digit' }),
        })
        showToast(res.message || '已全量上傳至 Google Sheets', 'success')
      } else {
        showToast(res.message, 'warn')
      }
    } finally {
      setIsSyncing(false)
    }
  }

  useEffect(() => {
    if (syncConfigRef.current.autoSyncOnLoad && isRemoteConfigured(syncConfigRef.current)) {
      void syncNow()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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

  const clearAllData = () => {
    setData(createEmptyData())
    showToast('已清空本機所有紀錄（保留預設 RSS 來源）')
  }

  const loadDemoData = () => {
    setData(createOptionalDemoData())
    showToast('已載入精簡範例資料', 'success')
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
      showToast('請先至「覆盤與系統」綁定 Apps Script 網址與密語，即可抓取即時中英文 RSS', 'warn')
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

  const deleteSystemConfig = (key: string) => {
    commitAndSync(
      (prev) => ({ ...prev, systemConfig: prev.systemConfig.filter((c) => c.key !== key) }),
      ['systemConfig']
    )
  }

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
      syncNow,
      pushAllToSheets,
      syncGeminiZone,
      addGeminiItem,
      deleteGeminiItem,
      clearAllData,
      loadDemoData,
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
      deleteSystemConfig,
    }),
    [activeModule, themePreset, themeMode, data, syncConfig, isSyncing, toast]
  )

  return <LifeOSContext.Provider value={value}>{children}</LifeOSContext.Provider>
}

export function useLifeOS() {
  const ctx = useContext(LifeOSContext)
  if (!ctx) throw new Error('useLifeOS must be used within LifeOSProvider')
  return ctx
}
