import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { GEMINI_ZONE_SYSTEM_PROMPT } from '../../data/geminiPrompt'
import { cn, getTodayISO, getWeekdayName } from '../../lib/utils'
import type { CalendarEvent, ScheduleBaseSlot } from '../../types/lifeos'
import {
  Badge,
  Button,
  Card,
  CustomSelect,
  DatePicker,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  SubTabs,
} from '../ui/Primitives'

type CalendarTab = 'month' | 'week' | 'gemini'

const CATEGORY_OPTIONS = [
  { value: '一般', label: '一般行程' },
  { value: '課業', label: '課業' },
  { value: '考試', label: '考試' },
  { value: '專案', label: '專案' },
  { value: '運動', label: '運動' },
  { value: '生活', label: '生活' },
]

const WEEKDAY_OPTIONS = [7, 1, 2, 3, 4, 5, 6].map((d) => ({
  value: String(d),
  label: getWeekdayName(d),
}))

const CATEGORY_DOT: Record<string, string> = {
  考試: 'bg-[var(--rust)]',
  課業: 'bg-[var(--slate)]',
  專案: 'bg-[var(--amber)]',
  運動: 'bg-[var(--sage)]',
  生活: 'bg-[var(--text-muted)]',
  一般: 'bg-[var(--accent)]',
}

