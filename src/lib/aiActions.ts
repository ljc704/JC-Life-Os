import type { BookItem, BookStatus, CalendarEvent, LifeOSData, TaskStatus } from '../types/lifeos'
import type { AiActionItem } from './api'
import { addDaysISO, getTodayISO } from './utils'

/**
 * Build a compact, ID-tagged snapshot of current Life OS state so Gemini can
 * accurately resolve natural-language edits ("把明天開會改到週四", "把數統作業移到 Q1").
 */
export function buildAiContextSnapshot(data: LifeOSData, today = getTodayISO()) {
  const doneTodayHabitIds = new Set(
    data.habitLogs.filter((l) => l.date === today && l.done).map((l) => l.habit_id)
  )

  const recentCutoff = addDaysISO(today, -7)
  const sortedCal = data.calendar
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time))
  const upcomingCal = sortedCal.filter((e) => e.date >= recentCutoff).slice(0, 60)
  const calendarSlice = upcomingCal.length > 0 ? upcomingCal : sortedCal.slice(-40)

  return {
    calendar: calendarSlice.map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      start_time: e.start_time,
      end_time: e.end_time,
      category: e.category,
      notes: e.notes || '',
    })),
    scheduleBase: data.scheduleBase.map((s) => ({
      id: s.id,
      day_of_week: s.day_of_week,
      period: s.period,
      start_time: s.start_time,
      end_time: s.end_time,
      course_name: s.course_name,
      room: s.room || '',
      instructor: s.instructor || '',
    })),
    tasks: data.tasks
      .filter((t) => t.status !== 'done')
      .slice(0, 60)
      .map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        due_date: t.due_date || '',
        target: t.target || '',
      })),
    recentlyCompletedTasks: data.tasks
      .filter((t) => t.status === 'done')
      .slice(0, 15)
      .map((t) => ({
        id: t.id,
        title: t.title,
        completed_at: t.completed_at || '',
      })),
    projects: data.projects.slice(0, 25).map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      progress: p.progress,
      end_date: p.end_date || '',
    })),
    habits: data.habits
      .filter((h) => h.active)
      .map((h) => ({
        id: h.id,
        title: h.title,
        done_today: doneTodayHabitIds.has(h.id),
      })),
    books: data.books.slice(0, 25).map((b) => ({
      id: b.id,
      title: b.title,
      current_page: b.current_page,
      total_pages: b.total_pages,
      status: b.status,
    })),
    counters: data.counters.slice(0, 20).map((c) => ({
      id: c.id,
      title: c.title,
      type: c.type,
      target_date: c.target_date,
      pinned: c.pinned,
    })),
  }
}

export function getActionBadgeMeta(op: AiActionItem['op']): {
  label: string
  tone: 'sage' | 'accent' | 'amber' | 'rust' | 'neutral'
  isDestructive: boolean
} {
  if (op.startsWith('delete_')) return { label: '刪除', tone: 'rust', isDestructive: true }
  if (op === 'complete_task') return { label: '完成', tone: 'sage', isDestructive: false }
  if (op === 'reopen_task') return { label: '恢復', tone: 'amber', isDestructive: false }
  if (op === 'toggle_habit') return { label: '打卡', tone: 'sage', isDestructive: false }
  if (op.startsWith('update_')) return { label: '修改', tone: 'amber', isDestructive: false }
  return { label: '新增', tone: 'accent', isDestructive: false }
}

export function formatActionSummary(action: AiActionItem): string {
  const s = (action.summary || '').trim()
  if (s) return s
  const d = action.data || {}
  const name =
    (typeof d.title === 'string' && d.title.trim()) ||
    (typeof d.course_name === 'string' && d.course_name.trim()) ||
    (typeof d.quote === 'string' && d.quote.trim().slice(0, 24)) ||
    action.id ||
    ''
  return `${getActionBadgeMeta(action.op).label} ${name}`.trim()
}

