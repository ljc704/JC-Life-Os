import { Flame } from 'lucide-react'
import { useMemo } from 'react'
import { addDaysISO, cn, getTodayISO } from '../../lib/utils'
import type { HabitItem, HabitLogItem } from '../../types/lifeos'

const LEVEL_COLORS = [
  'bg-[var(--bg-surface-2)]', // 0
  'bg-[var(--sage)]/25', // 1
  'bg-[var(--sage)]/48', // 2
  'bg-[var(--sage)]/72', // 3
  'bg-[var(--sage)]', // 4
]

export function calcHabitStreak(habitId: string, logs: HabitLogItem[], todayISO = getTodayISO()): number {
  const doneSet = new Set(
    logs.filter((l) => l.habit_id === habitId && l.done).map((l) => l.date)
  )
  let streak = 0
  let cursor = doneSet.has(todayISO) ? todayISO : addDaysISO(todayISO, -1)
  while (doneSet.has(cursor)) {
    streak += 1
    cursor = addDaysISO(cursor, -1)
  }
  return streak
}

export function HabitHeatmap({
  habits,
  logs,
  selectedHabitId = 'ALL',
  selectedDate,
  onSelectDate,
  weeks = 52,
}: {
  habits: HabitItem[]
  logs: HabitLogItem[]
  selectedHabitId?: string
  selectedDate: string
  onSelectDate: (iso: string) => void
  weeks?: number
}) {
  const today = getTodayISO()

  const activeHabits = useMemo(
    () =>
      selectedHabitId === 'ALL'
        ? habits.filter((h) => h.active)
        : habits.filter((h) => h.id === selectedHabitId),
    [habits, selectedHabitId]
  )

  const activeIds = useMemo(() => new Set(activeHabits.map((h) => h.id)), [activeHabits])

  // Build date -> completed count map
  const countByDate = useMemo(() => {
    const map = new Map<string, number>()
    logs.forEach((l) => {
      if (!l.done) return
      if (activeIds.size > 0 && !activeIds.has(l.habit_id)) return
      map.set(l.date, (map.get(l.date) || 0) + 1)
    })
    return map
  }, [logs, activeIds])

  // Build 52 weeks x 7 days (Mon..Sun) ending at the Sunday of today's week
  const { gridWeeks, monthMarkers, totalCheckins, activeDays, bestStreak } = useMemo(() => {
    const [ty, tm, td] = today.split('-').map(Number)
    const todayDate = new Date(ty, tm - 1, td)
    const jsDay = todayDate.getDay() // 0=Sun..6=Sat
    const daysSinceMon = (jsDay + 6) % 7
    const thisWeekMon = addDaysISO(today, -daysSinceMon)
    const startMon = addDaysISO(thisWeekMon, -(weeks - 1) * 7)

    const cols: { iso: string; count: number; level: number; isFuture: boolean }[][] = []
    const months: { colIndex: number; label: string }[] = []
    let lastMonth = ''
    let total = 0
    let activeDayCount = 0
    let longest = 0
    let running = 0

    const denom = Math.max(1, activeHabits.length)

    for (let w = 0; w < weeks; w++) {
      const col: { iso: string; count: number; level: number; isFuture: boolean }[] = []
      for (let d = 0; d < 7; d++) {
        const iso = addDaysISO(startMon, w * 7 + d)
        const isFuture = iso > today
        const count = isFuture ? 0 : countByDate.get(iso) || 0
        if (!isFuture && count > 0) {
          total += count
          activeDayCount += 1
          running += 1
          if (running > longest) longest = running
        } else if (!isFuture) {
          running = 0
        }

        let level = 0
        if (count > 0) {
          const ratio = count / denom
          if (ratio >= 0.85) level = 4
          else if (ratio >= 0.55) level = 3
          else if (ratio >= 0.3) level = 2
          else level = 1
        }

        if (d === 0) {
          const mKey = iso.slice(0, 7)
          if (mKey !== lastMonth) {
            months.push({ colIndex: w, label: `${Number(iso.slice(5, 7))}月` })
            lastMonth = mKey
          }
        }
        col.push({ iso, count, level, isFuture })
      }
      cols.push(col)
    }

    return {
      gridWeeks: cols,
      monthMarkers: months,
      totalCheckins: total,
      activeDays: activeDayCount,
      bestStreak: longest,
    }
  }, [today, weeks, countByDate, activeHabits.length])

  const selectedCount = countByDate.get(selectedDate) || 0

  return (
    <div className="space-y-3">
      {/* Summary Metrics Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-[var(--text-secondary)]">
          <span>
            近一年累計 <strong className="font-mono-num text-[var(--text-primary)]">{totalCheckins}</strong> 次打卡
          </span>
          <span>
            有打卡天數 <strong className="font-mono-num text-[var(--text-primary)]">{activeDays}</strong> 天
          </span>
          <span className="inline-flex items-center gap-1">
            <Flame className="h-3.5 w-3.5 text-[var(--accent)]" />
            最長連續 <strong className="font-mono-num text-[var(--accent)]">{bestStreak}</strong> 天
          </span>
        </div>

        {/* Intensity Legend */}
        <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
          <span>少</span>
          {LEVEL_COLORS.map((cls, i) => (
            <span key={i} className={cn('h-2.5 w-2.5 rounded-[3px]', cls)} />
          ))}
          <span>多</span>
        </div>
      </div>

      {/* Scrollable 52-week Contribution Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-block min-w-max">
          {/* Month labels */}
          <div className="mb-1 flex pl-7 text-[10px] text-[var(--text-muted)]">
            {gridWeeks.map((_, wIdx) => {
              const marker = monthMarkers.find((m) => m.colIndex === wIdx)
              return (
                <div key={wIdx} className="w-[15px] shrink-0 text-left">
                  {marker ? marker.label : ''}
                </div>
              )
            })}
          </div>

          <div className="flex gap-1.5">
            {/* Weekday axis */}
            <div className="grid grid-rows-7 gap-[3px] pr-1 text-[10px] leading-[12px] text-[var(--text-muted)]">
              <span>一</span>
              <span />
              <span>三</span>
              <span />
              <span>五</span>
              <span />
              <span>日</span>
            </div>

            {/* Week columns */}
            <div className="flex gap-[3px]">
              {gridWeeks.map((col, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                  {col.map((cell) => {
                    if (cell.isFuture) {
                      return <div key={cell.iso} className="h-[12px] w-[12px]" />
                    }
                    const isSelected = cell.iso === selectedDate
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => onSelectDate(cell.iso)}
                        title={`${cell.iso}：完成 ${cell.count} / ${activeHabits.length} 項習慣`}
                        className={cn(
                          'h-[12px] w-[12px] cursor-pointer rounded-[3px] transition-transform hover:scale-115',
                          LEVEL_COLORS[cell.level],
                          isSelected && 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)]'
                        )}
                        aria-label={`${cell.iso} 完成 ${cell.count} 項`}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Selected Day Caption */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-secondary)]">
        <span>
          已選日期：<strong className="font-mono-num text-[var(--text-primary)]">{selectedDate}</strong>
          {selectedDate === today ? '（今天）' : ''}
        </span>
        <span className="font-mono-num">
          完成 {selectedCount} / {activeHabits.length} 項微習慣
        </span>
      </div>
    </div>
  )
}
