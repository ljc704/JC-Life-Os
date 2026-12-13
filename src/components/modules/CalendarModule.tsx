import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { GEMINI_ZONE_SYSTEM_PROMPT } from '../../data/geminiPrompt'
import { cn, getTodayISO, getWeekdayName } from '../../lib/utils'
import type { CalendarEvent } from '../../types/lifeos'
import { Badge, Button, Card, EmptyState, Input, PageHeader, Select, SubTabs } from '../ui/Primitives'

type CalendarTab = 'month' | 'week' | 'gemini'

export function CalendarModule() {
  const { data, addCalendarEvent, deleteCalendarEvent, syncGeminiZone, addGeminiItem } = useLifeOS()
  const [tab, setTab] = useState<CalendarTab>('month')
  const today = getTodayISO()

  // Month navigation state
  const [viewYear, setViewYear] = useState(() => Number(today.slice(0, 4)))
  const [viewMonth, setViewMonth] = useState(() => Number(today.slice(5, 7)) - 1) // 0-indexed
  const [selectedDate, setSelectedDate] = useState(today)

  // Quick Add Event form
  const [title, setTitle] = useState('')
  const [startTime, setStartTime] = useState('10:00')
  const [endTime, setEndTime] = useState('11:00')
  const [category, setCategory] = useState<CalendarEvent['category']>('一般')
  const [notes, setNotes] = useState('')

  // Gemini prompt copy state
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  const pendingGemini = data.geminiZone.filter((g) => g.status === 'pending')

  // Combine calendar events + project deadlines into date map
  const dateEventsMap = useMemo(() => {
    const map = new Map<string, { id: string; title: string; time: string; category: string; isDeadline?: boolean }[]>()
    const push = (d: string, item: { id: string; title: string; time: string; category: string; isDeadline?: boolean }) => {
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
          title: `[專案截止] ${p.title}`,
          time: '全天',
          category: '專案',
          isDeadline: true,
        })
      }
    })
    return map
  }, [data.calendar, data.projects])

  const monthDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1)
    const startOffset = (firstDay.getDay() + 6) % 7 // Mon=0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const cells: (string | null)[] = []
    for (let i = 0; i < startOffset; i++) cells.push(null)
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
    }
    return cells
  }, [viewYear, viewMonth])

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    addCalendarEvent({
      title: title.trim(),
      date: selectedDate,
      start_time: startTime,
      end_time: endTime,
      category,
      is_recurring: false,
      notes: notes.trim(),
    })
    setTitle('')
    setNotes('')
  }

  const changeMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(dt.getFullYear())
    setViewMonth(dt.getMonth())
  }

  const copyPrompt = async () => {
    await navigator.clipboard.writeText(GEMINI_ZONE_SYSTEM_PROMPT)
    setCopiedPrompt(true)
    window.setTimeout(() => setCopiedPrompt(false), 2000)
  }

  const simulateGeminiPush = () => {
    addGeminiItem({
      target_module: 'calendar',
      payload_type: 'event',
      content: JSON.stringify({
        title: 'Gemini 匯入：圖書館總圖期末自習',
        date: today,
        start_time: '16:30',
        end_time: '18:30',
        category: '課業',
        notes: '測試從 00_Gemini_Zone 自動同步',
      }),
    })
  }

  const selectedDayEvents = data.calendar.filter((c) => c.date === selectedDate)
  const selectedDayDeadlines = data.projects.filter(
    (p) => p.end_date === selectedDate && p.status !== 'done'
  )

  return (
    <div>
      <PageHeader
        title="日曆排程"
        subtitle="整合月曆總覽、固定週課表底圖與 Gemini 專區自動匯入"
      />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'month', label: '月曆總覽' },
          { id: 'week', label: '週時間軸（課表疊加）' },
          { id: 'gemini', label: 'Gemini 同步池', count: pendingGemini.length },
        ]}
      />

      {tab === 'month' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-mono-num text-base font-semibold">
                {viewYear} 年 {viewMonth + 1} 月
              </h2>
              <div className="flex items-center gap-1">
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
                  今天
                </Button>
                <Button size="sm" onClick={() => changeMonth(1)} aria-label="下個月">
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="mb-2 grid grid-cols-7 text-center text-xs font-medium text-[var(--text-muted)]">
              {['一', '二', '三', '四', '五', '六', '日'].map((w) => (
                <div key={w} className="py-1">
                  週{w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {monthDays.map((iso, idx) => {
                if (!iso) return <div key={`empty-${idx}`} className="h-16 sm:h-20" />
                const dayItems = dateEventsMap.get(iso) || []
                const isToday = iso === today
                const isSelected = iso === selectedDate
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedDate(iso)}
                    className={cn(
                      'flex h-16 cursor-pointer flex-col items-start rounded-xl border p-1.5 text-left transition-colors sm:h-20',
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 hover:border-[var(--border-strong)]'
                    )}
                  >
                    <span
                      className={cn(
                        'font-mono-num flex h-5 w-5 items-center justify-center rounded-full text-xs',
                        isToday
                          ? 'bg-[var(--accent)] font-semibold text-[var(--accent-fg)]'
                          : 'text-[var(--text-primary)]'
                      )}
                    >
                      {Number(iso.slice(8))}
                    </span>
                    <div className="mt-1 w-full space-y-0.5 overflow-hidden">
                      {dayItems.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          className={cn(
                            'truncate rounded px-1 text-[10px] leading-tight',
                            ev.category === '考試' || ev.isDeadline
                              ? 'bg-[var(--rust-soft)] text-[var(--rust)]'
                              : 'bg-[var(--slate-soft)] text-[var(--slate)]'
                          )}
                        >
                          {ev.title}
                        </div>
                      ))}
                      {dayItems.length > 2 && (
                        <div className="font-mono-num text-[10px] text-[var(--text-muted)]">
                          +{dayItems.length - 2}
                        </div>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </Card>

          <div className="space-y-4">
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-mono-num text-sm font-semibold">{selectedDate} 行程</h3>
                <Badge tone="slate">{selectedDayEvents.length + selectedDayDeadlines.length} 項</Badge>
              </div>
              {selectedDayEvents.length === 0 && selectedDayDeadlines.length === 0 ? (
                <EmptyState text="當日沒有特別排程" />
              ) : (
                <div className="space-y-2">
                  {selectedDayDeadlines.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-[var(--rust)]/30 bg-[var(--rust-soft)] px-3 py-2 text-xs text-[var(--rust)]"
                    >
                      專案截止：{p.title}
                    </div>
                  ))}
                  {selectedDayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num text-xs text-[var(--accent)]">
                            {ev.start_time}–{ev.end_time}
                          </span>
                          <Badge tone={ev.category === '考試' ? 'rust' : 'neutral'}>
                            {ev.category}
                          </Badge>
                        </div>
                        <div className="mt-1 text-sm font-medium">{ev.title}</div>
                        {ev.notes && (
                          <div className="mt-0.5 text-xs text-[var(--text-muted)]">{ev.notes}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteCalendarEvent(ev.id)}
                        className="cursor-pointer p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                        aria-label="刪除行程"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <h3 className="mb-3 text-sm font-semibold">新增 {selectedDate} 行程</h3>
              <form onSubmit={handleAddEvent} className="space-y-2.5">
                <Input
                  placeholder="行程名稱"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                  <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                </div>
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CalendarEvent['category'])}
                  className="w-full"
                >
                  {['一般', '課業', '考試', '專案', '運動', '生活'].map((c) => (
                    <option key={c} value={c}>
                      分類：{c}
                    </option>
                  ))}
                </Select>
                <Input
                  placeholder="備註（選填）"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
                <Button type="submit" variant="primary" className="w-full">
                  <Plus className="h-4 w-4" /> 加入日曆
                </Button>
              </form>
            </Card>
          </div>
        </div>
      )}

      {tab === 'week' && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">固定週課表底圖 × 近期行程疊加</h2>
              <p className="text-xs text-[var(--text-muted)]">
                來源：`02_Schedule_Base`（固定課表）與 `01_Calendar`
              </p>
            </div>
            <div className="flex gap-2">
              <Badge tone="slate">固定課表</Badge>
              <Badge tone="accent">額外行程</Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
            {([1, 2, 3, 4, 5] as const).map((day) => {
              const slots = data.scheduleBase.filter((s) => s.day_of_week === day)
              return (
                <div
                  key={day}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3"
                >
                  <div className="mb-2.5 border-b border-[var(--border-subtle)] pb-2 text-center text-sm font-semibold">
                    {getWeekdayName(day)}
                  </div>
                  <div className="space-y-2">
                    {slots.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[var(--text-muted)]">無固定課程</p>
                    ) : (
                      slots.map((s) => (
                        <div
                          key={s.id}
                          className="rounded-lg border border-[var(--slate)]/25 bg-[var(--slate-soft)] p-2.5"
                        >
                          <div className="font-mono-num text-[11px] text-[var(--slate)]">
                            {s.start_time}–{s.end_time}（第 {s.period} 節）
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-[var(--text-primary)]">
                            {s.course_name}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                            {s.room} · {s.instructor}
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
                  由 Gemini 寫入的行程、任務與子任務清單，一鍵解析並自動歸類到對應模組
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={simulateGeminiPush}>
                  模擬寫入一筆
                </Button>
                <Button size="sm" variant="primary" onClick={() => syncGeminiZone()}>
                  <Sparkles className="h-3.5 w-3.5" /> 立即抓取並歸類（{pendingGemini.length}）
                </Button>
              </div>
            </div>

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
                      <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                        {row.payload_type}
                      </span>
                    </div>
                    <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                      {row.created_at}
                    </span>
                  </div>
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--bg-surface)] p-2 font-mono-num text-xs text-[var(--text-secondary)]">
                    {row.content}
                  </pre>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold">給 Gemini 的專屬 Prompt</h3>
              <Button size="sm" onClick={() => void copyPrompt()}>
                {copiedPrompt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedPrompt ? '已複製' : '複製'}</span>
              </Button>
            </div>
            <p className="mb-3 text-xs text-[var(--text-muted)]">
              直接貼進 Gemini（或建立成專屬 Gem），以後口語交辦行程與待辦就能自動匯入 `00_Gemini_Zone`。
            </p>
            <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              {GEMINI_ZONE_SYSTEM_PROMPT}
            </pre>
          </Card>
        </div>
      )}
    </div>
  )
}
