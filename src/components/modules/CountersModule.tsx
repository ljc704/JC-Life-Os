import { Pencil, Pin, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { addDaysISO, cn, diffDays, getTodayISO } from '../../lib/utils'
import type { CounterItem } from '../../types/lifeos'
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

type CounterTab = 'countdown' | 'countup' | 'quit'

export function CountersModule() {
  const {
    data,
    addCounter,
    updateCounter,
    deleteCounter,
    toggleCounterPin,
    resetCounterDate,
  } = useLifeOS()
  const [tab, setTab] = useState<CounterTab>('countdown')
  const today = getTodayISO()

  const [title, setTitle] = useState('')
  const [date, setDate] = useState(addDaysISO(today, 14))
  const [notes, setNotes] = useState('')

  const [editing, setEditing] = useState<CounterItem | null>(null)
  const [edTitle, setEdTitle] = useState('')
  const [edDate, setEdDate] = useState('')
  const [edNotes, setEdNotes] = useState('')

  const items = data.counters.filter((c) => c.type === tab)

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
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
        subtitle="支援置頂至今日總覽與自動計算天數：期限倒數、正向累積與戒除計時器"
      />

      <SubTabs
        active={tab}
        onChange={(next) => {
          setTab(next)
          setDate(next === 'countdown' ? addDaysISO(today, 14) : today)
        }}
        tabs={[
          { id: 'countdown', label: '重要期限倒數', count: data.counters.filter((c) => c.type === 'countdown').length },
          { id: 'countup', label: '正向累積日', count: data.counters.filter((c) => c.type === 'countup').length },
          { id: 'quit', label: '戒除計時器', count: data.counters.filter((c) => c.type === 'quit').length },
        ]}
      />

      <Card className="mb-5">
        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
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
