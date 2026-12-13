import { AlertTriangle, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { diffDays, getTodayISO } from '../../lib/utils'
import type { SportsLifeItem } from '../../types/lifeos'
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

type VolleyTab = '排球練球' | '排球心得' | '身體狀態'

const SESSION_TYPE_OPTIONS = [
  { value: 'todo', label: '即將練球／比賽' },
  { value: 'done', label: '已完成紀錄' },
]

const BODY_STATUS_OPTIONS = [
  { value: 'alert', label: '痠痛／疲勞注意' },
  { value: 'ok', label: '狀態良好' },
]

export function SportsModule() {
  const {
    data,
    addSportsLifeItem,
    updateSportsLifeItem,
    deleteSportsLifeItem,
    toggleSportsLifeDone,
  } = useLifeOS()

  const [tab, setTab] = useState<VolleyTab>('排球練球')
  const today = getTodayISO()

  const [title, setTitle] = useState('')
  const [valDate, setValDate] = useState(today)
  const [status, setStatus] = useState('done')
  const [notes, setNotes] = useState('')

  const [editing, setEditing] = useState<SportsLifeItem | null>(null)
  const [edTitle, setEdTitle] = useState('')
  const [edDate, setEdDate] = useState('')
  const [edNotes, setEdNotes] = useState('')

  const matchTab = (item: SportsLifeItem, target: VolleyTab) => {
    if (target === '排球練球') return item.domain === '排球練球' || item.domain === '練球賽程'
    return item.domain === target
  }

  const items = data.sportsLife
    .filter((s) => matchTab(s, tab))
    .sort((a, b) => b.value_or_date.localeCompare(a.value_or_date))
  const alerts = data.sportsLife.filter((s) => s.domain === '身體狀態' && s.status === 'alert')

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    addSportsLifeItem({
      domain: tab,
      title: title.trim(),
      value_or_date: valDate.trim() || today,
      status: tab === '身體狀態' ? status : tab === '排球練球' ? status : 'done',
      notes: notes.trim(),
    })
    setTitle('')
    setNotes('')
  }

  return (
    <div>
      <PageHeader title="排球紀錄" />

      {alerts.length > 0 && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--amber)]/35 bg-[var(--amber-soft)] px-4 py-3 text-sm text-[var(--amber)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <span className="font-semibold">身體提醒：</span>
            {alerts.map((a) => `${a.title}${a.notes ? `（${a.notes}）` : ''}`).join('；')}
          </div>
        </div>
      )}

      <SubTabs
        active={tab}
        onChange={(next) => {
          setTab(next)
          setStatus(next === '身體狀態' ? 'alert' : 'done')
        }}
        tabs={[
          {
            id: '排球練球',
            label: '練球與比賽',
            count: data.sportsLife.filter((s) => matchTab(s, '排球練球')).length,
          },
          {
            id: '排球心得',
            label: '技術與心得',
            count: data.sportsLife.filter((s) => s.domain === '排球心得').length,
          },
          {
            id: '身體狀態',
            label: '身體與裝備',
            count: data.sportsLife.filter((s) => s.domain === '身體狀態').length,
          },
        ]}
      />

      <Card className="mb-5">
        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <Input
            className="sm:col-span-4"
            placeholder={
              tab === '排球練球'
                ? '例：系隊團練、友誼賽 vs 資工 2:1'
                : tab === '排球心得'
                  ? '例：接發球重心、舉球節奏、攔網時機'
                  : '例：右肩微痠、護膝／排球鞋狀態'
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <DatePicker className="sm:col-span-2" value={valDate} onChange={setValDate} />
          {tab !== '排球心得' && (
            <CustomSelect
              className="sm:col-span-2"
              value={status}
              onChange={setStatus}
              options={tab === '身體狀態' ? BODY_STATUS_OPTIONS : SESSION_TYPE_OPTIONS}
            />
          )}
          <Input
            className={tab === '排球心得' ? 'sm:col-span-4' : 'sm:col-span-2'}
            placeholder="比數／重點備註"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <Button type="submit" variant="primary" className="sm:col-span-2">
            <Plus className="h-4 w-4" /> 新增
          </Button>
        </form>
      </Card>

      {items.length === 0 ? (
        <EmptyState text="尚無排球紀錄" />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isFuture = item.value_or_date.match(/^\d{4}-\d{2}-\d{2}$/)
              ? diffDays(today, item.value_or_date)
              : null
            return (
              <Card key={item.id} className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      tone={
                        item.status === 'alert'
                          ? 'rust'
                          : item.status === 'done' || item.status === 'ok'
                            ? 'sage'
                            : 'accent'
                      }
                    >
                      {item.status === 'alert'
                        ? '注意'
                        : item.status === 'ok'
                          ? '良好'
                          : item.status === 'done'
                            ? '已紀錄'
                            : '待進行'}
                    </Badge>
                    <span className="text-sm font-semibold">{item.title}</span>
                  </div>
                  {item.notes && (
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{item.notes}</p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono-num text-xs text-[var(--text-muted)]">
                    {item.value_or_date}
                  </span>
                  {isFuture !== null && isFuture > 0 && item.status === 'todo' && (
                    <Badge tone="amber">剩 {isFuture} 天</Badge>
                  )}
                  {tab === '排球練球' && (
                    <button
                      type="button"
                      onClick={() => toggleSportsLifeDone(item.id)}
                      className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--sage)]"
                      aria-label="切換完成狀態"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(item)
                      setEdTitle(item.title)
                      setEdDate(item.value_or_date)
                      setEdNotes(item.notes)
                    }}
                    className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                    aria-label="編輯紀錄"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSportsLifeItem(item.id)}
                    className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                    aria-label="刪除紀錄"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={Boolean(editing)} title="編輯排球紀錄" onClose={() => setEditing(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editing || !edTitle.trim()) return
            updateSportsLifeItem(editing.id, {
              title: edTitle.trim(),
              value_or_date: edDate.trim(),
              notes: edNotes.trim(),
            })
            setEditing(null)
          }}
          className="space-y-3"
        >
          <Input value={edTitle} onChange={(e) => setEdTitle(e.target.value)} required />
          <DatePicker value={edDate} onChange={setEdDate} />
          <Input value={edNotes} onChange={(e) => setEdNotes(e.target.value)} placeholder="備註" />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditing(null)}>
              取消
            </Button>
            <Button type="submit" variant="primary">
              儲存
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
