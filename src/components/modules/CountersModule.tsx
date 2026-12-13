import { Check, Flame, Pencil, Pin, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { addDaysISO, cn, diffDays, getTodayISO } from '../../lib/utils'
import type { CounterItem, HabitItem } from '../../types/lifeos'
import { calcHabitStreak, HabitHeatmap } from '../ui/HabitHeatmap'
import {
  Badge,
  Button,
  Card,
  DatePicker,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  SubTabs,
} from '../ui/Primitives'

type CounterTab = 'habits' | 'countdown' | 'countup' | 'quit'

export function CountersModule() {
  const {
    data,
    addCounter,
    updateCounter,
    deleteCounter,
    toggleCounterPin,
    resetCounterDate,
    addHabit,
    updateHabit,
    deleteHabit,
    toggleHabitLog,
  } = useLifeOS()

  const [tab, setTab] = useState<CounterTab>('habits')
  const today = getTodayISO()

  // Habit heatmap state
  const [selectedHabitFilter, setSelectedHabitFilter] = useState<string>('ALL')
  const [selectedHeatmapDate, setSelectedHeatmapDate] = useState<string>(today)
  const [hTitle, setHTitle] = useState('')
  const [hCategory, setHCategory] = useState('')

  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null)
  const [ehTitle, setEhTitle] = useState('')
  const [ehCategory, setEhCategory] = useState('')

  // Counter form state
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(addDaysISO(today, 14))
  const [notes, setNotes] = useState('')

  const [editing, setEditing] = useState<CounterItem | null>(null)
  const [edTitle, setEdTitle] = useState('')
  const [edDate, setEdDate] = useState('')
  const [edNotes, setEdNotes] = useState('')

  const items = data.counters.filter((c) => c.type === tab)
  const activeHabits = data.habits.filter((h) => h.active)
  const selectedDayDoneSet = new Set(
    data.habitLogs.filter((l) => l.date === selectedHeatmapDate && l.done).map((l) => l.habit_id)
  )

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!hTitle.trim()) return
    addHabit(hTitle.trim(), hCategory.trim() || '日常')
    setHTitle('')
    setHCategory('')
  }

  const handleAddCounter = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || tab === 'habits') return
    addCounter({
      type: tab,
      title: title.trim(),
      target_date: date || today,
      pinned: false,
      notes: notes.trim(),
    })
    setTitle('')
    setNotes('')
  }

  const getDaysDisplay = (item: CounterItem) => {
    if (item.type === 'countdown') {
      const d = diffDays(today, item.target_date)
      return d >= 0 ? `剩 ${d} 天` : `已過 ${Math.abs(d)} 天`
    }
    const elapsed = Math.max(0, diffDays(item.target_date, today))
    return item.type === 'quit' ? `已堅持 ${elapsed} 天` : `已累積 ${elapsed} 天`
  }

  return (
    <div>
      <PageHeader
        title="倒數與累積"
        subtitle="每日微習慣年度熱力圖、置頂期限倒數、正向累積日與戒除計時器"
      />

      <SubTabs
        active={tab}
        onChange={(next) => {
          setTab(next)
          if (next !== 'habits') {
            setDate(next === 'countdown' ? addDaysISO(today, 14) : today)
          }
        }}
        tabs={[
          { id: 'habits', label: '微習慣熱力圖', count: activeHabits.length },
          { id: 'countdown', label: '重要期限倒數', count: data.counters.filter((c) => c.type === 'countdown').length },
          { id: 'countup', label: '正向累積日', count: data.counters.filter((c) => c.type === 'countup').length },
          { id: 'quit', label: '戒除計時器', count: data.counters.filter((c) => c.type === 'quit').length },
        ]}
      />

      {tab === 'habits' && (
        <div className="space-y-4">
          {/* Add Habit Bar */}
          <Card>
            <form onSubmit={handleAddHabit} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input
                className="sm:col-span-6"
                placeholder="新增每日微習慣（例：讀書 2 小時、寫量化程式、早睡、伸展）"
                value={hTitle}
                onChange={(e) => setHTitle(e.target.value)}
                required
              />
              <Input
                className="sm:col-span-4"
                placeholder="分類（例：學習、健康、財務）"
                value={hCategory}
                onChange={(e) => setHCategory(e.target.value)}
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 新增習慣
              </Button>
            </form>
          </Card>

          {/* 52-Week GitHub-Style Annual Heatmap */}
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[var(--sage)]" />
                <h2 className="text-sm font-semibold">年度打卡熱力圖（52 週）</h2>
              </div>

              {activeHabits.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedHabitFilter('ALL')}
                    className={cn(
                      'cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium',
                      selectedHabitFilter === 'ALL'
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                    )}
                  >
                    全部總覽
                  </button>
                  {activeHabits.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setSelectedHabitFilter(h.id)}
                      className={cn(
                        'cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium',
                        selectedHabitFilter === h.id
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                          : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                      )}
                    >
                      {h.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <HabitHeatmap
              habits={data.habits}
              logs={data.habitLogs}
              selectedHabitId={selectedHabitFilter}
              selectedDate={selectedHeatmapDate}
              onSelectDate={setSelectedHeatmapDate}
            />
          </Card>

          {/* Interactive Check-in / Retroactive Check-in for Selected Date */}
          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">
                  {selectedHeatmapDate === today
                    ? '今日習慣打卡清單'
                    : `${selectedHeatmapDate} 補打卡／紀錄檢視`}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  點擊上方熱力圖任一方格，即可檢視或補勾該日打卡狀態
                </p>
              </div>
              {selectedHeatmapDate !== today && (
                <Button size="sm" onClick={() => setSelectedHeatmapDate(today)}>
                  回到今天
                </Button>
              )}
            </div>

            {activeHabits.length === 0 ? (
              <EmptyState text="尚未建立每日微習慣，請先在上方新增 3～6 個想長期累積的小習慣" />
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {activeHabits.map((hb) => {
                  const done = selectedDayDoneSet.has(hb.id)
                  const streak = calcHabitStreak(hb.id, data.habitLogs, today)
                  const totalDays = data.habitLogs.filter((l) => l.habit_id === hb.id && l.done).length
                  return (
                    <div
                      key={hb.id}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors',
                        done
                          ? 'border-[var(--sage)]/45 bg-[var(--sage-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => toggleHabitLog(hb.id, selectedHeatmapDate)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                      >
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
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{hb.title}</div>
                          <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                            {hb.category} · 目前連續 {streak} 天 · 累計 {totalDays} 天
                          </div>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingHabit(hb)
                            setEhTitle(hb.title)
                            setEhCategory(hb.category)
                          }}
                          className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                          aria-label="編輯習慣"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedHabitFilter === hb.id) setSelectedHabitFilter('ALL')
                            deleteHabit(hb.id)
                          }}
                          className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                          aria-label="刪除習慣"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab !== 'habits' && (
        <>
          <Card className="mb-5">
            <form onSubmit={handleAddCounter} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input
                className="sm:col-span-5"
                placeholder={
                  tab === 'countdown'
                    ? '倒數事件（例：期末考、證照考試）'
                    : tab === 'countup'
                      ? '正向習慣（例：連續運動日）'
                      : '想戒除的壞習慣…'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <DatePicker className="sm:col-span-2" value={date} onChange={setDate} />
              <Input
                className="sm:col-span-3"
                placeholder="備註或自我提醒"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 新增
              </Button>
            </form>
          </Card>

          {items.length === 0 ? (
            <EmptyState text="尚未建立此類計數器" />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <Card key={item.id} className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Badge
                        tone={
                          item.type === 'countdown'
                            ? 'rust'
                            : item.type === 'countup'
                              ? 'sage'
                              : 'amber'
                        }
                      >
                        {item.type === 'countdown' ? '目標日' : '起始日'} {item.target_date}
                      </Badge>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => toggleCounterPin(item.id)}
                          title={item.pinned ? '取消首頁置頂' : '置頂到今日總覽'}
                          className={cn(
                            'cursor-pointer rounded-lg p-1.5 transition-colors',
                            item.pinned
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)]'
                          )}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(item)
                            setEdTitle(item.title)
                            setEdDate(item.target_date)
                            setEdNotes(item.notes)
                          }}
                          className="cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--accent)]"
                          aria-label="編輯計數器"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCounter(item.id)}
                          className="cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--rust)]"
                          aria-label="刪除計數器"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <h3 className="mt-3 text-base font-semibold">{item.title}</h3>
                    <div className="font-mono-num mt-2 text-2xl font-bold text-[var(--accent)]">
                      {getDaysDisplay(item)}
                    </div>
                    {item.notes && (
                      <p className="mt-2 text-xs text-[var(--text-secondary)]">{item.notes}</p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
                    <span className="text-[var(--text-muted)]">
                      {item.pinned ? '已置頂於今日總覽' : '未置頂'}
                    </span>
                    {item.type === 'quit' && (
                      <button
                        type="button"
                        onClick={() => resetCounterDate(item.id)}
                        className="flex cursor-pointer items-center gap-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                      >
                        <RotateCcw className="h-3 w-3" /> 重新計時
                      </button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* Edit Habit Modal */}
      <Modal open={Boolean(editingHabit)} title="編輯每日微習慣" onClose={() => setEditingHabit(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editingHabit) return
            updateHabit(editingHabit.id, {
              title: ehTitle.trim(),
              category: ehCategory.trim() || '日常',
            })
            setEditingHabit(null)
          }}
          className="space-y-3"
        >
          <Input placeholder="習慣名稱" value={ehTitle} onChange={(e) => setEhTitle(e.target.value)} required />
          <Input placeholder="分類" value={ehCategory} onChange={(e) => setEhCategory(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditingHabit(null)}>取消</Button>
            <Button type="submit" variant="primary">儲存</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Counter Modal */}
      <Modal open={Boolean(editing)} title="編輯計數器" onClose={() => setEditing(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editing) return
            updateCounter(editing.id, {
              title: edTitle.trim(),
              target_date: edDate,
              notes: edNotes.trim(),
            })
            setEditing(null)
          }}
          className="space-y-3"
        >
          <Input value={edTitle} onChange={(e) => setEdTitle(e.target.value)} required />
          <DatePicker value={edDate} onChange={setEdDate} />
          <Input placeholder="備註" value={edNotes} onChange={(e) => setEdNotes(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditing(null)}>取消</Button>
            <Button type="submit" variant="primary">儲存</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
