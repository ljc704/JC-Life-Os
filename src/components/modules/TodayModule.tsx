import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Inbox,
  Plus,
  Quote,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { cn, diffDays, getTodayISO, getTodayWeekday, getWeekdayName, isOverdue } from '../../lib/utils'
import { calcHabitStreak } from '../ui/HabitHeatmap'
import { Badge, Button, Card, Input, PageHeader, ProgressBar } from '../ui/Primitives'

export function TodayModule() {
  const {
    data,
    setActiveModule,
    addTask,
    updateTaskStatus,
    updateBookProgress,
    syncGeminiZone,
    addHabit,
    toggleHabitLog,
  } = useLifeOS()

  const today = getTodayISO()
  const weekday = getTodayWeekday()
  const [quickInbox, setQuickInbox] = useState('')
  const [quickHabit, setQuickHabit] = useState('')
  const [showAddHabit, setShowAddHabit] = useState(false)
  const [quoteIdx, setQuoteIdx] = useState(0)

  const pinnedCounters = data.counters.filter((c) => c.pinned)
  const q1Tasks = data.tasks.filter((t) => t.status === 'q1')
  const twoMinTasks = data.tasks.filter((t) => t.status === 'two_min')
  const inboxCount = data.tasks.filter((t) => t.status === 'inbox').length
  const doneToday = data.tasks.filter((t) => t.status === 'done' && t.completed_at === today).length
  const readingBooks = data.books.filter((b) => b.status === 'reading')
  const pendingGemini = data.geminiZone.filter((g) => g.status === 'pending').length

  const activeHabits = data.habits.filter((h) => h.active)
  const todayHabitDoneSet = new Set(
    data.habitLogs.filter((l) => l.date === today && l.done).map((l) => l.habit_id)
  )
  const habitDoneCount = activeHabits.filter((h) => todayHabitDoneSet.has(h.id)).length

  const todayClasses = data.scheduleBase
    .filter((s) => s.day_of_week === weekday)
    .map((s) => ({
      id: s.id,
      time: `${s.start_time}–${s.end_time}`,
      title: s.course_name,
      sub: `${s.room || '固定課表'}`,
    }))

  const todayEvents = data.calendar
    .filter((c) => c.date === today)
    .map((c) => ({
      id: c.id,
      time: `${c.start_time}–${c.end_time}`,
      title: c.title,
      sub: c.notes || c.category,
    }))

  const todayAgenda = [...todayClasses, ...todayEvents].sort((a, b) =>
    a.time.localeCompare(b.time)
  )

  const activeQuote = data.quotes.length > 0 ? data.quotes[quoteIdx % data.quotes.length] : null

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!quickInbox.trim()) return
    addTask(quickInbox, 'inbox')
    setQuickInbox('')
  }

  const handleQuickAddHabit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!quickHabit.trim()) return
    addHabit(quickHabit.trim())
    setQuickHabit('')
    setShowAddHabit(false)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="今日總覽"
        subtitle={`${today}（${getWeekdayName(weekday)}）· 保持節奏，先完成最重要的事`}
        action={
          pendingGemini > 0 ? (
            <Button variant="primary" size="sm" onClick={() => syncGeminiZone()}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>同步 Gemini 專區（{pendingGemini} 筆待歸類）</span>
            </Button>
          ) : undefined
        }
      />

      {/* Morning Summary + Pinned Counters */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium tracking-wider text-[var(--text-muted)]">
                晨間摘要看板
              </p>
              <h2 className="mt-1 font-serif-editorial text-lg font-semibold text-[var(--text-primary)]">
                今天有 {todayAgenda.length} 項行程、{q1Tasks.length} 件第一象限要事
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="sage">今日已完成 {doneToday}</Badge>
              <Badge tone="amber">收件匣 {inboxCount}</Badge>
            </div>
          </div>

          {pinnedCounters.length > 0 ? (
            <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-3">
              {pinnedCounters.map((cnt) => {
                const delta =
                  cnt.type === 'countdown'
                    ? diffDays(today, cnt.target_date)
                    : diffDays(cnt.target_date, today)
                return (
                  <button
                    key={cnt.id}
                    type="button"
                    onClick={() => setActiveModule('counters')}
                    className="cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-left transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>{cnt.type === 'countdown' ? '置頂倒數' : '正向累積'}</span>
                      <span className="font-mono-num">{cnt.target_date.slice(5)}</span>
                    </div>
                    <div className="mt-1 truncate text-xs font-medium text-[var(--text-primary)]">
                      {cnt.title}
                    </div>
                    <div className="mt-1 font-mono-num text-lg font-semibold text-[var(--accent)]">
                      {cnt.type === 'countdown'
                        ? delta >= 0
                          ? `剩 ${delta} 天`
                          : `已過 ${Math.abs(delta)} 天`
                        : `第 ${Math.max(0, delta)} 天`}
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5 text-xs text-[var(--text-muted)]">
              <span>尚無置頂倒數日或累積日</span>
              <button
                type="button"
                onClick={() => setActiveModule('counters')}
                className="cursor-pointer font-medium text-[var(--accent)] hover:underline"
              >
                前往設定置頂 →
              </button>
            </div>
          )}
        </Card>

        {/* Daily Quote Carousel */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
                <Quote className="h-3.5 w-3.5 text-[var(--accent)]" />
                每日佳句
              </span>
              {data.quotes.length > 1 && (
                <button
                  type="button"
                  onClick={() => setQuoteIdx((i) => i + 1)}
                  className="flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--text-primary)]"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>換一句</span>
                </button>
              )}
            </div>
            {activeQuote ? (
              <blockquote className="mt-3 font-serif-editorial text-sm leading-relaxed text-[var(--text-primary)]">
                「{activeQuote.quote}」
              </blockquote>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                尚未收藏佳句。前往「閱讀與書摘」加入喜歡的句子後，會在此自動輪播。
              </p>
            )}
          </div>
          {activeQuote ? (
            <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
              <span className="truncate">— {activeQuote.source}</span>
              <Badge tone="neutral">{activeQuote.tag}</Badge>
            </div>
          ) : (
            <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={() => setActiveModule('reading')}
                className="cursor-pointer text-xs font-medium text-[var(--accent)] hover:underline"
              >
                + 收藏第一句佳句
              </button>
            </div>
          )}
        </Card>
      </section>

      {/* Feature A: Daily Micro-Habits Quick Check-in */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-[var(--sage)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">每日微習慣打卡</h2>
            {activeHabits.length > 0 && (
              <Badge tone={habitDoneCount === activeHabits.length ? 'sage' : 'neutral'}>
                {habitDoneCount} / {activeHabits.length}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddHabit((s) => !s)}
              className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
            >
              + 新增習慣
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('counters')}
              className="flex cursor-pointer items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
            >
              年度熱力圖 <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        {showAddHabit && (
          <form onSubmit={handleQuickAddHabit} className="mt-3 flex gap-2">
            <Input
              value={quickHabit}
              onChange={(e) => setQuickHabit(e.target.value)}
              placeholder="例：讀書 2 小時、寫程式、看財經新聞、早睡…"
              autoFocus
            />
            <Button type="submit" variant="primary" size="sm" className="shrink-0">
              加入
            </Button>
          </form>
        )}

        {activeHabits.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            尚未建立每日微習慣。點右上角「+ 新增習慣」，每天一鍵打卡就能自動累積 GitHub 風格年度熱力圖！
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {activeHabits.map((hb) => {
              const done = todayHabitDoneSet.has(hb.id)
              const streak = calcHabitStreak(hb.id, data.habitLogs, today)
              return (
                <button
                  key={hb.id}
                  type="button"
                  onClick={() => toggleHabitLog(hb.id, today)}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all',
                    done
                      ? 'border-[var(--sage)]/50 bg-[var(--sage-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                        done
                          ? 'border-[var(--sage)] bg-[var(--sage)] text-[var(--accent-fg)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-transparent'
                      )}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span className={cn('truncate text-sm font-medium', done && 'text-[var(--sage)]')}>
                      {hb.title}
                    </span>
                  </span>
                  <span className="font-mono-num shrink-0 text-[11px] text-[var(--text-muted)]">
                    {streak > 0 ? `${streak}天` : '0天'}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </Card>

      {/* Main Two Columns: Agenda & Q1 Focus */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Calendar className="h-4 w-4 text-[var(--slate)]" />
              今日行程與課表
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('calendar')}
              className="flex cursor-pointer items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
            >
              管理日曆 <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          {todayAgenda.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-muted)]">
              今日無排定行程，適合深度專注。
            </p>
          ) : (
            <div className="space-y-2.5">
              {todayAgenda.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3 py-2.5"
                >
                  <span className="font-mono-num shrink-0 pt-0.5 text-xs font-medium text-[var(--accent)]">
                    {item.time}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {item.title}
                    </div>
                    <div className="truncate text-xs text-[var(--text-muted)]">{item.sub}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Clock className="h-4 w-4 text-[var(--rust)]" />
              第一象限要事（緊急且重要）
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('tasks')}
              className="flex cursor-pointer items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
            >
              管理待辦 <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {q1Tasks.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-muted)]">
              目前沒有第一象限緊急事項。
            </p>
          ) : (
            <div className="space-y-2">
              {q1Tasks.map((task) => {
                const overdue = isOverdue(task.due_date, today)
                return (
                  <div
                    key={task.id}
                    className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => updateTaskStatus(task.id, 'done')}
                      className="mt-0.5 cursor-pointer text-[var(--text-muted)] hover:text-[var(--sage)]"
                      aria-label={`標記完成：${task.title}`}
                    >
                      <Circle className="h-4 w-4" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[var(--text-primary)]">
                        {task.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                        {overdue && <Badge tone="rust">逾期已順延</Badge>}
                        {task.due_date && (
                          <span className="font-mono-num text-[var(--text-muted)]">
                            期限 {task.due_date}
                          </span>
                        )}
                        {task.target && <Badge tone="neutral">{task.target}</Badge>}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </section>

      {/* Bottom Row: Quick Inbox + 2-Min Tasks + Reading Progress */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Inbox className="h-4 w-4 text-[var(--accent)]" />
              快速收件匣
            </h2>
            <span className="font-mono-num text-xs text-[var(--text-muted)]">
              待分類 {inboxCount}
            </span>
          </div>
          <form onSubmit={handleQuickAdd} className="flex gap-2">
            <Input
              value={quickInbox}
              onChange={(e) => setQuickInbox(e.target.value)}
              placeholder="閃過念頭就先記下來…"
              aria-label="快速輸入收件匣"
            />
            <Button type="submit" variant="primary" size="sm" className="shrink-0">
              <Plus className="h-4 w-4" />
            </Button>
          </form>
          <p className="mt-2.5 text-xs text-[var(--text-muted)]">
            送出後自動進入「四象限待辦 → 收件匣分類」，稍後可直接拖曳歸類。
          </p>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Zap className="h-4 w-4 text-[var(--amber)]" />
              兩分鐘快辦區
            </h2>
            <Badge tone="amber">{twoMinTasks.length}</Badge>
          </div>
          {twoMinTasks.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--text-muted)]">
              目前沒有兩分鐘待辦
            </p>
          ) : (
            <div className="space-y-2">
              {twoMinTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => updateTaskStatus(t.id, 'done')}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3 py-2 text-left text-sm transition-colors hover:border-[var(--sage)]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                  <span className="truncate text-[var(--text-primary)]">{t.title}</span>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <BookOpen className="h-4 w-4 text-[var(--sage)]" />
              在讀書籍進度
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('reading')}
              className="cursor-pointer text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
            >
              書單
            </button>
          </div>
          {readingBooks.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--text-muted)]">
              尚無在讀書籍，至「閱讀與書摘」新增
            </p>
          ) : (
            <div className="space-y-3">
              {readingBooks.map((book) => {
                const pct = Math.round((book.current_page / Math.max(1, book.total_pages)) * 100)
                return (
                  <div key={book.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {book.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateBookProgress(book.id, book.current_page + 10)}
                        className="font-mono-num shrink-0 cursor-pointer rounded-md bg-[var(--bg-surface-2)] px-1.5 py-0.5 text-[11px] text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                      >
                        +10p
                      </button>
                    </div>
                    <ProgressBar value={pct} tone="sage" />
                    <div className="font-mono-num flex justify-between text-[11px] text-[var(--text-muted)]">
                      <span>
                        {book.current_page} / {book.total_pages} 頁
                      </span>
                      <span>{pct}%</span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </section>
    </div>
  )
}
