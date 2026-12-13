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
  EmptyState,
  Input,
  Modal,
  PageHeader,
  SubTabs,
} from '../ui/Primitives'

type FinanceTab = 'total' | 'securities'

const MARKET_OPTIONS = [
  { value: 'TW', label: '台股 TW' },
  { value: 'US', label: '美股 US' },
]

interface HoldingMeta {
  shares: number
  price: number
  note: string
}

function parseHoldingMeta(item: WatchlistItem): HoldingMeta {
  try {
    const parsed = JSON.parse(item.thesis) as Partial<HoldingMeta>
    if (parsed && typeof parsed === 'object') {
      return {
        shares: Number(parsed.shares) || 0,
        price: Number(parsed.price) || Number(item.target_price) || 0,
        note: typeof parsed.note === 'string' ? parsed.note : '',
      }
    }
  } catch {
    // plain text fallback for legacy watchlist items
  }
  return {
    shares: 0,
    price: Number(item.target_price) || 0,
    note: item.thesis || '',
  }
}

function encodeHoldingMeta(meta: HoldingMeta): string {
  return JSON.stringify(meta)
}

export function FinanceModule() {
  const {
    data,
    addNetWorthRow,
    deleteNetWorthRow,
    addWatchlistItem,
    updateWatchlistItem,
    deleteWatchlistItem,
  } = useLifeOS()

  const [tab, setTab] = useState<FinanceTab>('total')
  const today = getTodayISO()

  // Total Assets (Net Worth) input
  const [month, setMonth] = useState(today.slice(0, 7))
  const [cash, setCash] = useState('')
  const [twStock, setTwStock] = useState('')
  const [usStock, setUsStock] = useState('')
  const [nwNotes, setNwNotes] = useState('')

  // Securities Asset input
  const [market, setMarket] = useState<'TW' | 'US'>('TW')
  const [ticker, setTicker] = useState('')
  const [name, setName] = useState('')
  const [shares, setShares] = useState('')
  const [price, setPrice] = useState('')
  const [secNote, setSecNote] = useState('')

  // Edit Securities modal
  const [editItem, setEditItem] = useState<WatchlistItem | null>(null)
  const [edMarket, setEdMarket] = useState<'TW' | 'US'>('TW')
  const [edTicker, setEdTicker] = useState('')
  const [edName, setEdName] = useState('')
  const [edShares, setEdShares] = useState('')
  const [edPrice, setEdPrice] = useState('')
  const [edNote, setEdNote] = useState('')

  const sortedNetWorth = useMemo(
    () => [...data.netWorth].sort((a, b) => a.month.localeCompare(b.month)),
    [data.netWorth]
  )

  const latest = sortedNetWorth[sortedNetWorth.length - 1]
  const prev = sortedNetWorth[sortedNetWorth.length - 2]
  const momDelta = latest && prev ? latest.total - prev.total : 0

  const cashPct = latest ? Math.round((latest.cash / Math.max(1, latest.total)) * 100) : 0
  const twPct = latest ? Math.round((latest.tw_stock / Math.max(1, latest.total)) * 100) : 0
  const usPct = latest ? Math.max(0, 100 - cashPct - twPct) : 0

  const holdings = useMemo(
    () =>
      data.watchlist.map((item) => {
        const meta = parseHoldingMeta(item)
        const value = meta.shares * meta.price
        return { ...item, ...meta, value }
      }),
    [data.watchlist]
  )

  const twHoldingsTotal = holdings
    .filter((h) => h.market === 'TW')
    .reduce((s, h) => s + h.value, 0)
  const usHoldingsTotal = holdings
    .filter((h) => h.market === 'US')
    .reduce((s, h) => s + h.value, 0)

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

  const handleAddHolding = (e: React.FormEvent) => {
    e.preventDefault()
    if (!ticker.trim() || !name.trim()) return
    const sh = Number(shares) || 0
    const pr = Number(price) || 0
    addWatchlistItem({
      ticker: ticker.trim().toUpperCase(),
      market,
      name: name.trim(),
      target_price: pr ? String(pr) : '',
      thesis: encodeHoldingMeta({ shares: sh, price: pr, note: secNote.trim() }),
    })
    setTicker('')
    setName('')
    setShares('')
    setPrice('')
    setSecNote('')
  }

  return (
    <div>
      <PageHeader title="財務與資產" />

      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'total', label: '總資產', count: sortedNetWorth.length },
          { id: 'securities', label: '證券資產', count: holdings.length },
        ]}
      />

      {tab === 'total' && (
        <div className="space-y-4">
          {latest ? (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Card>
                  <div className="text-xs text-[var(--text-muted)]">總資產（{latest.month}）</div>
                  <div className="font-mono-num mt-1 text-xl font-bold text-[var(--text-primary)]">
                    {formatCurrencyTWD(latest.total)}
                  </div>
                  {prev && (
                    <div
                      className={`font-mono-num mt-1 text-xs font-medium ${
                        momDelta >= 0 ? 'text-[var(--sage)]' : 'text-[var(--rust)]'
                      }`}
                    >
                      較上月 {momDelta >= 0 ? '+' : ''}
                      {formatCurrencyTWD(momDelta)}
                    </div>
                  )}
                </Card>
                <Card>
                  <div className="text-xs text-[var(--text-muted)]">現金（{cashPct}%）</div>
                  <div className="font-mono-num mt-1 text-lg font-semibold">
                    {formatCurrencyTWD(latest.cash)}
                  </div>
                </Card>
                <Card>
                  <div className="text-xs text-[var(--text-muted)]">台股證券（{twPct}%）</div>
                  <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--sage)]">
                    {formatCurrencyTWD(latest.tw_stock)}
                  </div>
                </Card>
                <Card>
                  <div className="text-xs text-[var(--text-muted)]">美股證券（{usPct}%）</div>
                  <div className="font-mono-num mt-1 text-lg font-semibold text-[var(--slate)]">
                    {formatCurrencyTWD(latest.us_stock)}
                  </div>
                </Card>
              </div>

              <Card>
                <h2 className="mb-4 text-sm font-semibold">月度總資產趨勢（TWD）</h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={sortedNetWorth} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                        tickFormatter={(v) => `${Math.round(v / 10000)}萬`}
                      />
                      <Tooltip
                        formatter={(val) => formatCurrencyTWD(Number(val))}
                        contentStyle={{
                          backgroundColor: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="total"
                        name="總資產"
                        stroke="#8A5A3B"
                        fill="#8A5A3B"
                        fillOpacity={0.14}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </>
          ) : (
            <EmptyState text="尚無總資產紀錄" />
          )}

          <Card>
            <h3 className="mb-3 text-sm font-semibold">新增／更新月結資產</h3>
            <form onSubmit={handleAddNetWorth} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <Input className="sm:col-span-2" value={month} onChange={(e) => setMonth(e.target.value)} placeholder="YYYY-MM" required />
              <Input className="sm:col-span-2" type="number" value={cash} onChange={(e) => setCash(e.target.value)} placeholder="現金 (TWD)" />
              <Input className="sm:col-span-2" type="number" value={twStock} onChange={(e) => setTwStock(e.target.value)} placeholder="台股 (TWD)" />
              <Input className="sm:col-span-2" type="number" value={usStock} onChange={(e) => setUsStock(e.target.value)} placeholder="美股 (TWD)" />
              <Input className="sm:col-span-2" value={nwNotes} onChange={(e) => setNwNotes(e.target.value)} placeholder="備註" />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 儲存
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
                        現金 {formatCurrencyTWD(row.cash)} · 台股 {formatCurrencyTWD(row.tw_stock)} · 美股 {formatCurrencyTWD(row.us_stock)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteNetWorthRow(row.month)}
                      className="cursor-pointer p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                      aria-label="刪除月結"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'securities' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card>
              <div className="text-xs text-[var(--text-muted)]">台股估算市值</div>
              <div className="font-mono-num mt-1 text-xl font-bold text-[var(--sage)]">
                {formatCurrencyTWD(twHoldingsTotal)}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">美股估算市值</div>
              <div className="font-mono-num mt-1 text-xl font-bold text-[var(--slate)]">
                US${usHoldingsTotal.toLocaleString('en-US', { maximumFractionDigits: 2 })}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-[var(--text-muted)]">持有標的</div>
              <div className="font-mono-num mt-1 text-xl font-bold text-[var(--text-primary)]">
                {holdings.length} 檔
              </div>
            </Card>
          </div>

          <Card>
            <h3 className="mb-3 text-sm font-semibold">新增證券持股</h3>
            <form onSubmit={handleAddHolding} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <CustomSelect
                className="sm:col-span-2"
                value={market}
                onChange={(v) => setMarket(v as 'TW' | 'US')}
                options={MARKET_OPTIONS}
              />
              <Input className="sm:col-span-2" placeholder="代碼（0050 / NVDA）" value={ticker} onChange={(e) => setTicker(e.target.value)} required />
              <Input className="sm:col-span-2" placeholder="名稱" value={name} onChange={(e) => setName(e.target.value)} required />
              <Input className="sm:col-span-2" type="number" step="any" placeholder="股數" value={shares} onChange={(e) => setShares(e.target.value)} />
              <Input className="sm:col-span-2" type="number" step="any" placeholder="現價／均價" value={price} onChange={(e) => setPrice(e.target.value)} />
              <Button type="submit" variant="primary" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> 加入
              </Button>
            </form>
          </Card>

          {holdings.length === 0 ? (
            <EmptyState text="尚無證券持股" />
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {holdings.map((h) => (
                <Card key={h.id} hover>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={h.market === 'TW' ? 'sage' : 'slate'}>{h.market}</Badge>
                      <span className="font-mono-num text-sm font-bold">{h.ticker}</span>
                      <span className="text-sm font-medium">{h.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditItem(h)
                          setEdMarket(h.market)
                          setEdTicker(h.ticker)
                          setEdName(h.name)
                          setEdShares(h.shares ? String(h.shares) : '')
                          setEdPrice(h.price ? String(h.price) : '')
                          setEdNote(h.note)
                        }}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                        aria-label="編輯持股"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteWatchlistItem(h.id)}
                        className="cursor-pointer rounded p-1 text-[var(--text-muted)] hover:text-[var(--rust)]"
                        aria-label="刪除持股"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5 text-xs">
                    <span className="font-mono-num text-[var(--text-secondary)]">
                      {h.shares} 股 × {h.price}
                    </span>
                    <span className="font-mono-num text-sm font-semibold text-[var(--accent)]">
                      {h.market === 'TW'
                        ? formatCurrencyTWD(h.value)
                        : `US$${h.value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}
                    </span>
                  </div>
                  {h.note && <p className="mt-1.5 text-xs text-[var(--text-muted)]">{h.note}</p>}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={Boolean(editItem)} title="編輯證券持股" onClose={() => setEditItem(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!editItem) return
            const sh = Number(edShares) || 0
            const pr = Number(edPrice) || 0
            updateWatchlistItem(editItem.id, {
              market: edMarket,
              ticker: edTicker.trim().toUpperCase(),
              name: edName.trim(),
              target_price: pr ? String(pr) : '',
              thesis: encodeHoldingMeta({ shares: sh, price: pr, note: edNote.trim() }),
            })
            setEditItem(null)
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-2.5">
            <CustomSelect value={edMarket} onChange={(v) => setEdMarket(v as 'TW' | 'US')} options={MARKET_OPTIONS} />
            <Input value={edTicker} onChange={(e) => setEdTicker(e.target.value)} placeholder="代碼" required />
          </div>
          <Input value={edName} onChange={(e) => setEdName(e.target.value)} placeholder="名稱" required />
          <div className="grid grid-cols-2 gap-2.5">
            <Input type="number" step="any" value={edShares} onChange={(e) => setEdShares(e.target.value)} placeholder="股數" />
            <Input type="number" step="any" value={edPrice} onChange={(e) => setEdPrice(e.target.value)} placeholder="現價／均價" />
          </div>
          <Input value={edNote} onChange={(e) => setEdNote(e.target.value)} placeholder="備註（選填）" />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" onClick={() => setEditItem(null)}>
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
