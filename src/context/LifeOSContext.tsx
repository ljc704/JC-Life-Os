import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createInitialMockData } from '../data/mockData'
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
  GeminiZoneItem,
  GradResearchItem,
  GradeRow,
  LifeOSData,
  ModuleId,
  NetWorthRow,
  ProjectItem,
  QuantDevItem,
  QuoteItem,
  SportsLifeItem,
  StudyMatrixRow,
  SubtaskItem,
  SyncConfig,
  TaskItem,
  TaskStatus,
  ThemeMode,
  ThemePreset,
  VocabItem,
  WatchlistItem,
} from '../types/lifeos'

const STORAGE_DATA_KEY = 'jc_life_os_data_v1'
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
  resetDemoData: () => void
  toast: ToastMessage | null
  showToast: (text: string, tone?: 'default' | 'success' | 'warn') => void

  // Domain mutators
  addTask: (title: string, status?: TaskStatus, due_date?: string, target?: string) => void
  updateTaskStatus: (id: string, status: TaskStatus) => void
  deleteTask: (id: string) => void
  addCalendarEvent: (ev: Omit<CalendarEvent, 'id'>) => void
  deleteCalendarEvent: (id: string) => void
  addProject: (p: Omit<ProjectItem, 'id'>) => void
  updateProjectStatus: (id: string, status: ProjectItem['status']) => void
  toggleSubtask: (id: string) => void
  addSubtask: (projectId: string, title: string) => void
  applySubtaskTemplate: (projectId: string, items: string[]) => void
  toggleStudyMatrixCell: (id: string, field: 'read_1' | 'read_2' | 'past_exam' | 'mock_exam') => void
  addStudyMatrixRow: (row: Omit<StudyMatrixRow, 'id'>) => void
  addGradeRow: (row: Omit<GradeRow, 'id'>) => void
  deleteGradeRow: (id: string) => void
  addGradResearch: (item: Omit<GradResearchItem, 'id'>) => void
  cycleGradResearchStatus: (id: string) => void
  addBook: (book: Omit<BookItem, 'id' | 'updated_at'>) => void
  updateBookProgress: (id: string, current_page: number, status?: BookItem['status']) => void
  addQuote: (q: Omit<QuoteItem, 'id'>) => void
  addVocab: (v: Omit<VocabItem, 'id' | 'created_at'>) => void
  simulateRssFetch: () => Promise<void>
  addNetWorthRow: (row: NetWorthRow) => void
  addWatchlistItem: (item: Omit<WatchlistItem, 'id'>) => void
  addQuantDevItem: (item: Omit<QuantDevItem, 'id' | 'updated_at'>) => void
  addCounter: (item: Omit<CounterItem, 'id'>) => void
  toggleCounterPin: (id: string) => void
  resetCounterDate: (id: string) => void
  addSportsLifeItem: (item: Omit<SportsLifeItem, 'id'>) => void
  toggleSportsLifeDone: (id: string) => void
  resetPackingList: (bucket: 'out' | 'home') => void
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
      if (raw) return JSON.parse(raw) as LifeOSData
    } catch {
      // fall through
    }
    return createInitialMockData()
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

  /**
   * Background bidirectional sync helper:
   * Immediately updates React + localStorage, then pushes affected sheet keys
   * to Google Apps Script when remote credentials are configured.
   */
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
          const projectId = matchedProject?.id || data.projects[0]?.id || 'prj_1'
          const items: string[] = Array.isArray(parsed.items) ? parsed.items : []
          items.forEach((title, idx) => {
            newSubtasks.push({
              id: makeId('sub'),
              project_id: projectId,
              title,
              is_done: false,
              sort_order: 100 + idx,
            })
          })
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
              if (Array.isArray(incoming) && incoming.length > 0) {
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
          showToast('本機資料已就緒（填入 Apps Script 網址與密語即啟用雲端同步）')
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

  // Auto-sync on initial page load if user already configured Apps Script URL & passphrase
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

  const resetDemoData = () => {
    const fresh = createInitialMockData()
    setData(fresh)
    showToast('已重置為預設示範資料', 'success')
  }

  // Domain Mutators (all wired to commitAndSync)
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

  const addCalendarEvent = (ev: Omit<CalendarEvent, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, calendar: [{ ...ev, id: makeId('cal') }, ...prev.calendar] }),
      ['calendar']
    )
    showToast('已新增行程', 'success')
  }

  const deleteCalendarEvent = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, calendar: prev.calendar.filter((c) => c.id !== id) }),
      ['calendar']
    )
  }

  const addProject = (p: Omit<ProjectItem, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, projects: [{ ...p, id: makeId('prj') }, ...prev.projects] }),
      ['projects']
    )
    showToast('已建立新專案', 'success')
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

  const recalcProjectProgress = (projects: ProjectItem[], subtasks: SubtaskItem[]) =>
    projects.map((p) => {
      const list = subtasks.filter((s) => s.project_id === p.id)
      if (list.length === 0) return p
      const done = list.filter((s) => s.is_done).length
      return { ...p, progress: Math.round((done / list.length) * 100) }
    })

  const toggleSubtask = (id: string) => {
    commitAndSync(
      (prev) => {
        const subtasks = prev.subtasks.map((s) =>
          s.id === id ? { ...s, is_done: !s.is_done } : s
        )
        return {
          ...prev,
          subtasks,
          projects: recalcProjectProgress(prev.projects, subtasks),
        }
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
        return {
          ...prev,
          subtasks,
          projects: recalcProjectProgress(prev.projects, subtasks),
        }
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
        return {
          ...prev,
          subtasks,
          projects: recalcProjectProgress(prev.projects, subtasks),
        }
      },
      ['subtasks', 'projects']
    )
    showToast(`已套用模板並新增 ${items.length} 個子任務`, 'success')
  }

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
      (prev) => ({
        ...prev,
        studyMatrix: [...prev.studyMatrix, { ...row, id: makeId('sm') }],
      }),
      ['studyMatrix']
    )
    showToast('已新增章節至複習矩陣', 'success')
  }

  const addGradeRow = (row: Omit<GradeRow, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, grades: [{ ...row, id: makeId('g') }, ...prev.grades] }),
      ['grades']
    )
    showToast('已新增課程成績', 'success')
  }

  const deleteGradeRow = (id: string) => {
    commitAndSync(
      (prev) => ({ ...prev, grades: prev.grades.filter((g) => g.id !== id) }),
      ['grades']
    )
  }

  const addGradResearch = (item: Omit<GradResearchItem, 'id'>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        gradResearch: [{ ...item, id: makeId('gr') }, ...prev.gradResearch],
      }),
      ['gradResearch']
    )
    showToast('已新增里程碑', 'success')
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

  const addQuote = (q: Omit<QuoteItem, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, quotes: [{ ...q, id: makeId('q') }, ...prev.quotes] }),
      ['quotes']
    )
    showToast('已收藏佳句，首頁將同步輪播', 'success')
  }

  const addVocab = (v: Omit<VocabItem, 'id' | 'created_at'>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        vocab: [{ ...v, id: makeId('v'), created_at: getTodayISO() }, ...prev.vocab],
      }),
      ['vocab']
    )
    showToast('已收入財經英文生字本', 'success')
  }

  const simulateRssFetch = async () => {
    const cfg = syncConfigRef.current
    if (isRemoteConfigured(cfg)) {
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
      return
    }

    const today = getTodayISO()
    const time = new Date().toLocaleTimeString('zh-TW', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    })
    const newItem = {
      id: makeId('fn'),
      lang: 'EN' as const,
      source: 'CNBC',
      title: 'Global equity funds log steady inflows as corporate earnings beat estimates',
      summary: '本機示範更新（綁定 Apps Script 後將抓取即時鉅亨網／經濟日報／CNBC／MarketWatch RSS）。',
      url: 'https://www.cnbc.com/',
      published_at: `${today} ${time}`,
    }
    setData((prev) => ({
      ...prev,
      financeNews: [newItem, ...prev.financeNews],
    }))
    showToast('已觸發 RSS 快訊更新（本機示範模式）', 'success')
  }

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

  const addWatchlistItem = (item: Omit<WatchlistItem, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, watchlist: [{ ...item, id: makeId('w') }, ...prev.watchlist] }),
      ['watchlist']
    )
    showToast('已加入觀察清單', 'success')
  }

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

  const addCounter = (item: Omit<CounterItem, 'id'>) => {
    commitAndSync(
      (prev) => ({ ...prev, counters: [{ ...item, id: makeId('cnt') }, ...prev.counters] }),
      ['counters']
    )
    showToast('已建立計數器', 'success')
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

  const addSportsLifeItem = (item: Omit<SportsLifeItem, 'id'>) => {
    commitAndSync(
      (prev) => ({
        ...prev,
        sportsLife: [{ ...item, id: makeId('sl') }, ...prev.sportsLife],
      }),
      ['sportsLife']
    )
    showToast('已新增紀錄', 'success')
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
      resetDemoData,
      toast,
      showToast,
      addTask,
      updateTaskStatus,
      deleteTask,
      addCalendarEvent,
      deleteCalendarEvent,
      addProject,
      updateProjectStatus,
      toggleSubtask,
      addSubtask,
      applySubtaskTemplate,
      toggleStudyMatrixCell,
      addStudyMatrixRow,
      addGradeRow,
      deleteGradeRow,
      addGradResearch,
      cycleGradResearchStatus,
      addBook,
      updateBookProgress,
      addQuote,
      addVocab,
      simulateRssFetch,
      addNetWorthRow,
      addWatchlistItem,
      addQuantDevItem,
      addCounter,
      toggleCounterPin,
      resetCounterDate,
      addSportsLifeItem,
      toggleSportsLifeDone,
      resetPackingList,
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
