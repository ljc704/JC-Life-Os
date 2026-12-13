export type ModuleId =
  | 'today'
  | 'calendar'
  | 'tasks'
  | 'notes'
  | 'study'
  | 'research'
  | 'reading'
  | 'news'
  | 'finance'
  | 'counters'
  | 'sports'
  | 'life'
  | 'system'

export type ThemePreset = 'paper' | 'mono'
export type ThemeMode = 'light' | 'dark'

// 00_Gemini_Zone
export interface GeminiZoneItem {
  id: string
  target_module: 'calendar' | 'tasks' | 'subtasks' | 'books' | 'quotes'
  payload_type: 'event' | 'task' | 'subtask_list' | 'book' | 'quote'
  content: string // JSON string or structured plain text
  status: 'pending' | 'synced'
  created_at: string
}

// 01_Calendar
export interface CalendarEvent {
  id: string
  title: string
  date: string // YYYY-MM-DD
  start_time: string // HH:mm
  end_time: string // HH:mm
  category: '一般' | '課業' | '考試' | '專案' | '運動' | '生活'
  is_recurring: boolean
  notes: string
}

// 02_Schedule_Base
export interface ScheduleBaseSlot {
  id: string
  day_of_week: 1 | 2 | 3 | 4 | 5 | 6 | 7 // 1=Mon
  period: string
  start_time: string
  end_time: string
  course_name: string
  room: string
  instructor: string
}

// 03_Tasks
export type TaskStatus =
  | 'inbox'
  | 'q1'
  | 'q2'
  | 'q3'
  | 'q4'
  | 'two_min'
  | 'waiting'
  | 'done'

export interface TaskItem {
  id: string
  title: string
  status: TaskStatus
  due_date: string // YYYY-MM-DD or ''
  target: string // tag / person waiting on / course
  created_at: string
  completed_at: string
}

// 04_Projects
export type ProjectStatus = 'todo' | 'doing' | 'waiting' | 'done'

export interface ProjectItem {
  id: string
  title: string
  category: string
  status: ProjectStatus
  start_date: string
  end_date: string
  progress: number
}

// 05_Subtasks
export interface SubtaskItem {
  id: string
  project_id: string
  title: string
  is_done: boolean
  sort_order: number
}

// 06_Study_Matrix
export interface StudyMatrixRow {
  id: string
  course: string
  chapter: string
  read_1: boolean
  read_2: boolean
  past_exam: boolean
  mock_exam: boolean
  notes: string
}

// 07_Grades_GPA
export interface GradeRow {
  id: string
  semester: string
  course: string
  credits: number
  score: number
  is_required: boolean
}

// 08_Grad_Research
export interface GradResearchItem {
  id: string
  track: '研究所備考' | '研究計畫' | '證照與檢定'
  milestone: string
  target_date: string
  status: 'todo' | 'doing' | 'done'
  notes: string
}

// 09_Books
export type BookStatus = 'want' | 'reading' | 'done' | 'hold'

export interface BookItem {
  id: string
  title: string
  status: BookStatus
  current_page: number
  total_pages: number
  updated_at: string
}

// 10_Quotes
export interface QuoteItem {
  id: string
  quote: string
  source: string
  tag: string
}

// 11_Finance_News
export interface FinanceNewsItem {
  id: string
  lang: 'ZH' | 'EN'
  source: string
  title: string
  summary: string
  url: string
  published_at: string
}

// 12_Vocab
export interface VocabItem {
  id: string
  word: string
  meaning: string
  context: string
  created_at: string
}

// 13_NetWorth
export interface NetWorthRow {
  month: string // YYYY-MM
  cash: number
  tw_stock: number
  us_stock: number
  total: number
  notes: string
}

// 14_Watchlist
export interface WatchlistItem {
  id: string
  ticker: string
  market: 'TW' | 'US'
  name: string
  target_price: string
  thesis: string
}

export interface DividendItem {
  id: string
  date: string
  ticker: string
  name: string
  market: 'TW' | 'US'
  amount_twd: number
}

// 15_Quant_Dev (reused for Notes & Ideas)
export interface QuantDevItem {
  id: string
  area: '想法' | '生活' | '學習' | '待查' | '策略開發' | '個人工具' | '程式碼片段'
  title: string
  status: '構想' | '回測中' | '運行中' | '已歸檔'
  log_notes: string
  code_snippet?: string
  updated_at: string
}

// 16_Counters
export interface CounterItem {
  id: string
  type: 'countdown' | 'countup' | 'quit'
  title: string
  target_date: string // YYYY-MM-DD
  pinned: boolean
  notes: string
}

// 17_Sports_Life
export interface SportsLifeItem {
  id: string
  domain:
    | '排球練球'
    | '排球心得'
    | '火車搭車'
    | '練球賽程'
    | '體能跑步'
    | '身體狀態'
    | '機車保養'
    | '打包清單'
    | '交通時刻'
  title: string
  value_or_date: string
  status: string
  notes: string
}

// 18_System_Config
export interface SystemConfigRow {
  key: string
  value: string
  description: string
}

// 19_Habits
export interface HabitItem {
  id: string
  title: string
  category: string
  active: boolean
  created_at: string
}

// 20_Habit_Logs
export interface HabitLogItem {
  id: string
  habit_id: string
  date: string // YYYY-MM-DD
  done: boolean
}

export interface SyncConfig {
  appsScriptUrl: string
  passphrase: string
  lastSyncedAt: string | null
  autoSyncOnLoad: boolean
}

export interface LifeOSData {
  geminiZone: GeminiZoneItem[]
  calendar: CalendarEvent[]
  scheduleBase: ScheduleBaseSlot[]
  tasks: TaskItem[]
  projects: ProjectItem[]
  subtasks: SubtaskItem[]
  studyMatrix: StudyMatrixRow[]
  grades: GradeRow[]
  gradResearch: GradResearchItem[]
  books: BookItem[]
  quotes: QuoteItem[]
  financeNews: FinanceNewsItem[]
  vocab: VocabItem[]
  netWorth: NetWorthRow[]
  watchlist: WatchlistItem[]
  dividends: DividendItem[]
  quantDev: QuantDevItem[]
  counters: CounterItem[]
  sportsLife: SportsLifeItem[]
  systemConfig: SystemConfigRow[]
  habits: HabitItem[]
  habitLogs: HabitLogItem[]
}
