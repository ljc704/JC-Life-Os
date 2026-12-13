import { ExternalLink, Pencil, Plus, TrainFront, Trash2, Wrench } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { formatCurrencyTWD, getTodayISO } from '../../lib/utils'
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

type LifeTab = 'train' | 'scooter'

const TRAIN_TYPES = [
  { value: '自強3000', label: '自強3000' },
  { value: '自強號', label: '自強號' },
  { value: '區間快', label: '區間快' },
  { value: '區間車', label: '區間車' },
  { value: '普悠瑪/太魯閣', label: '普悠瑪/太魯閣' },
  { value: '高鐵', label: '高鐵' },
]

interface RideMeta {
  fare: number
  trainNo: string
  note: string
}

function parseRideMeta(raw: string): RideMeta {
  try {
    const p = JSON.parse(raw) as Partial<RideMeta>
    if (p && typeof p === 'object') {
      return {
        fare: Number(p.fare) || 0,
        trainNo: typeof p.trainNo === 'string' ? p.trainNo : '',
        note: typeof p.note === 'string' ? p.note : '',
      }
    }
  } catch {
    // fallback
  }
  return { fare: 0, trainNo: '', note: raw || '' }
}

export function LifeModule() {
  const {
    data,
    addSportsLifeItem,
    updateSportsLifeItem,
    deleteSportsLifeItem,
  } = useLifeOS()

  const [tab, setTab] = useState<LifeTab>('train')
  const today = getTodayISO()

  // Train ride log form
  const [rideDate, setRideDate] = useState(today)
  const [rideRoute, setRideRoute] = useState('')
  const [rideType, setRideType] = useState('自強3000')
  const [rideTrainNo, setRideTrainNo] = useState('')
  const [rideFare, setRideFare] = useState('')
  const [rideNote, setRideNote] = useState('')

  // Train timetable shortcut form
  const [trTitle, setTrTitle] = useState('')
  const [trUrl, setTrUrl] = useState('')
  const [trNotes, setTrNotes] = useState('')

  // Scooter log form
  const [scTitle, setScTitle] = useState('')
  const [scMileage, setScMileage] = useState('')
  const [scNotes, setScNotes] = useState('')

  // Edit modal (shortcuts & scooter)
  const [editing, setEditing] = useState<SportsLifeItem | null>(null)
  const [edTitle, setEdTitle] = useState('')
  const [edVal, setEdVal] = useState('')
  const [edNotes, setEdNotes] = useState('')

  const trainRides = useMemo(
    () =>
      data.sportsLife
        .filter((s) => s.domain === '火車搭車')
        .sort((a, b) => b.value_or_date.localeCompare(a.value_or_date))
        .map((s) => ({ ...s, meta: parseRideMeta(s.notes) })),
    [data.sportsLife]
  )
  const totalTrainFare = trainRides.reduce((sum, r) => sum + r.meta.fare, 0)

  const transitItems = data.sportsLife.filter((s) => s.domain === '交通時刻')
  const scooterItems = data.sportsLife.filter((s) => s.domain === '機車保養')

  const handleAddTrainRide = (e: React.FormEvent) => {
    e.preventDefault()
    if (!rideRoute.trim()) return
    addSportsLifeItem({
      domain: '火車搭車',
      title: rideRoute.trim(),
      value_or_date: rideDate || today,
      status: rideType,
      notes: JSON.stringify({
        fare: Number(rideFare) || 0,
        trainNo: rideTrainNo.trim(),
        note: rideNote.trim(),
      }),
    })
    setRideRoute('')
    setRideTrainNo('')
    setRideFare('')
    setRideNote('')
  }

  const handleAddTransit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!trTitle.trim()) return
    addSportsLifeItem({
      domain: '交通時刻',
      title: trTitle.trim(),
      value_or_date: trUrl.trim() || 'https://www.railway.gov.tw/',
      status: 'ok',
      notes: trNotes.trim(),
    })
    setTrTitle('')
    setTrUrl('')
    setTrNotes('')
  }

  const handleAddScooter = (e: React.FormEvent) => {
    e.preventDefault()
    if (!scTitle.trim()) return
    addSportsLifeItem({
      domain: '機車保養',
      title: scTitle.trim(),
      value_or_date: scMileage.trim(),
      status: 'done',
      notes: scNotes.trim(),
    })
    setScTitle('')
    setScMileage('')
    setScNotes('')
  }

  return (
    <div>
      <PageHeader title="生活與交通" />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'train', label: '火車', count: trainRides.length },
          { id: 'scooter', label: '機車', count: scooterItems.length },
        ]}
      />

      {tab === 'train' && (
        <div className="space-y-4">
          {/* Train Ride Summary */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Card>
              <div className="text-xs text-[var(--text-muted)]">累計搭車次數</div>
              <div className="font-mono-num mt-1 text-xl font-bold text-[var(--text-primary)]">
                {trainRides.length} 次
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">累計車資</div>
              <div className="font-mono-num mt-1 text-xl font-bold text-[var(--accent)]">
                {formatCurrencyTWD(totalTrainFare)}
              </div>
            </Card>
            <Card className="col-span-2 sm:col-span-1">
              <div className="text-xs text-[var(--text-muted)]">常用時刻捷徑</div>
              <div className="font-mono-num mt-1 text-xl font-bold text-[var(--slate)]">
                {transitItems.length} 條
              </div>
            </Card>
          </div>

          {/* Add Train Ride Log */}
          <Card>
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
              <TrainFront className="h-4 w-4 text-[var(--accent)]" />
              新增搭車紀錄
            </h3>
            <form onSubmit={handleAddTrainRide} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <DatePicker className="sm:col-span-2" value={rideDate} onChange={setRideDate} />
              <Input
                className="sm:col-span-3"
                placeholder="起訖站（例：台北 → 台中）"
                value={rideRoute}
                onChange={(e) => setRideRoute(e.target.value)}
                required
              />
              <CustomSelect
                className="sm:col-span-2"
                value={rideType}
                onChange={setRideType}
                options={TRAIN_TYPES}
              />
              <Input
                className="sm:col-span-1"
                placeholder="車次"
                value={rideTrainNo}
                onChange={(e) => setRideTrainNo(e.target.value)}
              />
              <Input
                className="sm:col-span-2"
                type="number"
                placeholder="票價 (TWD)"
                value={rideFare}
                onChange={(e) => setRideFare(e.target.value)}
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 紀錄
              </Button>
              <Input
                className="sm:col-span-12"
                placeholder="備註（選填，如：誤點 5 分、座位 3 車 12 號）"
                value={rideNote}
                onChange={(e) => setRideNote(e.target.value)}
              />
            </form>

            {trainRides.length === 0 ? (
              <div className="mt-4">
                <EmptyState text="尚無搭車紀錄" />
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] pt-1">
                {trainRides.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-xs text-[var(--text-muted)]">
                          {r.value_or_date}
                        </span>
                        <Badge tone="slate">
                          {r.status}
                          {r.meta.trainNo ? ` ${r.meta.trainNo}` : ''}
                        </Badge>
                        <span className="font-semibold text-[var(--text-primary)]">{r.title}</span>
                      </div>
                      {r.meta.note && (
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{r.meta.note}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {r.meta.fare > 0 && (
                        <span className="font-mono-num text-xs font-semibold text-[var(--accent)]">
                          {formatCurrencyTWD(r.meta.fare)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteSportsLifeItem(r.id)}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                        aria-label="刪除搭車紀錄"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Train Timetable Shortcuts */}
          <Card>
            <h3 className="mb-3 text-sm font-semibold">常用時刻速查捷徑</h3>
            <form onSubmit={handleAddTransit} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input className="sm:col-span-4" placeholder="路線名稱（例：台鐵 台北 ⇄ 台中）" value={trTitle} onChange={(e) => setTrTitle(e.target.value)} required />
              <Input className="sm:col-span-4" type="url" placeholder="查詢網址（https://…）" value={trUrl} onChange={(e) => setTrUrl(e.target.value)} required />
              <Input className="sm:col-span-2" placeholder="備註" value={trNotes} onChange={(e) => setTrNotes(e.target.value)} />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 新增
              </Button>
            </form>

            {transitItems.length > 0 && (
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                {transitItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{item.title}</div>
                      {item.notes && (
                        <div className="truncate text-xs text-[var(--text-muted)]">{item.notes}</div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <a
                        href={item.value_or_date}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent)]"
                      >
                        查詢 <ExternalLink className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(item)
                          setEdTitle(item.title)
                          setEdVal(item.value_or_date)
                          setEdNotes(item.notes)
                        }}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                        aria-label="編輯捷徑"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSportsLifeItem(item.id)}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                        aria-label="刪除捷徑"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'scooter' && (
        <div className="space-y-4">
          <Card>
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
              <Wrench className="h-4 w-4 text-[var(--accent)]" />
              新增機車加油／保養紀錄
            </h3>
            <form onSubmit={handleAddScooter} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input className="sm:col-span-4" placeholder="項目（例：換機油、加 95 無鉛）" value={scTitle} onChange={(e) => setScTitle(e.target.value)} required />
              <Input className="sm:col-span-3" placeholder="里程／日期（例：14,500 km）" value={scMileage} onChange={(e) => setScMileage(e.target.value)} />
              <Input className="sm:col-span-3" placeholder="費用或備註" value={scNotes} onChange={(e) => setScNotes(e.target.value)} />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 新增
              </Button>
            </form>
          </Card>

          {scooterItems.length === 0 ? (
            <EmptyState text="尚無保養紀錄" />
          ) : (
            <div className="space-y-2.5">
              {scooterItems.map((item) => (
                <Card key={item.id} className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge tone="sage">機車</Badge>
                      <span className="text-sm font-semibold">{item.title}</span>
                      {item.value_or_date && (
                        <span className="font-mono-num text-xs text-[var(--accent)]">
                          {item.value_or_date}
                        </span>
                      )}
                    </div>
                    {item.notes && (
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">{item.notes}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(item)
                        setEdTitle(item.title)
                        setEdVal(item.value_or_date)
                        setEdNotes(item.notes)
                      }}
                      className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                      aria-label="編輯保養"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSportsLifeItem(item.id)}
                      className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                      aria-label="刪除保養"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={Boolean(editing)} title="編輯紀錄" onClose={() => setEditing(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editing || !edTitle.trim()) return
            updateSportsLifeItem(editing.id, {
              title: edTitle.trim(),
              value_or_date: edVal.trim(),
              notes: edNotes.trim(),
            })
            setEditing(null)
          }}
          className="space-y-3"
        >
          <Input value={edTitle} onChange={(e) => setEdTitle(e.target.value)} required />
          <Input value={edVal} onChange={(e) => setEdVal(e.target.value)} placeholder="網址或里程" />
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
