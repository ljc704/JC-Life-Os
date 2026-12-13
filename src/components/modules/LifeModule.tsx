import { CheckSquare, ExternalLink, Plus, RotateCcw, Square, Wrench } from 'lucide-react'
import { useState } from 'react'
import { useLifeOS } from '../../context/LifeOSContext'
import { Badge, Button, Card, Input, PageHeader, Select, SubTabs } from '../ui/Primitives'

type LifeTab = 'transit' | 'scooter' | 'packing'

export function LifeModule() {
  const { data, addSportsLifeItem, toggleSportsLifeDone, resetPackingList } = useLifeOS()
  const [tab, setTab] = useState<LifeTab>('transit')

  // Scooter log form
  const [scTitle, setScTitle] = useState('')
  const [scMileage, setScMileage] = useState('14,750 km')
  const [scNotes, setScNotes] = useState('')

  // Packing form
  const [packTitle, setPackTitle] = useState('')
  const [packBucket, setPackBucket] = useState<'out' | 'home'>('out')

  const transitItems = data.sportsLife.filter((s) => s.domain === '交通時刻')
  const scooterItems = data.sportsLife.filter((s) => s.domain === '機車保養')
  const outPack = data.sportsLife.filter((s) => s.domain === '打包清單' && s.value_or_date === 'out')
  const homePack = data.sportsLife.filter((s) => s.domain === '打包清單' && s.value_or_date === 'home')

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
          { id: 'transit', label: '交通時刻速查' },
          { id: 'scooter', label: '機車保養里程', count: scooterItems.length },
          { id: 'packing', label: '打包與日常備忘', count: outPack.length + homePack.length },
        ]}
      />

      {tab === 'transit' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {transitItems.map((item) => (
            <Card key={item.id} hover className="flex flex-col justify-between">
              <div>
                <Badge tone="slate">常用捷徑</Badge>
                <h3 className="mt-2.5 text-base font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{item.notes}</p>
              </div>
              <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                <a
                  href={item.value_or_date}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
                >
                  開啟即時時刻查詢 <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </Card>
          ))}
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

          <div className="space-y-3">
            {scooterItems.map((item) => (
              <Card key={item.id} className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone={item.status === 'alert' ? 'amber' : 'sage'}>
                      {item.status === 'alert' ? '即將保養' : '已完成'}
                    </Badge>
                    <span className="text-sm font-semibold">{item.title}</span>
                  </div>
                  {item.notes && (
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{item.notes}</p>
                  )}
                </div>
                <span className="font-mono-num text-sm font-semibold text-[var(--accent)]">
                  {item.value_or_date}
                </span>
              </Card>
            ))}
          </div>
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
              <Select
                className="sm:col-span-3"
                value={packBucket}
                onChange={(e) => setPackBucket(e.target.value as 'out' | 'home')}
              >
                <option value="out">出門清單</option>
                <option value="home">返家打包清單</option>
              </Select>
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
                  <button
                    type="button"
                    onClick={() => resetPackingList(bucket)}
                    className="flex cursor-pointer items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
                  >
                    <RotateCcw className="h-3 w-3" /> 全部取消勾選
                  </button>
                </div>
                <div className="space-y-2">
                  {list.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => toggleSportsLifeDone(it.id)}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-left text-sm"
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
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
