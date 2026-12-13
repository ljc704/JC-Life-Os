import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useLifeOS } from '../../context/LifeOSContext'
import { formatCurrencyTWD, getTodayISO } from '../../lib/utils'
import type { WatchlistItem } from '../../types/lifeos'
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

type FinanceTab = 'networth' | 'watchlist' | 'dividends'

const MARKET_OPTIONS = [
  { value: 'TW', label: '台股 TW' },
  { value: 'US', label: '美股 US' },
]

export function FinanceModule() {
  const {
    data,
    addNetWorthRow,
    deleteNetWorthRow,
    addWatchlistItem,
    updateWatchlistItem,
    deleteWatchlistItem,
    addDividend,
    deleteDividend,
  } = useLifeOS()

  const [tab, setTab] = useState<FinanceTab>('networth')
  const today = getTodayISO()

  // Net worth input
  const [month, setMonth] = useState(today.slice(0, 7))
  const [cash, setCash] = useState('')
  const [twStock, setTwStock] = useState('')
  const [usStock, setUsStock] = useState('')
  const [nwNotes, setNwNotes] = useState('')

  // Watchlist input & edit
  const [ticker, setTicker] = useState('')
  const [market, setMarket] = useState<'TW' | 'US'>('TW')
  const [name, setName] = useState('')
  const [targetPrice, setTargetPrice] = useState('')
  const [thesis, setThesis] = useState('')

  const [editWatch, setEditWatch] = useState<WatchlistItem | null>(null)
  const [ewMarket, setEwMarket] = useState<'TW' | 'US'>('TW')
  const [ewTicker, setEwTicker] = useState('')
  const [ewName, setEwName] = useState('')
  const [ewTarget, setEwTarget] = useState('')
  const [ewThesis, setEwThesis] = useState('')

  // Dividend input
  const [divDate, setDivDate] = useState(today)
  const [divMarket, setDivMarket] = useState<'TW' | 'US'>('TW')
  const [divTicker, setDivTicker] = useState('')
  const [divName, setDivName] = useState('')
  const [divAmount, setDivAmount] = useState('')

  const sortedNetWorth = useMemo(
    () => [...data.netWorth].sort((a, b) => a.month.localeCompare(b.month)),
    [data.netWorth]
  )
  const sortedDividends = useMemo(
    () => [...data.dividends].sort((a, b) => b.date.localeCompare(a.date)),
    [data.dividends]
  )

  const latest = sortedNetWorth[sortedNetWorth.length - 1]
  const prev = sortedNetWorth[sortedNetWorth.length - 2]
  const momDelta = latest && prev ? latest.total - prev.total : 0

  const cashPct = latest ? Math.round((latest.cash / Math.max(1, latest.total)) * 100) : 0
  const twPct = latest ? Math.round((latest.tw_stock / Math.max(1, latest.total)) * 100) : 0
  const usPct = latest ? Math.max(0, 100 - cashPct - twPct) : 0

  const totalDividends = sortedDividends.reduce((s, d) => s + d.amount_twd, 0)

  const handleAddNetWorth = (e: React.FormEvent) => {
    e.preventDefault()
    if (!month.trim()) return
    const c = Number(cash) || 0
    const tw = Number(twStock) || 0
    const us = Number(usStock) || 0
    addNetWorthRow({
      month: month.trim(),
      cash: c,
      tw_stock: tw,
      us_stock: us,
      total: c + tw + us,
      notes: nwNotes.trim(),
    })
    setCash('')
    setTwStock('')
    setUsStock('')
    setNwNotes('')
  }

  const handleAddWatch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!ticker.trim() || !name.trim()) return
    addWatchlistItem({
      ticker: ticker.trim().toUpperCase(),
      market,
      name: name.trim(),
      target_price: targetPrice.trim() || '持續觀察',
      thesis: thesis.trim(),
    })
    setTicker('')
    setName('')
    setTargetPrice('')
    setThesis('')
  }

  const handleAddDividend = (e: React.FormEvent) => {
    e.preventDefault()
    if (!divTicker.trim() || !divAmount) return
    addDividend({
      date: divDate || today,
      market: divMarket,
      ticker: divTicker.trim().toUpperCase(),
      name: divName.trim() || divTicker.trim().toUpperCase(),
      amount_twd: Number(divAmount) || 0,
    })
    setDivTicker('')
    setDivName('')
    setDivAmount('')
  }

  return (
    <div>
      <PageHeader
        title="財務與資產"
        subtitle="個人淨值月度趨勢（現金、台股、美股）、自選股觀察清單與股息紀錄"
      />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'networth', label: '個人淨值趨勢', count: data.netWorth.length },
          { id: 'watchlist', label: '持股與觀察清單', count: data.watchlist.length },
          { id: 'dividends', label: '股息紀錄', count: data.dividends.length },
        ]}
      />

      {tab === 'networth' && (
        <div className="space-y-4">
          {latest ? (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Card>
                  <div className="text-xs text-[var(--text-muted)]">最新總淨值（{latest.month}）</div>
                  <div className="font-mono-num mt-1 text-xl font-bold text-[var(--accent)]">
                    {formatCurrencyTWD(latest.total)}
                  </div>
                  {prev && (
                    <div className="font-mono-num mt-1 text-xs text-[var(--sage)]">
                      較上月 {momDelta >= 0 ? '+' : ''}
                      {formatCurrencyTWD(momDelta)}
                    </div>
                  )}
                </Card>
                <Card>
                  <div className="text-xs text-[var(--text-muted)]">現金（{cashPct}%）</div>
                  <div className="font-mono-num mt-1 text-xl font-semibold">
                    {formatCurrencyTWD(latest.cash)}
                  </div>
                </Card>
                <Card>
                  <div className="text-xs text-[var(--text-muted)]">台股部位（{twPct}%）</div>
                  <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--sage)]">
                    {formatCurrencyTWD(latest.tw_stock)}
                  </div>
                </Card>
                <Card>
                  <div className="text-xs text-[var(--text-muted)]">美股部位（{usPct}%）</div>
                  <div className="font-mono-num mt-1 text-xl font-semibold text-[var(--slate)]">
                    {formatCurrencyTWD(latest.us_stock)}
                  </div>
                </Card>
              </div>

              <Card>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold">資產配置比例</span>
                  <span className="font-mono-num text-[var(--text-muted)]">
                    現金 {cashPct}% · 台股 {twPct}% · 美股 {usPct}%
                  </span>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-surface-2)]">
                  <div style={{ width: `${cashPct}%`, backgroundColor: 'var(--amber)' }} />
                  <div style={{ width: `${twPct}%`, backgroundColor: 'var(--sage)' }} />
                  <div style={{ width: `${usPct}%`, backgroundColor: 'var(--slate)' }} />
                </div>
              </Card>

              <Card>
                <h2 className="mb-4 text-sm font-semibold">月度淨值成長趨勢圖（新台幣）</h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.netWorth} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                        tickFormatter={(v) => `${Math.round(Number(v) / 10000)}萬`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                        formatter={(value) => formatCurrencyTWD(Number(value))}
                      />
                      <Area type="monotone" dataKey="cash" name="現金" stackId="1" stroke="#A37230" fill="#A37230" fillOpacity={0.35} />
                      <Area type="monotone" dataKey="tw_stock" name="台股" stackId="1" stroke="#4A6F5A" fill="#4A6F5A" fillOpacity={0.42} />
                      <Area type="monotone" dataKey="us_stock" name="美股" stackId="1" stroke="#496675" fill="#496675" fillOpacity={0.45} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </>
          ) : (
            <EmptyState text="尚未記錄月份淨值，請在下方新增第一筆現金／台股／美股月結資料" />
          )}

          <Card>
            <h3 className="mb-3 text-sm font-semibold">新增或更新月份淨值快照（輸入相同月份即覆寫修改）</h3>
            <form onSubmit={handleAddNetWorth} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input className="sm:col-span-2" value={month} onChange={(e) => setMonth(e.target.value)} placeholder="YYYY-MM" required />
              <Input className="sm:col-span-2" type="number" value={cash} onChange={(e) => setCash(e.target.value)} placeholder="現金 (TWD)" />
              <Input className="sm:col-span-2" type="number" value={twStock} onChange={(e) => setTwStock(e.target.value)} placeholder="台股 (TWD)" />
              <Input className="sm:col-span-2" type="number" value={usStock} onChange={(e) => setUsStock(e.target.value)} placeholder="美股 (TWD)" />
              <Input className="sm:col-span-2" value={nwNotes} onChange={(e) => setNwNotes(e.target.value)} placeholder="備註" />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 儲存月結
              </Button>
            </form>

            {sortedNetWorth.length > 0 && (
              <div className="mt-4 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] pt-2">
                {sortedNetWorth.slice().reverse().map((row) => (
                  <div key={row.month} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono-num font-semibold">{row.month}</span>
                      <span className="font-mono-num text-[var(--text-secondary)]">
                        總計 {formatCurrencyTWD(row.total)}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        現金 {row.cash.toLocaleString()} / 台股 {row.tw_stock.toLocaleString()} / 美股 {row.us_stock.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMonth(row.month)
                          setCash(String(row.cash))
                          setTwStock(String(row.tw_stock))
                          setUsStock(String(row.us_stock))
                          setNwNotes(row.notes)
                        }}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                        aria-label="載入修改"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNetWorthRow(row.month)}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                        aria-label="刪除月份"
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

      {tab === 'watchlist' && (
        <div className="space-y-4">
          <Card>
            <form onSubmit={handleAddWatch} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <CustomSelect
                className="sm:col-span-2"
                value={market}
                onChange={(v) => setMarket(v as 'TW' | 'US')}
                options={MARKET_OPTIONS}
              />
              <Input className="sm:col-span-2" placeholder="代號 (2330 / VOO)" value={ticker} onChange={(e) => setTicker(e.target.value)} required />
              <Input className="sm:col-span-3" placeholder="標的名稱" value={name} onChange={(e) => setName(e.target.value)} required />
              <Input className="sm:col-span-2" placeholder="觀察價位／紀律" value={targetPrice} onChange={(e) => setTargetPrice(e.target.value)} />
              <Input className="sm:col-span-2" placeholder="投資論點筆記" value={thesis} onChange={(e) => setThesis(e.target.value)} />
              <Button type="submit" variant="primary" className="sm:col-span-1">
                <Plus className="h-4 w-4" />
              </Button>
            </form>
          </Card>

          {data.watchlist.length === 0 ? (
            <EmptyState text="觀察清單目前為空" />
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {data.watchlist.map((w) => (
                <Card key={w.id}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={w.market === 'TW' ? 'sage' : 'slate'}>{w.market}</Badge>
                      <span className="font-mono-num text-sm font-bold">{w.ticker}</span>
                      <span className="text-sm font-medium">{w.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge tone="accent">{w.target_price}</Badge>
                      <button
                        type="button"
                        onClick={() => {
                          setEditWatch(w)
                          setEwMarket(w.market)
                          setEwTicker(w.ticker)
                          setEwName(w.name)
                          setEwTarget(w.target_price)
                          setEwThesis(w.thesis)
                        }}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                        aria-label="編輯觀察標的"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteWatchlistItem(w.id)}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                        aria-label="刪除觀察標的"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {w.thesis || '尚未撰寫觀察論點'}
                  </p>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'dividends' && (
        <div className="space-y-4">
          <Card>
            <h3 className="mb-3 text-sm font-semibold">新增股息入帳紀錄</h3>
            <form onSubmit={handleAddDividend} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <DatePicker className="sm:col-span-2" value={divDate} onChange={setDivDate} />
              <CustomSelect
                className="sm:col-span-2"
                value={divMarket}
                onChange={(v) => setDivMarket(v as 'TW' | 'US')}
                options={MARKET_OPTIONS}
              />
              <Input className="sm:col-span-2" placeholder="代號 (0050)" value={divTicker} onChange={(e) => setDivTicker(e.target.value)} required />
              <Input className="sm:col-span-3" placeholder="標的名稱" value={divName} onChange={(e) => setDivName(e.target.value)} />
              <Input className="sm:col-span-2" type="number" placeholder="入帳金額 (TWD)" value={divAmount} onChange={(e) => setDivAmount(e.target.value)} required />
              <Button type="submit" variant="primary" className="sm:col-span-1">
                <Plus className="h-4 w-4" />
              </Button>
            </form>
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">股息入帳紀錄</h2>
              <Badge tone="sage">累計 {formatCurrencyTWD(totalDividends)}</Badge>
            </div>
            {sortedDividends.length === 0 ? (
              <EmptyState text="尚未新增股息紀錄" />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {sortedDividends.map((d) => (
                  <div key={d.id} className="flex items-center justify-between py-3 text-sm">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-num text-xs text-[var(--text-muted)]">{d.date}</span>
                      <Badge tone={d.market === 'TW' ? 'sage' : 'slate'}>{d.ticker}</Badge>
                      <span className="font-medium">{d.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-semibold text-[var(--sage)]">
                        +{formatCurrencyTWD(d.amount_twd)}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteDividend(d.id)}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                        aria-label="刪除股息紀錄"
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

      <Modal open={Boolean(editWatch)} title="編輯觀察標的" onClose={() => setEditWatch(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editWatch) return
            updateWatchlistItem(editWatch.id, {
              market: ewMarket,
              ticker: ewTicker.trim().toUpperCase(),
              name: ewName.trim(),
              target_price: ewTarget.trim(),
              thesis: ewThesis.trim(),
            })
            setEditWatch(null)
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <CustomSelect
              value={ewMarket}
              onChange={(v) => setEwMarket(v as 'TW' | 'US')}
              options={MARKET_OPTIONS}
            />
            <Input placeholder="代號" value={ewTicker} onChange={(e) => setEwTicker(e.target.value)} required />
          </div>
          <Input placeholder="標的名稱" value={ewName} onChange={(e) => setEwName(e.target.value)} required />
          <Input placeholder="觀察價位／紀律" value={ewTarget} onChange={(e) => setEwTarget(e.target.value)} />
          <Input placeholder="投資論點" value={ewThesis} onChange={(e) => setEwThesis(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditWatch(null)}>取消</Button>
            <Button type="submit" variant="primary">儲存</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