export function CalendarModule() {
  const {
    data,
    addCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,
    addScheduleSlot,
    updateScheduleSlot,
    deleteScheduleSlot,
    syncGeminiZone,
    deleteGeminiItem,
  } = useLifeOS()

  const [tab, setTab] = useState<CalendarTab>('month')
  const today = getTodayISO()

  // Month navigation
  const [viewYear, setViewYear] = useState(() => Number(today.slice(0, 4)))
  const [viewMonth, setViewMonth] = useState(() => Number(today.slice(5, 7)) - 1)
  const [selectedDate, setSelectedDate] = useState(today)

  // Event modal (Add or Edit)
  const [eventModalOpen, setEventModalOpen] = useState(false)
  const [editingEventId, setEditingEventId] = useState<string | null>(null)
  const [evTitle, setEvTitle] = useState('')
  const [evDate, setEvDate] = useState(today)
  const [evStart, setEvStart] = useState('09:00')
  const [evEnd, setEvEnd] = useState('10:00')
  const [evCategory, setEvCategory] = useState<CalendarEvent['category']>('一般')
  const [evNotes, setEvNotes] = useState('')

  // Schedule slot modal (Add or Edit)
  const [slotModalOpen, setSlotModalOpen] = useState(false)
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null)
  const [slDay, setSlDay] = useState('1')
  const [slPeriod, setSlPeriod] = useState('2-4')
  const [slStart, setSlStart] = useState('09:10')
  const [slEnd, setSlEnd] = useState('12:00')
  const [slCourse, setSlCourse] = useState('')
  const [slRoom, setSlRoom] = useState('')
  const [slInstructor, setSlInstructor] = useState('')

  const [copiedPrompt, setCopiedPrompt] = useState(false)

  const pendingGemini = data.geminiZone.filter((g) => g.status === 'pending')

  const dateEventsMap = useMemo(() => {
    const map = new Map<
      string,
      { id: string; title: string; time: string; category: string; isDeadline?: boolean }[]
    >()
    const push = (
      d: string,
      item: { id: string; title: string; time: string; category: string; isDeadline?: boolean }
    ) => {
      const list = map.get(d) || []
      list.push(item)
      map.set(d, list)
    }
    data.calendar.forEach((ev) => {
      push(ev.date, {
        id: ev.id,
        title: ev.title,
        time: `${ev.start_time}–${ev.end_time}`,
        category: ev.category,
      })
    })
    data.projects.forEach((p) => {
      if (p.end_date && p.status !== 'done') {
        push(p.end_date, {
          id: `dl_${p.id}`,
          title: `[截止] ${p.title}`,
          time: '全天',
          category: '專案',
          isDeadline: true,
        })
      }
    })
    return map
  }, [data.calendar, data.projects])

  const scheduleByWeekday = useMemo(() => {
    const map = new Map<number, ScheduleBaseSlot[]>()
    data.scheduleBase.forEach((s) => {
      const list = map.get(s.day_of_week) || []
      list.push(s)
      map.set(s.day_of_week, list)
    })
    map.forEach((list) => list.sort((a, b) => a.start_time.localeCompare(b.start_time)))
    return map
  }, [data.scheduleBase])

  const getWeekdayForISO = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    const js = new Date(y, m - 1, d).getDay()
    return js === 0 ? 7 : js
  }

  const monthDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1)
    const startOffset = firstDay.getDay() // Sun=0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const cells: (string | null)[] = []
    for (let i = 0; i < startOffset; i++) cells.push(null)
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
    }
    while (cells.length % 7 !== 0) cells.push(null)
    return cells
  }, [viewYear, viewMonth])

  const changeMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(dt.getFullYear())
    setViewMonth(dt.getMonth())
  }

  const openAddEvent = (dateISO = selectedDate) => {
    setEditingEventId(null)
    setEvTitle('')
    setEvDate(dateISO)
    setEvStart('09:00')
    setEvEnd('10:00')
    setEvCategory('一般')
    setEvNotes('')
    setEventModalOpen(true)
  }

  const openEditEvent = (ev: CalendarEvent) => {
    setEditingEventId(ev.id)
    setEvTitle(ev.title)
    setEvDate(ev.date)
    setEvStart(ev.start_time)
    setEvEnd(ev.end_time)
    setEvCategory(ev.category)
    setEvNotes(ev.notes)
    setEventModalOpen(true)
  }

  const saveEvent = (e: React.FormEvent) => {
    e.preventDefault()
    if (!evTitle.trim()) return
    const payload = {
      title: evTitle.trim(),
      date: evDate || selectedDate,
      start_time: evStart,
      end_time: evEnd,
      category: evCategory,
      is_recurring: false,
      notes: evNotes.trim(),
    }
    if (editingEventId) {
      updateCalendarEvent(editingEventId, payload)
    } else {
      addCalendarEvent(payload)
    }
    setEventModalOpen(false)
  }

  const openAddSlot = (day = 1) => {
    setEditingSlotId(null)
    setSlDay(String(day))
    setSlPeriod('2-4')
    setSlStart('09:10')
    setSlEnd('12:00')
    setSlCourse('')
    setSlRoom('')
    setSlInstructor('')
    setSlotModalOpen(true)
  }

  const openEditSlot = (slot: ScheduleBaseSlot) => {
    setEditingSlotId(slot.id)
    setSlDay(String(slot.day_of_week))
    setSlPeriod(slot.period)
    setSlStart(slot.start_time)
    setSlEnd(slot.end_time)
    setSlCourse(slot.course_name)
    setSlRoom(slot.room)
    setSlInstructor(slot.instructor)
    setSlotModalOpen(true)
  }

  const saveSlot = (e: React.FormEvent) => {
    e.preventDefault()
    if (!slCourse.trim()) return
    const payload = {
      day_of_week: Number(slDay) as 1 | 2 | 3 | 4 | 5 | 6 | 7,
      period: slPeriod.trim(),
      start_time: slStart,
      end_time: slEnd,
      course_name: slCourse.trim(),
      room: slRoom.trim(),
      instructor: slInstructor.trim(),
    }
    if (editingSlotId) {
      updateScheduleSlot(editingSlotId, payload)
    } else {
      addScheduleSlot(payload)
    }
    setSlotModalOpen(false)
  }

  const copyPrompt = async () => {
    await navigator.clipboard.writeText(GEMINI_ZONE_SYSTEM_PROMPT)
    setCopiedPrompt(true)
    window.setTimeout(() => setCopiedPrompt(false), 2000)
  }

  const selectedDayEvents = data.calendar
    .filter((c) => c.date === selectedDate)
    .sort((a, b) => a.start_time.localeCompare(b.start_time))
  const selectedDayDeadlines = data.projects.filter(
    (p) => p.end_date === selectedDate && p.status !== 'done'
  )
  const selectedDayClasses = scheduleByWeekday.get(getWeekdayForISO(selectedDate)) || []
  const hasWeekendSlots = data.scheduleBase.some((s) => s.day_of_week === 6 || s.day_of_week === 7)
  const [showWeekendWeek, setShowWeekendWeek] = useState(false)
  const renderWeekendWeek = hasWeekendSlots || showWeekendWeek

  return (
    <div>
      <PageHeader
        title="日曆排程"
        subtitle="手帳風格月曆、可編輯固定週課表與 Gemini 專區自動匯入"
        action={
          tab === 'week' ? (
            <Button size="sm" variant="primary" onClick={() => openAddSlot(1)}>
              <Plus className="h-3.5 w-3.5" /> 新增固定課表
            </Button>
          ) : (
            <Button size="sm" variant="primary" onClick={() => openAddEvent(selectedDate)}>
              <Plus className="h-3.5 w-3.5" /> 新增行程
            </Button>
          )
        }
      />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'month', label: '月曆總覽' },
          { id: 'week', label: '週課表底圖', count: data.scheduleBase.length },
          { id: 'gemini', label: 'Gemini 同步池', count: pendingGemini.length },
        ]}
      />

      {tab === 'month' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Refined Stationery Calendar Grid */}
          <Card className="p-0 overflow-hidden xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/40 px-4 py-3.5 sm:px-5">
              <div className="flex items-baseline gap-2">
                <h2 className="font-serif-editorial text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  {viewYear} 年 {viewMonth + 1} 月
                </h2>
                <span className="font-mono-num text-xs text-[var(--text-muted)]">
                  {String(viewMonth + 1).padStart(2, '0')} / {viewYear}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Button size="sm" onClick={() => changeMonth(-1)} aria-label="上個月">
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setViewYear(Number(today.slice(0, 4)))
                    setViewMonth(Number(today.slice(5, 7)) - 1)
                    setSelectedDate(today)
                  }}
                >
                  回到今天
                </Button>
                <Button size="sm" onClick={() => changeMonth(1)} aria-label="下個月">
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Weekday Header (Sunday-first) */}
            <div className="grid grid-cols-7 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 text-center text-xs font-medium text-[var(--text-muted)]">
              {['週日', '週一', '週二', '週三', '週四', '週五', '週六'].map((w, idx) => (
                <div
                  key={w}
                  className={cn('py-2.5', (idx === 0 || idx === 6) && 'text-[var(--accent)]/80')}
                >
                  {w}
                </div>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 divide-x divide-y divide-[var(--border-subtle)]/70">
              {monthDays.map((iso, idx) => {
                const isWeekend = idx % 7 === 0 || idx % 7 === 6
                if (!iso) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className={cn(
                        'min-h-[76px] sm:min-h-[96px]',
                        isWeekend ? 'bg-[var(--bg-surface-2)]/30' : 'bg-[var(--bg-canvas)]/25'
                      )}
                    />
                  )
                }
                const dayEvents = dateEventsMap.get(iso) || []
                const dayClasses = scheduleByWeekday.get(getWeekdayForISO(iso)) || []
                const dayItems = [
                  ...dayEvents,
                  ...dayClasses.map((s) => ({
                    id: `cls_${s.id}`,
                    title: s.course_name,
                    time: `${s.start_time}–${s.end_time}`,
                    category: '課業',
                  })),
                ]
                const isToday = iso === today
                const isSelected = iso === selectedDate
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedDate(iso)}
                    className={cn(
                      'group flex min-h-[76px] cursor-pointer flex-col items-start p-1.5 text-left transition-colors sm:min-h-[96px] sm:p-2',
                      isSelected
                        ? 'bg-[var(--accent-soft)] ring-1 ring-inset ring-[var(--accent)]'
                        : isWeekend
                          ? 'bg-[var(--bg-surface-2)]/25 hover:bg-[var(--bg-surface-2)]/60'
                          : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-canvas)]'
                    )}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className={cn(
                          'font-mono-num flex h-6 w-6 items-center justify-center rounded-full text-xs',
                          isToday
                            ? 'bg-[var(--accent)] font-semibold text-[var(--accent-fg)]'
                            : isSelected
                              ? 'font-semibold text-[var(--accent)]'
                              : 'text-[var(--text-primary)]'
                        )}
                      >
                        {Number(iso.slice(8))}
                      </span>
                      {dayItems.length > 0 && (
                        <span className="flex gap-0.5 sm:hidden">
                          {dayItems.slice(0, 3).map((ev) => (
                            <span
                              key={ev.id}
                              className={cn(
                                'h-1.5 w-1.5 rounded-full',
                                CATEGORY_DOT[ev.category] || 'bg-[var(--accent)]'
                              )}
                            />
                          ))}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 hidden w-full space-y-1 overflow-hidden sm:block">
                      {dayItems.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-center gap-1 truncate rounded-md bg-[var(--bg-canvas)]/90 px-1.5 py-0.5 text-[11px] leading-tight text-[var(--text-primary)]"
                        >
                          <span
                            className={cn(
                              'h-1.5 w-1.5 shrink-0 rounded-full',
                              CATEGORY_DOT[ev.category] || 'bg-[var(--accent)]'
                            )}
                          />
                          <span className="truncate">{ev.title}</span>
                        </div>
                      ))}
                      {dayItems.length > 2 && (
                        <div className="font-mono-num pl-1 text-[10px] text-[var(--text-muted)]">
                          +{dayItems.length - 2} 項
                        </div>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </Card>

          {/* Right Day Detail Panel */}
          <Card className="flex flex-col justify-between xl:col-span-4">
            <div>
              <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <div className="text-xs text-[var(--text-muted)]">選取日期</div>
                  <h3 className="font-mono-num text-base font-semibold text-[var(--text-primary)]">
                    {selectedDate}
                  </h3>
                </div>
                <Button size="sm" variant="primary" onClick={() => openAddEvent(selectedDate)}>
                  <Plus className="h-3.5 w-3.5" /> 新增
                </Button>
              </div>

              {selectedDayEvents.length === 0 &&
              selectedDayDeadlines.length === 0 &&
              selectedDayClasses.length === 0 ? (
                <EmptyState text="這天尚無行程，點右上角「新增」排入事項" />
              ) : (
                <div className="space-y-2.5">
                  {selectedDayDeadlines.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-[var(--rust)]/30 bg-[var(--rust-soft)] px-3 py-2.5 text-xs font-medium text-[var(--rust)]"
                    >
                      專案截止：{p.title}
                    </div>
                  ))}
                  {selectedDayClasses.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-[var(--slate)]/25 bg-[var(--slate-soft)]/70 p-3"
                    >
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3 w-3 text-[var(--slate)]" />
                        <span className="font-mono-num text-xs font-medium text-[var(--slate)]">
                          {s.start_time}–{s.end_time}
                        </span>
                        <Badge tone="neutral">固定課表</Badge>
                      </div>
                      <div className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                        {s.course_name}
                      </div>
                      {(s.room || s.instructor) && (
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {[s.room, s.instructor].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                  ))}
                  {selectedDayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 p-3 transition-colors hover:border-[var(--border-strong)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <Clock className="h-3 w-3 text-[var(--accent)]" />
                            <span className="font-mono-num text-xs font-medium text-[var(--accent)]">
                              {ev.start_time}–{ev.end_time}
                            </span>
                            <Badge tone={ev.category === '考試' ? 'rust' : 'neutral'}>
                              {ev.category}
                            </Badge>
                          </div>
                          <div className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                            {ev.title}
                          </div>
                          {ev.notes && (
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">{ev.notes}</p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEditEvent(ev)}
                            className="cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--accent)]"
                            aria-label="編輯行程"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCalendarEvent(ev.id)}
                            className="cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--rust)]"
                            aria-label="刪除行程"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Category legend */}
            <div className="mt-5 flex flex-wrap gap-3 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
              {Object.entries(CATEGORY_DOT).map(([label, dot]) => (
                <span key={label} className="flex items-center gap-1">
                  <span className={cn('h-2 w-2 rounded-full', dot)} />
                  {label}
                </span>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'week' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">固定週課表／例行時段底圖</h2>
              <p className="text-xs text-[var(--text-muted)]">
                資料表：`02_Schedule_Base`，點擊卡片可隨時修改或刪除
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!hasWeekendSlots && (
                <Button size="sm" onClick={() => setShowWeekendWeek((v) => !v)}>
                  {showWeekendWeek ? '只看平日' : '顯示週日/週六'}
                </Button>
              )}
              <Button size="sm" variant="primary" onClick={() => openAddSlot(1)}>
                <Plus className="h-3.5 w-3.5" /> 新增時段
              </Button>
            </div>
          </div>

          <div
            className={cn(
              'grid grid-cols-1 gap-3',
              renderWeekendWeek ? 'md:grid-cols-7' : 'md:grid-cols-5'
            )}
          >
            {(renderWeekendWeek
              ? ([7, 1, 2, 3, 4, 5, 6] as const)
              : ([1, 2, 3, 4, 5] as const)
            ).map((day) => {
              const slots = data.scheduleBase
                .filter((s) => s.day_of_week === day)
                .sort((a, b) => a.start_time.localeCompare(b.start_time))
              return (
                <div
                  key={day}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3"
                >
                  <div className="mb-2.5 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                    <span className="text-sm font-semibold">{getWeekdayName(day)}</span>
                    <button
                      type="button"
                      onClick={() => openAddSlot(day)}
                      className="cursor-pointer rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--accent)]"
                      aria-label={`新增${getWeekdayName(day)}課程`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-2">
                    {slots.length === 0 ? (
                      <p className="py-5 text-center text-xs text-[var(--text-muted)]">無固定時段</p>
                    ) : (
                      slots.map((s) => (
                        <div
                          key={s.id}
                          className="group rounded-xl border border-[var(--slate)]/25 bg-[var(--slate-soft)] p-2.5"
                        >
                          <div className="flex items-start justify-between gap-1">
                            <span className="font-mono-num text-[11px] text-[var(--slate)]">
                              {s.start_time}–{s.end_time}
                            </span>
                            <div className="flex gap-0.5">
                              <button
                                type="button"
                                onClick={() => openEditSlot(s)}
                                className="cursor-pointer rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--accent)]"
                                aria-label="編輯課表"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteScheduleSlot(s.id)}
                                className="cursor-pointer rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--rust)]"
                                aria-label="刪除課表"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                          <div className="mt-1 text-xs font-semibold text-[var(--text-primary)]">
                            {s.course_name}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                            {[s.room, s.instructor].filter(Boolean).join(' · ') || `第 ${s.period} 節`}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {tab === 'gemini' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                  00_Gemini_Zone 同步佇列
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Gemini 寫入試算表的資料會自動在此顯示並分發至對應分頁
                </p>
              </div>
              <Button size="sm" variant="primary" onClick={() => syncGeminiZone()}>
                <Sparkles className="h-3.5 w-3.5" /> 立即歸類待同步（{pendingGemini.length}）
              </Button>
            </div>

            {data.geminiZone.length === 0 ? (
              <EmptyState text="00_Gemini_Zone 目前為空。請使用右側 Prompt 讓 Gemini 直接寫入你的試算表！" />
            ) : (
              <div className="space-y-2.5">
                {data.geminiZone.map((row) => (
                  <div
                    key={row.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge tone={row.status === 'pending' ? 'amber' : 'sage'}>
                          {row.status === 'pending' ? '待同步 pending' : '已歸類 synced'}
                        </Badge>
                        <Badge tone="neutral">{row.target_module}</Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                          {row.created_at}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteGeminiItem(row.id)}
                          className="cursor-pointer p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                          aria-label="刪除項目"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--bg-surface)] p-2 font-mono-num text-xs text-[var(--text-secondary)]">
                      {row.content}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold">給 Gemini 的專屬 Prompt</h3>
              <Button size="sm" onClick={() => void copyPrompt()}>
                {copiedPrompt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedPrompt ? '已複製' : '複製'}</span>
              </Button>
            </div>
            <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              {GEMINI_ZONE_SYSTEM_PROMPT}
            </pre>
          </Card>
        </div>
      )}

      {/* Add / Edit Event Modal */}
      <Modal
        open={eventModalOpen}
        title={editingEventId ? '編輯行程' : '新增行程'}
        onClose={() => setEventModalOpen(false)}
      >
        <form onSubmit={saveEvent} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              行程名稱
            </label>
            <Input
              placeholder="輸入行程名稱…"
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                日期
              </label>
              <DatePicker value={evDate} onChange={setEvDate} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                分類
              </label>
              <CustomSelect
                value={evCategory}
                onChange={(v) => setEvCategory(v as CalendarEvent['category'])}
                options={CATEGORY_OPTIONS}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                開始時間
              </label>
              <Input type="time" value={evStart} onChange={(e) => setEvStart(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                結束時間
              </label>
              <Input type="time" value={evEnd} onChange={(e) => setEvEnd(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              備註
            </label>
            <Input
              placeholder="地點或提醒事項（選填）"
              value={evNotes}
              onChange={(e) => setEvNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEventModalOpen(false)}>
              取消
            </Button>
            <Button type="submit" variant="primary">
              {editingEventId ? '儲存修改' : '加入日曆'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Weekly Schedule Slot Modal */}
      <Modal
        open={slotModalOpen}
        title={editingSlotId ? '編輯固定課表時段' : '新增固定課表時段'}
        onClose={() => setSlotModalOpen(false)}
      >
        <form onSubmit={saveSlot} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                星期
              </label>
              <CustomSelect value={slDay} onChange={setSlDay} options={WEEKDAY_OPTIONS} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                節次
              </label>
              <Input placeholder="例：2-4" value={slPeriod} onChange={(e) => setSlPeriod(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              課程／例行名稱
            </label>
            <Input
              placeholder="例：機率與數理統計"
              value={slCourse}
              onChange={(e) => setSlCourse(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                開始時間
              </label>
              <Input type="time" value={slStart} onChange={(e) => setSlStart(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                結束時間
              </label>
              <Input type="time" value={slEnd} onChange={(e) => setSlEnd(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input placeholder="教室／地點" value={slRoom} onChange={(e) => setSlRoom(e.target.value)} />
            <Input placeholder="授課老師（選填）" value={slInstructor} onChange={(e) => setSlInstructor(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setSlotModalOpen(false)}>
              取消
            </Button>
            <Button type="submit" variant="primary">
              {editingSlotId ? '儲存修改' : '新增時段'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