export interface AiExecutorContext {
  data: LifeOSData
  addCalendarEvent: (ev: Omit<CalendarEvent, 'id'>) => void
  updateCalendarEvent: (id: string, patch: Partial<Omit<CalendarEvent, 'id'>>) => void
  deleteCalendarEvent: (id: string) => void
  addTask: (title: string, status?: TaskStatus, due_date?: string, target?: string) => void
  updateTask: (id: string, patch: Partial<{ title: string; status: TaskStatus; due_date: string; target: string }>) => void
  updateTaskStatus: (id: string, status: TaskStatus) => void
  deleteTask: (id: string) => void
  addScheduleSlot: (slot: {
    day_of_week: 1 | 2 | 3 | 4 | 5 | 6 | 7
    period: string
    start_time: string
    end_time: string
    course_name: string
    room: string
    instructor: string
  }) => void
  updateScheduleSlot: (
    id: string,
    patch: Partial<{
      day_of_week: 1 | 2 | 3 | 4 | 5 | 6 | 7
      period: string
      start_time: string
      end_time: string
      course_name: string
      room: string
      instructor: string
    }>
  ) => void
  deleteScheduleSlot: (id: string) => void
  toggleHabitLog: (habitId: string, dateISO?: string) => void
  addHabit: (title: string, category?: string) => void
  deleteHabit: (id: string) => void
  addBook: (book: Omit<BookItem, 'id' | 'updated_at'>) => void
  updateBookProgress: (id: string, current_page: number, status?: BookStatus) => void
  deleteBook: (id: string) => void
  addCounter: (item: {
    title: string
    type: 'countdown' | 'countup'
    target_date: string
    pinned: boolean
    notes: string
  }) => void
  updateCounter: (
    id: string,
    patch: Partial<{ title: string; target_date: string; pinned: boolean; notes: string }>
  ) => void
  deleteCounter: (id: string) => void
  updateProject: (
    id: string,
    patch: Partial<{
      title: string
      status: 'todo' | 'doing' | 'done'
      progress: number
      end_date: string
    }>
  ) => void
  addSubtask: (projectId: string, title: string) => void
  addQuote: (q: { quote: string; source: string; tag: string }) => void
}

const VALID_CATEGORIES = new Set(['一般', '課業', '考試', '專案', '運動', '生活'])
const VALID_TASK_STATUS = new Set(['inbox', 'q1', 'q2', 'q3', 'q4', 'two_min', 'waiting', 'done'])

function asStr(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v.trim() : fallback
}

export function normalizeDateISO(v: unknown, fallback = ''): string {
  const s = asStr(v)
  if (!s) return fallback
  const m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (!m) return fallback
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
}

export function normalizeTimeHHMM(v: unknown, fallback = ''): string {
  const s = asStr(v)
  if (!s) return fallback
  const m = s.match(/^(\d{1,2}):(\d{1,2})/)
  if (!m) return fallback
  const h = Math.max(0, Math.min(23, Number(m[1])))
  const min = Math.max(0, Math.min(59, Number(m[2])))
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

export function normalizeTaskStatus(v: unknown): TaskStatus | null {
  const raw = asStr(v).toLowerCase().replace(/-/g, '_')
  if (!raw) return null
  if (VALID_TASK_STATUS.has(raw)) return raw as TaskStatus
  if (raw === '收件匣') return 'inbox'
  if (raw === '兩分鐘' || raw === '兩分鐘快辦' || raw === '2min') return 'two_min'
  if (raw === '等待中' || raw === '等待') return 'waiting'
  if (raw === '已完成' || raw === '完成') return 'done'
  return null
}

export function normalizeWeekday(v: unknown, fallback: 1 | 2 | 3 | 4 | 5 | 6 | 7 = 1): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  if (typeof v === 'number' && v >= 1 && v <= 7) return Math.round(v) as 1 | 2 | 3 | 4 | 5 | 6 | 7
  const s = asStr(v)
  if (/^[1-7]$/.test(s)) return Number(s) as 1 | 2 | 3 | 4 | 5 | 6 | 7
  if (s.includes('日') || s.includes('天') || /^sun/i.test(s)) return 7
  if (s.includes('一') || /^mon/i.test(s)) return 1
  if (s.includes('二') || /^tue/i.test(s)) return 2
  if (s.includes('三') || /^wed/i.test(s)) return 3
  if (s.includes('四') || /^thu/i.test(s)) return 4
  if (s.includes('五') || /^fri/i.test(s)) return 5
  if (s.includes('六') || /^sat/i.test(s)) return 6
  return fallback
}

