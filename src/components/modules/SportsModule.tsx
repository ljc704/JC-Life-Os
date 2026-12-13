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

type SportsTab = '練球賽程' | '體能跑步' | '身體狀態'

const BODY_STATUS_OPTIONS = [
  { value: 'alert', label: '痠痛／疲勞警示' },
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
  const [tab, setTab] = useState<SportsTab>('練球賽程')
  const today = getTodayISO()

  const [title, setTitle] = useState('')
  const [valDate, setValDate] = useState(today)
  const [status, setStatus] = useState('todo')
  const [notes, setNotes] = useState('')

  const [editing, setEditing] = useState<SportsLifeItem | null>(null)
  const [edTitle, setEdTitle] = useState('')
  const [edDate, setEdDate] = useState('')
  const [edNotes, setEdNotes] = useState('')

  const items = data.sportsLife.filter((s) => s.domain === tab)
  const alerts = data.sportsLife.filter((s) => s.domain === '身體狀態' && s.status === 'alert')

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    addSportsLifeItem({
      domain: tab,
      title: title.trim(),
      value_or_date: valDate.trim() || today,
      status: tab === '身體狀態' ? status : tab === '練球賽程' ? 'todo' : 'done',
      notes: notes.trim(),
    })
    setTitle('')
    setNotes('')
  }

  return (
    <div>
      <PageHeader
        title="運動與訓練"
        subtitle="球隊訓練與比賽倒數、體能與跑步里程紀錄、身體疲勞與痠痛警示備忘"
      />

      {alerts.length > 0 && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--amber)]/35 bg-[var(--amber-soft)] px-4 py-3 text-sm text-[var(--amber)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <span className="font-semibold">身體警示提醒：</span>
            {alerts.map((a) => `${a.title}${a.notes ? `（${a.notes}）` : ''}`).join('；')}
          </div>
        </div>
      )}

      <SubTabs
        active={tab}
        onChange={(next) => {
          setTab(next)
          setStatus(next === '身體狀態' ? 'alert' : 'todo')
        }}
        tabs={[
          { id: '練球賽程', label: '練球與賽程紀錄', count: data.sportsLife.filter((s) => s.domain === '練球賽程').length },
          { id: '體能跑步', label: '體能與跑步數據', count: data.sportsLife.filter((s) => s.domain === '體能跑步').length },
          { id: '身體狀態', label: '身體狀態警示', count: data.sportsLife.filter((s) => s.domain === '身體狀態').length },
        ]}
      />

      <Card className="mb-5">
        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <Input
            className="sm:col-span-4"
            placeholder={
              tab === '練球賽程'
                ? '賽程或訓練主題…'
                : tab === '體能跑步'
                  ? '例：操場慢跑 6.0 km（34 分鐘）'
                  : '例：左膝微痠、睡眠 7 小時'
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <DatePicker className="sm:col-span-2" value={valDate} onChange={setValDate} />
          {tab === '身體狀態' && (
            <CustomSelect
              className="sm:col-span-2"
              value={status}
              onChange={setStatus}
              options={BODY_STATUS_OPTIONS}
            />
          )}
          <Input
            className={tab === '身體狀態' ? 'sm:col-span-2' : 'sm:col-span-4'}
            placeholder="備註或調整建議"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <Button type="submit" variant="primary" className="sm:col-span-2">
            <Plus className="h-4 w-4" /> 新增
          </Button>
        </form>
      </Card>

      {items.length === 0 ? (
        <EmptyState text="尚未建立訓練紀錄" />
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
                        ? '注意警示'
                        : item.status === 'ok'
                          ? '狀態佳'
                          : item.status === 'done'
                            ? '已完成'
                            : '即將到來'}
                    </Badge>
                    <span className="text-sm font-semibold">{item.title}</span>
                  </div>
                  {item.notes && (
                    <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{item.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="font-mono-num text-xs font-semibold text-[var(--accent)]">
                    {isFuture !== null && isFuture > 0 ? `倒數 ${isFuture} 天` : item.value_or_date}
                  </div>
                  {tab === '練球賽程' && (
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
                    aria-label="編輯"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSportsLifeItem(item.id)}
                    className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                    aria-label="刪除"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={Boolean(editing)} title="編輯運動紀錄" onClose={() => setEditing(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editing) return
            updateSportsLifeItem(editing.id, {
              title: edTitle.trim(),
              value_or_date: edDate,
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
