import { CheckSquare, ExternalLink, Pencil, Plus, RotateCcw, Square, Trash2, Wrench } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import type { SportsLifeItem } from '../../types/lifeos'
import {
  Badge,
  Button,
  Card,
  CustomSelect,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  SubTabs,
} from '../ui/Primitives'

type LifeTab = 'transit' | 'scooter' | 'packing'

const PACK_OPTIONS = [
  { value: 'out', label: '出門清單' },
  { value: 'home', label: '返家打包清單' },
]

export function LifeModule() {
  const {
    data,
    addSportsLifeItem,
    updateSportsLifeItem,
    deleteSportsLifeItem,
    toggleSportsLifeDone,
    resetPackingList,
  } = useLifeOS()
  const [tab, setTab] = useState<LifeTab>('transit')

  // Transit form
  const [trTitle, setTrTitle] = useState('')
  const [trUrl, setTrUrl] = useState('')
  const [trNotes, setTrNotes] = useState('')

  // Scooter log form
  const [scTitle, setScTitle] = useState('')
  const [scMileage, setScMileage] = useState('')
  const [scNotes, setScNotes] = useState('')

  // Packing form
  const [packTitle, setPackTitle] = useState('')
  const [packBucket, setPackBucket] = useState<'out' | 'home'>('out')

  // Edit modal
  const [editing, setEditing] = useState<SportsLifeItem | null>(null)
  const [edTitle, setEdTitle] = useState('')
  const [edVal, setEdVal] = useState('')
  const [edNotes, setEdNotes] = useState('')

  const transitItems = data.sportsLife.filter((s) => s.domain === '交通時刻')
  const scooterItems = data.sportsLife.filter((s) => s.domain === '機車保養')
  const outPack = data.sportsLife.filter((s) => s.domain === '打包清單' && s.value_or_date === 'out')
  const homePack = data.sportsLife.filter((s) => s.domain === '打包清單' && s.value_or_date === 'home')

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

  const handleAddPacking = (e: React.FormEvent) => {
    e.preventDefault()
    if (!packTitle.trim()) return
    addSportsLifeItem({
      domain: '打包清單',
      title: packTitle.trim(),
      value_or_date: packBucket,
      status: 'todo',
      notes: packBucket === 'out' ? '日常出門' : '返家打包',
    })
    setPackTitle('')
  }

  return (
    <div>
      <PageHeader
        title="生活與交通"
        subtitle="常用火車／高鐵時刻速查、機車加油與保養里程紀錄、出門／返家打包清單"
      />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'transit', label: '交通時刻速查', count: transitItems.length },
          { id: 'scooter', label: '機車保養里程', count: scooterItems.length },
          { id: 'packing', label: '打包與日常備忘', count: outPack.length + homePack.length },
        ]}
      />

      {tab === 'transit' && (
        <div className="space-y-4">
          <Card>
            <h3 className="mb-3 text-sm font-semibold">新增常用交通時刻捷徑</h3>
            <form onSubmit={handleAddTransit} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input className="sm:col-span-4" placeholder="路線名稱（例：台鐵 台北 ⇄ 台中）" value={trTitle} onChange={(e) => setTrTitle(e.target.value)} required />
              <Input className="sm:col-span-4" type="url" placeholder="時刻查詢網址（https://…）" value={trUrl} onChange={(e) => setTrUrl(e.target.value)} required />
              <Input className="sm:col-span-2" placeholder="備註" value={trNotes} onChange={(e) => setTrNotes(e.target.value)} />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 新增
              </Button>
            </form>
          </Card>

          {transitItems.length === 0 ? (
            <EmptyState text="尚未新增交通時刻捷徑（可加入台鐵、高鐵或公車常用查詢網址）" />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {transitItems.map((item) => (
                <Card key={item.id} hover className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <Badge tone="slate">常用捷徑</Badge>
                      <div className="flex gap-0.5">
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
                    <h3 className="mt-2.5 text-base font-semibold">{item.title}</h3>
                    {item.notes && (
                      <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{item.notes}</p>
                    )}
                  </div>
                  <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                    <a
                      href={item.value_or_date}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
                    >
                      開啟即時時刻查詢 <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'scooter' && (
        <div className="space-y-4">
          <Card>
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
              <Wrench className="h-4 w-4 text-[var(--accent)]" />
              新增加油或保養紀錄
            </h3>
            <form onSubmit={handleAddScooter} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input
                className="sm:col-span-4"
                placeholder="項目（例：換機油、95 加油 4.5L）"
                value={scTitle}
                onChange={(e) => setScTitle(e.target.value)}
                required
              />
              <Input
                className="sm:col-span-3"
                placeholder="目前里程（例：14,800 km）"
                value={scMileage}
                onChange={(e) => setScMileage(e.target.value)}
              />
              <Input
                className="sm:col-span-3"
                placeholder="費用／油耗／下次提醒"
                value={scNotes}
                onChange={(e) => setScNotes(e.target.value)}
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 紀錄
              </Button>
            </form>
          </Card>

          {scooterItems.length === 0 ? (
            <EmptyState text="尚未新增機車加油或保養紀錄" />
          ) : (
            <div className="space-y-3">
              {scooterItems.map((item) => (
                <Card key={item.id} className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone={item.status === 'alert' ? 'amber' : 'sage'}>
                        {item.status === 'alert' ? '即將保養' : '已紀錄'}
                      </Badge>
                      <span className="text-sm font-semibold">{item.title}</span>
                    </div>
                    {item.notes && (
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">{item.notes}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-sm font-semibold text-[var(--accent)]">
                      {item.value_or_date}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(item)
                        setEdTitle(item.title)
                        setEdVal(item.value_or_date)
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
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'packing' && (
        <div className="space-y-4">
          <Card>
            <form onSubmit={handleAddPacking} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input
                className="sm:col-span-7"
                placeholder="新增檢查清單項目…"
                value={packTitle}
                onChange={(e) => setPackTitle(e.target.value)}
                required
              />
              <CustomSelect
                className="sm:col-span-3"
                value={packBucket}
                onChange={(v) => setPackBucket(v as 'out' | 'home')}
                options={PACK_OPTIONS}
              />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 加入
              </Button>
            </form>
          </Card>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(
              [
                ['out', '出門檢查清單', outPack],
                ['home', '返家打包清單', homePack],
              ] as const
            ).map(([bucket, heading, list]) => (
              <Card key={bucket}>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{heading}</h3>
                  {list.length > 0 && (
                    <button
                      type="button"
                      onClick={() => resetPackingList(bucket)}
                      className="flex cursor-pointer items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
                    >
                      <RotateCcw className="h-3 w-3" /> 全部取消勾選
                    </button>
                  )}
                </div>
                {list.length === 0 ? (
                  <EmptyState text="清單目前為空" />
                ) : (
                  <div className="space-y-2">
                    {list.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                      >
                        <button
                          type="button"
                          onClick={() => toggleSportsLifeDone(it.id)}
                          className="flex flex-1 cursor-pointer items-center gap-2.5 text-left"
                        >
                          {it.status === 'done' ? (
                            <CheckSquare className="h-4 w-4 shrink-0 text-[var(--sage)]" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                          )}
                          <span
                            className={it.status === 'done' ? 'text-[var(--text-muted)] line-through' : ''}
                          >
                            {it.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSportsLifeItem(it.id)}
                          className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                          aria-label="刪除項目"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      <Modal open={Boolean(editing)} title="編輯生活紀錄" onClose={() => setEditing(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editing) return
            updateSportsLifeItem(editing.id, {
              title: edTitle.trim(),
              value_or_date: edVal.trim(),
              notes: edNotes.trim(),
            })
            setEditing(null)
          }}
          className="space-y-3"
        >
          <Input placeholder="標題" value={edTitle} onChange={(e) => setEdTitle(e.target.value)} required />
          <Input placeholder="里程或網址" value={edVal} onChange={(e) => setEdVal(e.target.value)} />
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