function resolveByIdOrUniqueName<T extends { id: string }>(
  list: T[],
  action: AiActionItem,
  getName: (item: T) => string
): T | undefined {
  const d = action.data || {}
  const rawId = (action.id || (typeof d.id === 'string' ? d.id : '') || '').trim()
  if (rawId) {
    const exact = list.find((item) => item.id === rawId)
    if (exact) return exact
  }
  const hint = (
    (typeof d.title === 'string' && d.title) ||
    (typeof d.course_name === 'string' && d.course_name) ||
    ''
  )
    .trim()
    .toLowerCase()
  if (hint) {
    const exactName = list.filter((item) => getName(item).trim().toLowerCase() === hint)
    if (exactName.length === 1) return exactName[0]
  }
  return undefined
}

export function executeAiAction(
  action: AiActionItem,
  ctx: AiExecutorContext
): { ok: boolean; message: string } {
  const d = action.data || {}
  const today = getTodayISO()

  switch (action.op) {
    case 'add_event': {
      const title = asStr(d.title)
      if (!title) return { ok: false, message: '行程缺少名稱' }
      const cat = VALID_CATEGORIES.has(asStr(d.category))
        ? (asStr(d.category) as CalendarEvent['category'])
        : '一般'
      ctx.addCalendarEvent({
        title,
        date: normalizeDateISO(d.date, today),
        start_time: normalizeTimeHHMM(d.start_time, '09:00'),
        end_time: normalizeTimeHHMM(d.end_time, '10:00'),
        category: cat,
        is_recurring: false,
        notes: asStr(d.notes),
      })
      return { ok: true, message: `已新增行程「${title}」` }
    }

    case 'update_event': {
      const target = resolveByIdOrUniqueName(ctx.data.calendar, action, (c) => c.title)
      if (!target) return { ok: false, message: `找不到行程（ID: ${action.id || '無'}）` }
      const patch: Partial<Omit<CalendarEvent, 'id'>> = {}
      if (d.title !== undefined) patch.title = asStr(d.title, target.title)
      if (d.date !== undefined) patch.date = normalizeDateISO(d.date, target.date)
      if (d.start_time !== undefined) patch.start_time = normalizeTimeHHMM(d.start_time, target.start_time)
      if (d.end_time !== undefined) patch.end_time = normalizeTimeHHMM(d.end_time, target.end_time)
      if (d.category !== undefined && VALID_CATEGORIES.has(asStr(d.category))) {
        patch.category = asStr(d.category) as CalendarEvent['category']
      }
      if (d.notes !== undefined) patch.notes = asStr(d.notes)
      ctx.updateCalendarEvent(target.id, patch)
      return { ok: true, message: `已更新行程「${patch.title || target.title}」` }
    }

    case 'delete_event': {
      const target = resolveByIdOrUniqueName(ctx.data.calendar, action, (c) => c.title)
      if (!target) return { ok: false, message: '找不到欲刪除的行程' }
      ctx.deleteCalendarEvent(target.id)
      return { ok: true, message: `已刪除行程「${target.title}」` }
    }

    case 'add_task': {
      const title = asStr(d.title)
      if (!title) return { ok: false, message: '待辦缺少名稱' }
      const status = normalizeTaskStatus(d.status) || 'inbox'
      ctx.addTask(title, status, normalizeDateISO(d.due_date, ''), asStr(d.target))
      return { ok: true, message: `已新增待辦「${title}」` }
    }

    case 'update_task': {
      const target = resolveByIdOrUniqueName(ctx.data.tasks, action, (t) => t.title)
      if (!target) return { ok: false, message: `找不到待辦（ID: ${action.id || '無'}）` }
      const patch: Partial<{ title: string; status: TaskStatus; due_date: string; target: string }> = {}
      if (d.title !== undefined) patch.title = asStr(d.title, target.title)
      const normStatus = normalizeTaskStatus(d.status)
      if (normStatus) patch.status = normStatus
      if (d.due_date !== undefined) patch.due_date = normalizeDateISO(d.due_date, '')
      if (d.target !== undefined) patch.target = asStr(d.target)
      ctx.updateTask(target.id, patch)
      return { ok: true, message: `已更新待辦「${patch.title || target.title}」` }
    }

    case 'complete_task': {
      const target = resolveByIdOrUniqueName(ctx.data.tasks, action, (t) => t.title)
      if (!target) return { ok: false, message: '找不到欲標記完成的待辦' }
      ctx.updateTaskStatus(target.id, 'done')
      return { ok: true, message: `已完成「${target.title}」` }
    }

    case 'reopen_task': {
      const target = resolveByIdOrUniqueName(ctx.data.tasks, action, (t) => t.title)
      if (!target) return { ok: false, message: '找不到欲恢復的待辦' }
      const st = normalizeTaskStatus(d.status) || 'inbox'
      ctx.updateTaskStatus(target.id, st === 'done' ? 'inbox' : st)
      return { ok: true, message: `已恢復「${target.title}」` }
    }

    case 'delete_task': {
      const target = resolveByIdOrUniqueName(ctx.data.tasks, action, (t) => t.title)
      if (!target) return { ok: false, message: '找不到欲刪除的待辦' }
      ctx.deleteTask(target.id)
      return { ok: true, message: `已刪除待辦「${target.title}」` }
    }

    case 'add_schedule': {
      const course_name = asStr(d.course_name)
      if (!course_name) return { ok: false, message: '課表缺少課程名稱' }
      const dow = normalizeWeekday(d.day_of_week, 1)
      ctx.addScheduleSlot({
        day_of_week: dow,
        period: asStr(d.period),
        start_time: normalizeTimeHHMM(d.start_time, '09:00'),
        end_time: normalizeTimeHHMM(d.end_time, '12:00'),
        course_name,
        room: asStr(d.room),
        instructor: asStr(d.instructor),
      })
      return { ok: true, message: `已新增課表「${course_name}」` }
    }

    case 'update_schedule': {
      const target = resolveByIdOrUniqueName(ctx.data.scheduleBase, action, (s) => s.course_name)
      if (!target) return { ok: false, message: '找不到欲修改的課表時段' }
      const patch: Partial<{
        day_of_week: 1 | 2 | 3 | 4 | 5 | 6 | 7
        period: string
        start_time: string
        end_time: string
        course_name: string
        room: string
        instructor: string
      }> = {}
      if (d.day_of_week !== undefined) {
        patch.day_of_week = normalizeWeekday(d.day_of_week, target.day_of_week)
      }
      if (d.period !== undefined) patch.period = asStr(d.period)
      if (d.start_time !== undefined) patch.start_time = normalizeTimeHHMM(d.start_time, target.start_time)
      if (d.end_time !== undefined) patch.end_time = normalizeTimeHHMM(d.end_time, target.end_time)
      if (d.course_name !== undefined) patch.course_name = asStr(d.course_name, target.course_name)
      if (d.room !== undefined) patch.room = asStr(d.room)
      if (d.instructor !== undefined) patch.instructor = asStr(d.instructor)
      ctx.updateScheduleSlot(target.id, patch)
      return { ok: true, message: `已更新課表「${patch.course_name || target.course_name}」` }
    }

    case 'delete_schedule': {
      const target = resolveByIdOrUniqueName(ctx.data.scheduleBase, action, (s) => s.course_name)
      if (!target) return { ok: false, message: '找不到欲刪除的課表時段' }
      ctx.deleteScheduleSlot(target.id)
      return { ok: true, message: `已刪除課表「${target.course_name}」` }
    }

    case 'toggle_habit': {
      const target = resolveByIdOrUniqueName(ctx.data.habits, action, (h) => h.title)
      if (!target) return { ok: false, message: '找不到對應的微習慣' }
      ctx.toggleHabitLog(target.id, normalizeDateISO(d.date, today))
      return { ok: true, message: `已切換「${target.title}」打卡狀態` }
    }

    case 'add_habit': {
      const title = asStr(d.title)
      if (!title) return { ok: false, message: '微習慣缺少名稱' }
      ctx.addHabit(title)
      return { ok: true, message: `已新增微習慣「${title}」` }
    }

    case 'delete_habit': {
      const target = resolveByIdOrUniqueName(ctx.data.habits, action, (h) => h.title)
      if (!target) return { ok: false, message: '找不到欲刪除的微習慣' }
      ctx.deleteHabit(target.id)
      return { ok: true, message: `已刪除微習慣「${target.title}」` }
    }

    case 'add_book': {
      const title = asStr(d.title)
      if (!title) return { ok: false, message: '書單缺少書名' }
      const st = asStr(d.status).toLowerCase()
      const status: BookStatus =
        st === 'reading' || st === 'done' || st === 'hold' ? st : 'want'
      ctx.addBook({
        title,
        total_pages: Math.max(0, Number(d.total_pages) || 300),
        current_page: Math.max(0, Number(d.current_page) || 0),
        status,
      })
      return { ok: true, message: `已新增書籍《${title}》` }
    }

    case 'update_book_progress': {
      const target = resolveByIdOrUniqueName(ctx.data.books, action, (b) => b.title)
      if (!target) return { ok: false, message: '找不到對應書籍' }
      const page = Math.max(0, Number(d.current_page ?? target.current_page))
      const st = asStr(d.status).toLowerCase()
      const status: BookStatus | undefined =
        st === 'reading' || st === 'want' || st === 'done' || st === 'hold' ? st : undefined
      ctx.updateBookProgress(target.id, page, status)
      return { ok: true, message: `已更新《${target.title}》進度至第 ${page} 頁` }
    }

    case 'delete_book': {
      const target = resolveByIdOrUniqueName(ctx.data.books, action, (b) => b.title)
      if (!target) return { ok: false, message: '找不到欲刪除的書籍' }
      ctx.deleteBook(target.id)
      return { ok: true, message: `已刪除書籍《${target.title}》` }
    }

    case 'add_counter': {
      const title = asStr(d.title)
      if (!title) return { ok: false, message: '倒數日缺少名稱' }
      ctx.addCounter({
        title,
        type: asStr(d.type).toLowerCase() === 'countup' ? 'countup' : 'countdown',
        target_date: normalizeDateISO(d.target_date, today),
        pinned: Boolean(d.pinned),
        notes: asStr(d.notes),
      })
      return { ok: true, message: `已新增「${title}」` }
    }

    case 'update_counter': {
      const target = resolveByIdOrUniqueName(ctx.data.counters, action, (c) => c.title)
      if (!target) return { ok: false, message: '找不到對應的倒數日' }
      const patch: Partial<{ title: string; target_date: string; pinned: boolean; notes: string }> = {}
      if (d.title !== undefined) patch.title = asStr(d.title, target.title)
      if (d.target_date !== undefined) patch.target_date = normalizeDateISO(d.target_date, target.target_date)
      if (d.pinned !== undefined) patch.pinned = Boolean(d.pinned)
      if (d.notes !== undefined) patch.notes = asStr(d.notes)
      ctx.updateCounter(target.id, patch)
      return { ok: true, message: `已更新「${patch.title || target.title}」` }
    }

    case 'delete_counter': {
      const target = resolveByIdOrUniqueName(ctx.data.counters, action, (c) => c.title)
      if (!target) return { ok: false, message: '找不到欲刪除的倒數日' }
      ctx.deleteCounter(target.id)
      return { ok: true, message: `已刪除「${target.title}」` }
    }

    case 'update_project': {
      const target = resolveByIdOrUniqueName(ctx.data.projects, action, (p) => p.title)
      if (!target) return { ok: false, message: '找不到對應專案' }
      const patch: Partial<{
        title: string
        status: 'todo' | 'doing' | 'done'
        progress: number
        end_date: string
      }> = {}
      if (d.title !== undefined) patch.title = asStr(d.title, target.title)
      const st = asStr(d.status).toLowerCase()
      if (st === 'todo' || st === 'doing' || st === 'done') patch.status = st
      if (d.progress !== undefined) patch.progress = Math.max(0, Math.min(100, Number(d.progress) || 0))
      if (d.end_date !== undefined) patch.end_date = normalizeDateISO(d.end_date, '')
      ctx.updateProject(target.id, patch)
      return { ok: true, message: `已更新專案「${patch.title || target.title}」` }
    }

    case 'add_subtask': {
      const projectId = asStr(d.project_id)
      const title = asStr(d.title)
      if (!projectId || !title) return { ok: false, message: '子任務缺少專案 ID 或名稱' }
      ctx.addSubtask(projectId, title)
      return { ok: true, message: `已新增子任務「${title}」` }
    }

    case 'add_quote': {
      const quote = asStr(d.quote)
      if (!quote) return { ok: false, message: '佳句內容不可為空' }
      ctx.addQuote({ quote, source: asStr(d.source, '個人摘錄'), tag: asStr(d.tag, '靈感') })
      return { ok: true, message: '已收藏新佳句' }
    }

    default:
      return { ok: false, message: `尚未支援的動作：${String(action.op)}` }
  }
}
